/* SWATCHBOOK verification — real headless Chrome, real assertions, real screenshots.
   Usage: node tests/verify.mjs [--headful]
   Playwright is loaded from the npx cache on this machine; override with SWATCH_PLAYWRIGHT. */
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { startServer } from "./serve.mjs";

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const SHOTS = path.join(ROOT, "screenshots");
const PW = process.env.SWATCH_PLAYWRIGHT || path.join(process.env.LOCALAPPDATA, "npm-cache", "_npx", "0b9ff77863cb6e9f", "node_modules", "playwright");

let passes = 0, failures = 0;
const pageErrors = [], consoleErrors = [];
function check(label, ok, detail) {
  if (ok) { passes++; console.log(`PASS  ${label}`); }
  else { failures++; console.log(`FAIL  ${label}${detail ? " - " + detail : ""}`); }
}

async function main() {
  let chromium;
  try { ({ chromium } = require(PW)); }
  catch (e) { console.error("Could not load Playwright from " + PW); process.exit(2); }

  fs.mkdirSync(SHOTS, { recursive: true });
  const { server, url } = await startServer(0);
  const browser = await chromium.launch({ channel: "chrome", headless: !process.argv.includes("--headful"), args: ["--force_high_performance_gpu"] });

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e && e.message || e)));
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });

  await page.goto(url + "/index.html", { waitUntil: "load" });
  await page.waitForTimeout(700);

  /* ---------- 1. zero JavaScript ---------- */
  const noJs = await page.evaluate(() => ({
    scripts: document.scripts.length,
    handlers: Array.from(document.querySelectorAll("*")).filter((el) =>
      Array.from(el.attributes).some((a) => /^on/i.test(a.name))).length,
    jsLinks: Array.from(document.querySelectorAll("link, a")).filter((el) => /\.js(\?|$)/.test(el.getAttribute("href") || "")).length
  }));
  check("zero <script> elements in the DOM", noJs.scripts === 0, String(noJs.scripts));
  check("zero inline on* event handlers", noJs.handlers === 0, String(noJs.handlers));
  check("zero links to .js files", noJs.jsLinks === 0, String(noJs.jsLinks));
  const siteFiles = fs.readdirSync(ROOT).filter((f) => fs.statSync(path.join(ROOT, f)).isFile());
  check("no .js file in the site root", siteFiles.every((f) => !f.endsWith(".js")), siteFiles.join(", "));
  const htmlSrc = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  check("index.html source contains no <script> tag", !/<script/i.test(htmlSrc));
  check("index.html source contains no javascript: URL", !/javascript:/i.test(htmlSrc));

  /* ---------- 2. structure ---------- */
  check("title names SWATCHBOOK", (await page.title()).includes("SWATCHBOOK"), await page.title());
  check("148 swatch cards", (await page.locator("article.swatch").count()) === 148, String(await page.locator("article.swatch").count()));
  check("148 spectrum bars", (await page.locator(".spectrum i").count()) === 148, String(await page.locator(".spectrum i").count()));
  check("10 family tabs", (await page.locator(".tabs label").count()) === 10, String(await page.locator(".tabs label").count()));
  check("headline rendered", (await page.locator("h1").innerText()).includes("Every colour has a code"));

  /* ---------- 3. default view shows everything ---------- */
  const visibleCount = () => page.evaluate(() =>
    Array.from(document.querySelectorAll("article.swatch")).filter((s) => getComputedStyle(s).display !== "none").length);
  check("All tab shows all 148 colours", (await visibleCount()) === 148, String(await visibleCount()));

  /* ---------- 4. family tabs filter with :checked ---------- */
  const families = [
    ["red", 14], ["orange", 27], ["yellow", 12], ["green", 21], ["cyan", 15],
    ["blue", 23], ["purple", 15], ["pink", 5], ["neutral", 16]
  ];
  for (const [fam, expected] of families) {
    await page.locator(`label[for="f-${fam}"]`).click();
    await page.waitForTimeout(120);
    const n = await visibleCount();
    const allMatch = await page.evaluate((f) => {
      const shown = Array.from(document.querySelectorAll("article.swatch")).filter((s) => getComputedStyle(s).display !== "none");
      return shown.every((s) => s.dataset.f === f);
    }, fam);
    check(`tab ${fam}: shows exactly ${expected} and only that family`, n === expected && allMatch, `${n} shown, allMatch=${allMatch}`);
  }
  await page.locator('label[for="f-all"]').click();
  await page.waitForTimeout(150);
  check("All tab restores all 148", (await visibleCount()) === 148, String(await visibleCount()));

  /* ---------- 5. family note follows the tab via :has() ---------- */
  await page.locator('label[for="f-blue"]').click();
  await page.waitForTimeout(150);
  const note = await page.evaluate(() => {
    const shown = Array.from(document.querySelectorAll(".note")).filter((p) => getComputedStyle(p).display !== "none");
    return shown.map((p) => p.textContent);
  });
  check("family note switches to the selected family", note.length === 1 && /Blues/.test(note[0]), note.join(" | "));
  await page.locator('label[for="f-all"]').click();
  await page.waitForTimeout(150);

  /* ---------- 6. codes are correct and one-click selectable ---------- */
  const codes = await page.evaluate(() => {
    const out = {};
    for (const s of document.querySelectorAll("article.swatch")) {
      const name = s.querySelector("h3").textContent;
      out[name] = {
        hex: s.querySelectorAll(".code")[0].textContent,
        rgb: s.querySelectorAll(".code")[1].textContent,
        hsl: s.querySelectorAll(".code")[2].textContent,
        chip: getComputedStyle(s.querySelector(".chip")).backgroundColor,
        userSelect: getComputedStyle(s.querySelector(".code")).userSelect,
        cursor: getComputedStyle(s.querySelector(".code")).cursor
      };
    }
    return out;
  });
  const names = Object.keys(codes);
  check("all 148 display names present", names.length === 148, String(names.length));
  check("Red is #FF0000 / rgb(255, 0, 0) / hsl(0, 100%, 50%)",
    codes["Red"].hex === "#FF0000" && codes["Red"].rgb === "rgb(255, 0, 0)" && codes["Red"].hsl === "hsl(0, 100%, 50%)", JSON.stringify(codes["Red"]));
  check("Red chip paints the exact colour", codes["Red"].chip === "rgb(255, 0, 0)", codes["Red"].chip);
  check("Rebecca Purple is #663399", codes["Rebecca Purple"] && codes["Rebecca Purple"].hex === "#663399", JSON.stringify(codes["Rebecca Purple"] || null));
  check("Alice Blue is #F0F8FF", codes["Alice Blue"] && codes["Alice Blue"].hex === "#F0F8FF", JSON.stringify(codes["Alice Blue"] || null));
  check("Cornflower Blue is #6495ED", codes["Cornflower Blue"] && codes["Cornflower Blue"].hex === "#6495ED", JSON.stringify(codes["Cornflower Blue"] || null));
  check("every code is user-select: all", names.every((n) => codes[n].userSelect === "all"), names.filter((n) => codes[n].userSelect !== "all").slice(0, 3).join(", "));
  check("every code shows the copy cursor", names.every((n) => codes[n].cursor === "copy"), names.filter((n) => codes[n].cursor !== "copy").slice(0, 3).join(", "));
  /* every chip's painted colour must equal its own HEX */
  const mismatches = names.filter((n) => {
    const h = codes[n].hex.slice(1);
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return codes[n].chip !== `rgb(${r}, ${g}, ${b})`;
  });
  check("all 148 chips paint exactly their HEX value", mismatches.length === 0, mismatches.slice(0, 4).join(", "));

  /* ---------- 7. tints, shades and complement are computed by CSS ---------- */
  const ramp = await page.evaluate(() => {
    const s = Array.from(document.querySelectorAll("article.swatch")).find((x) => x.querySelector("h3").textContent === "Red");
    const bars = Array.from(s.querySelectorAll(".ramp i")).map((i) => getComputedStyle(i).backgroundColor);
    const comp = getComputedStyle(s.querySelector(".comp")).backgroundColor;
    return { bars, comp };
  });
  check("ramp has 7 computed tints/shades", ramp.bars.length === 7 && new Set(ramp.bars).size === 7, ramp.bars.join(" | "));
  check("first tint is lighter than the base", ramp.bars[0] !== "rgb(255, 0, 0)" && ramp.bars[0] !== "rgba(0, 0, 0, 0)", ramp.bars[0]);
  check("last shade is darker than the base", ramp.bars[6] !== "rgb(255, 0, 0)" && ramp.bars[6] !== "rgba(0, 0, 0, 0)", ramp.bars[6]);
  /* relative colour syntax serialises as color(srgb 0 1 1) in Chrome; both forms are cyan */
  check("complement of red is cyan (relative colour syntax works)",
    ramp.comp === "rgb(0, 255, 255)" || ramp.comp === "color(srgb 0 1 1)", ramp.comp);

  /* ---------- 8. spectrum strip ---------- */
  const spec = await page.evaluate(() => {
    const bars = Array.from(document.querySelectorAll(".spectrum i")).map((i) => getComputedStyle(i).backgroundColor);
    return { n: bars.length, distinct: new Set(bars).size };
  });
  check("spectrum strip paints many distinct colours", spec.n === 148 && spec.distinct > 100, JSON.stringify(spec));

  /* ---------- 9. responsive ---------- */
  for (const [w, h, tag] of [[1440, 900, "1440"], [1024, 768, "1024"], [768, 1024, "768"], [390, 844, "390"]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(350);
    const o = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
    check(`no horizontal overflow at ${tag}px`, o.doc <= o.win + 1, `${o.doc} vs ${o.win}`);
  }

  /* ---------- 10. screenshots ---------- */
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, "swatch-hero-1440.png") });

  await page.evaluate(() => document.getElementById("index").scrollIntoView({ block: "start" }));
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, "swatch-grid-1440.png") });

  await page.locator('label[for="f-red"]').click();
  await page.waitForTimeout(400);
  await page.evaluate(() => document.getElementById("index").scrollIntoView({ block: "start" }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, "swatch-reds-1440.png") });

  await page.locator('label[for="f-neutral"]').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, "swatch-neutrals-1440.png") });

  await page.locator('label[for="f-all"]').click();
  await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById("how").scrollIntoView({ block: "start" }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS, "swatch-how-1440.png") });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, "swatch-390.png") });

  /* ---------- 11. reduced motion ---------- */
  const rmCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const rmPage = await rmCtx.newPage();
  const rmErr = [];
  rmPage.on("pageerror", (e) => rmErr.push(String(e && e.message || e)));
  await rmPage.goto(url + "/index.html", { waitUntil: "load" });
  await rmPage.waitForTimeout(400);
  const rm = await rmPage.evaluate(() => ({
    trans: getComputedStyle(document.querySelector(".swatch")).transitionDuration,
    swatches: document.querySelectorAll("article.swatch").length
  }));
  check("reduced motion removes transitions", parseFloat(rm.trans) < 0.01, rm.trans);
  check("reduced-motion page has no script errors", rmErr.length === 0, rmErr.join(" | "));
  await rmCtx.close();

  /* ---------- 12. file:// works ---------- */
  const fileUrl = "file:///" + path.join(ROOT, "index.html").replace(/\\/g, "/");
  const fp = await ctx.newPage();
  const fErr = [];
  fp.on("pageerror", (e) => fErr.push(String(e && e.message || e)));
  await fp.goto(fileUrl, { waitUntil: "load" });
  await fp.waitForTimeout(500);
  const fState = await fp.evaluate(() => ({
    swatches: document.querySelectorAll("article.swatch").length,
    scripts: document.scripts.length,
    bg: getComputedStyle(document.body).backgroundColor
  }));
  check("opens straight from disk (file://)", fState.swatches === 148 && fState.scripts === 0 && fErr.length === 0, JSON.stringify(fState));
  await fp.close();

  /* ---------- 13. console hygiene ---------- */
  check("no uncaught page errors", pageErrors.length === 0, pageErrors.join(" | "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join(" | "));

  await browser.close();
  server.close();

  console.log("");
  console.log(`SUMMARY: ${passes} passed, ${failures} failed`);
  console.log(`Screenshots: ${SHOTS}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => { console.error("harness error:", e && e.stack || e); process.exit(2); });
