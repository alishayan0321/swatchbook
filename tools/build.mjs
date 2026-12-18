/* SWATCHBOOK build tool — generates index.html from the CSS named-colour list.
   This is tooling, not part of the site: the shipped page is plain HTML + CSS
   with no script tags. Run: node tools/build.mjs

   The colour list is vendored from bahamas10/css-color-names (MIT) under
   sources/css-color-names/ — see SOURCE.md and LICENSE there. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const SOURCE = path.join(ROOT, "sources", "css-color-names", "css-color-names.json");
const colors = JSON.parse(fs.readFileSync(SOURCE, "utf8"));

const FAMILIES = [
  { id: "red", label: "Reds", note: "Reds, crimsons, and the browns that live near them." },
  { id: "orange", label: "Oranges", note: "Oranges, corals and warm earth tones." },
  { id: "yellow", label: "Yellows", note: "Yellows, golds and pale creams." },
  { id: "green", label: "Greens", note: "Greens, from lime to forest." },
  { id: "cyan", label: "Cyans", note: "Cyans, teals and aquas." },
  { id: "blue", label: "Blues", note: "Blues, from sky to navy." },
  { id: "purple", label: "Purples", note: "Purples, violets and indigos." },
  { id: "pink", label: "Pinks", note: "Pinks, magentas and hot roses." },
  { id: "neutral", label: "Neutrals", note: "Whites, blacks and greys." }
];

/* ---- colour maths (build-time only) ---- */
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = ((b - r) / d + 2);
    else h = ((r - g) / d + 4);
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
function familyOf(h, chroma) {
  if (chroma <= 14) return "neutral";
  if (h < 15 || h >= 345) return "red";
  if (h < 45) return "orange";
  if (h < 70) return "yellow";
  if (h < 165) return "green";
  if (h < 195) return "cyan";
  if (h < 255) return "blue";
  if (h < 305) return "purple";
  return "pink";
}

/* ---- pretty display names: greedy word split ---- */
const WORDS = [
  "alice", "antique", "aqua", "aquamarine", "azure", "beige", "bisque", "black", "blanched", "almond",
  "blue", "violet", "brown", "burly", "wood", "cadet", "chartreuse", "chocolate", "coral", "cornflower",
  "corn", "silk", "crimson", "cyan", "dark", "deep", "dim", "dodger", "fire", "brick", "floral", "forest",
  "fuchsia", "gainsboro", "ghost", "gold", "goldenrod", "gray", "grey", "green", "yellow", "honey", "dew",
  "hot", "pink", "indian", "red", "indigo", "ivory", "khaki", "lavender", "blush", "lawn", "lemon",
  "chiffon", "light", "lime", "linen", "magenta", "maroon", "medium", "midnight", "mint", "cream", "misty",
  "rose", "moccasin", "navajo", "white", "navy", "old", "lace", "olive", "drab", "orange", "orchid",
  "pale", "papaya", "whip", "peach", "puff", "peru", "plum", "powder", "purple", "rebecca", "rosy", "royal",
  "saddle", "salmon", "sandy", "sea", "shell", "sienna", "silver", "sky", "slate", "snow", "spring", "steel",
  "tan", "teal", "thistle", "tomato", "turquoise", "wheat", "smoke", "marine"
].sort((a, b) => b.length - a.length);

function pretty(name) {
  const out = [];
  let i = 0;
  while (i < name.length) {
    let hit = null;
    for (const w of WORDS) {
      if (name.startsWith(w, i)) { hit = w; break; }
    }
    if (!hit) { out.push(name.slice(i)); break; }
    out.push(hit);
    i += hit.length;
  }
  return out.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

/* ---- build the list ---- */
const items = Object.entries(colors).map(([name, hex]) => {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  return { name, hex: hex.toUpperCase(), r, g, b, h, s, l, chroma, family: familyOf(h, chroma) };
});

const order = Object.fromEntries(FAMILIES.map((f, i) => [f.id, i]));
items.sort((a, b) => {
  const fa = order[a.family], fb = order[b.family];
  if (fa !== fb) return fa - fb;
  if (a.family === "neutral") return a.l - b.l;
  return a.h - b.h || a.l - b.l || a.name.localeCompare(b.name);
});

const counts = Object.fromEntries(FAMILIES.map((f) => [f.id, items.filter((i) => i.family === f.id).length]));

/* ---- html fragments ---- */
const inputs = [
  `<input type="radio" name="family" id="f-all" class="fam" checked>`,
  ...FAMILIES.map((f) => `<input type="radio" name="family" id="f-${f.id}" class="fam">`)
].join("\n    ");

const tabs = [
  `<label for="f-all">All<span>${items.length}</span></label>`,
  ...FAMILIES.map((f) => `<label for="f-${f.id}">${f.label}<span>${counts[f.id]}</span></label>`)
].join("\n      ");

const notes = [
  `<p class="note note-all">All ${items.length} CSS named colours, sorted by hue.</p>`,
  ...FAMILIES.map((f) => `<p class="note note-${f.id}">${f.note}</p>`)
].join("\n      ");

const swatches = items.map((c) => {
  const comp = `hsl(${(c.h + 180) % 360}, ${c.s}%, ${c.l}%)`;
  return `      <article class="swatch" data-f="${c.family}" style="--c:${c.hex};--comp:${comp}">
        <div class="chip" aria-hidden="true"></div>
        <div class="body">
          <h3>${pretty(c.name)}</h3>
          <div class="codes">
            <div class="code-row"><span>HEX</span><code class="code" title="Click to select">${c.hex}</code></div>
            <div class="code-row"><span>RGB</span><code class="code" title="Click to select">rgb(${c.r}, ${c.g}, ${c.b})</code></div>
            <div class="code-row"><span>HSL</span><code class="code" title="Click to select">hsl(${c.h}, ${c.s}%, ${c.l}%)</code></div>
          </div>
          <div class="ramp-row">
            <div class="ramp" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
            <span class="comp" title="Complementary colour" aria-hidden="true"></span>
          </div>
        </div>
      </article>`;
}).join("\n");

const spectrum = items.map((c) => `<i style="--c:${c.hex}"></i>`).join("");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0b0c0e">
<meta name="description" content="SWATCHBOOK — every CSS named colour with its HEX, RGB and HSL codes, plus tints, shades and complements computed live in CSS. No JavaScript.">
<title>SWATCHBOOK — every colour has a code</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect width='24' height='24' rx='5' fill='%230b0c0e'/%3E%3Ccircle cx='8' cy='8' r='3.2' fill='%23ff5c5c'/%3E%3Ccircle cx='16' cy='8' r='3.2' fill='%23ffd166'/%3E%3Ccircle cx='8' cy='16' r='3.2' fill='%235cff9e'/%3E%3Ccircle cx='16' cy='16' r='3.2' fill='%235ca8ff'/%3E%3C/svg%3E">
<link rel="stylesheet" href="styles.css">
</head>
<body>

<header class="top">
  <a class="brand" href="#top">SWATCHBOOK</a>
  <nav class="nav" aria-label="Sections">
    <a href="#index">Index</a>
    <a href="#how">How</a>
  </nav>
  <span class="count">${items.length} colours</span>
</header>

<main id="top">

  <section class="hero">
    <p class="eyebrow">A COLOUR CODE REFERENCE &middot; NO JAVASCRIPT</p>
    <h1>Every colour has a code.</h1>
    <p class="lede">${items.length} CSS named colours with HEX, RGB and HSL &mdash; plus tints, shades and complements computed live by CSS. Click any code to select it, then copy.</p>
    <div class="spectrum" aria-hidden="true">${spectrum}</div>
    <div class="hero-meta">
      <span><b>${items.length}</b> colours</span>
      <span><b>3</b> code formats</span>
      <span><b>0</b> script tags</span>
    </div>
  </section>

  <section id="index" class="index">
    ${inputs}
    <div class="tabs" role="tablist" aria-label="Colour families">
      ${tabs}
    </div>
    <div class="family-note">
      ${notes}
    </div>
    <div class="grid">
${swatches}
    </div>
  </section>

  <section id="how" class="how">
    <div class="section-head">
      <h2>How it works</h2>
      <p>Three small ideas, no script.</p>
    </div>
    <div class="how-grid">
      <article class="how-card">
        <span class="how-num">01</span>
        <h3>Pick a family</h3>
        <p>The tabs are hidden radio buttons. <code>:checked</code> plus a sibling combinator shows the matching swatches &mdash; the filter is the browser's own form state.</p>
      </article>
      <article class="how-card">
        <span class="how-num">02</span>
        <h3>Click a code</h3>
        <p>Every code carries <code>user-select: all</code> and <code>cursor: copy</code>. One click selects the whole value, so Ctrl+C is all that is left.</p>
      </article>
      <article class="how-card">
        <span class="how-num">03</span>
        <h3>Tints, shades, complement</h3>
        <p>The ramp is <code>color-mix(in oklab, &hellip;)</code> against white and black. The complement is relative colour syntax: <code>hsl(from var(--c) calc(h + 180) s l)</code>. Nothing is pre-baked.</p>
      </article>
    </div>
  </section>

</main>

<footer class="foot">
  <span>SWATCHBOOK &mdash; ${items.length} CSS named colours</span>
  <span>1 HTML file &middot; 1 CSS file &middot; 0 script tags</span>
</footer>

</body>
</html>
`;

fs.writeFileSync(path.join(ROOT, "index.html"), html);
console.log(`built index.html: ${items.length} colours`);
for (const f of FAMILIES) console.log(`  ${f.id.padEnd(8)} ${counts[f.id]}`);
