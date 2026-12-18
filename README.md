# SWATCHBOOK — every colour has a code

A colour-code reference for the 148 CSS named colours: **HEX, RGB and HSL** for each, plus a
tint/shade ramp and the complementary colour computed live by CSS. One HTML file, one stylesheet,
**no `<script>` tag, no `.js` file, no libraries, no build step at runtime**.

```
index.html    ~140 KB   generated from sources/css-color-names/css-color-names.json
styles.css    ~11.6 KB
tools/        build.mjs                 (tooling only — not loaded by the site)
sources/      css-color-names/          (vendored upstream colour list + its README, LICENSE, SOURCE.md)
tests/        serve.mjs + verify.mjs    (tooling only)
```

## Source and credit

The 148 colour names and hex values are not typed by hand — they are vendored from
**[bahamas10/css-color-names](https://github.com/bahamas10/css-color-names)** by Dave Eddy,
used under the **MIT licence**. The upstream `css-color-names.json`, its `README.md` and its
`LICENSE` are kept verbatim in [`sources/css-color-names/`](sources/css-color-names/), with a
`SOURCE.md` recording the exact URL and fetch date. `tools/build.mjs` reads that vendored file
directly; everything else (RGB/HSL conversion, hue families, display names, tints, shades,
complements) is computed by the build tool or by CSS in the browser.

The upstream list includes CSS aliases (`aqua`/`cyan`, `fuchsia`/`magenta`, `gray`/`grey`, …),
which is why the count is 148 names rather than 148 distinct colours.

Open `index.html` directly, or serve the folder:

```powershell
node tests/serve.mjs 8126
# http://127.0.0.1:8126
```

## What you get

- **148 colours** — every CSS Color Module named colour, including the `gray`/`grey` aliases and
  `rebeccapurple`.
- **Three code formats per colour** — `#RRGGBB`, `rgb(r, g, b)`, `hsl(h, s%, l%)`.
- **One-click selection** — every code has `user-select: all` and `cursor: copy`, so a single click
  selects the whole value; Ctrl+C is all that is left. (The browser clipboard API needs script, so
  the site selects rather than copies.)
- **Nine hue families** — Reds 14, Oranges 27, Yellows 12, Greens 21, Cyans 15, Blues 23,
  Purples 15, Pinks 5, Neutrals 16 — plus **All 148**. Tabs are sticky while you scroll.
- **Tints and shades** — a 7-step ramp per colour, computed with
  `color-mix(in oklab, var(--c) 20%…70%, white/black)`.
- **Complement** — the dot beside the ramp is
  `hsl(from var(--c) calc(h + 180) s l)` (relative colour syntax), not a pre-baked value.

## How it works without JavaScript

| Feature | The CSS / HTML that does it |
|---|---|
| Family filter | Hidden radio inputs + `#f-red:checked ~ .grid .swatch[data-f="red"] { display: flex }` |
| Active tab | `#f-red:checked ~ .tabs label[for="f-red"]` |
| Family description | `.index:has(#f-red:checked) .note-red { display: block }` |
| One-click code selection | `user-select: all; cursor: copy` |
| Tints / shades | `color-mix(in oklab, var(--c) …, white / black)` |
| Complement | `hsl(from var(--c) calc(h + 180) s l)` |
| Per-colour data | `style="--c:#FF0000"` custom property on each card |
| Sticky header + tabs | `position: sticky` + `backdrop-filter: blur()` |
| Reduced motion | `@media (prefers-reduced-motion: reduce)` |

## Verification

```powershell
node tests/verify.mjs            # 46 checks, real headless Chrome
node tests/verify.mjs --headful
```

The suite drives the page and asserts observed browser state:

- zero `<script>` elements, zero `on*` attributes, zero `.js` links, no `.js` file in the site root;
- 148 swatch cards, 148 spectrum bars, 10 tabs;
- each of the nine family tabs shows **exactly** its count and only that family; All restores 148;
- the family note follows the selected tab;
- Red is `#FF0000` / `rgb(255, 0, 0)` / `hsl(0, 100%, 50%)`; Rebecca Purple `#663399`; Alice Blue
  `#F0F8FF`; Cornflower Blue `#6495ED`;
- **all 148 chips paint exactly their HEX value** (computed `background-color` compared to the code);
- every code is `user-select: all` with `cursor: copy`;
- the ramp has 7 distinct computed tints/shades, lighter and darker than the base;
- the complement of red computes to cyan (`color(srgb 0 1 1)`);
- no horizontal overflow at 1440 / 1024 / 768 / 390 px;
- reduced motion removes transitions; opens from `file://`; zero console errors.

Screenshots are written to `screenshots/`.

## Honest limits

- **It is a reference, not an eyedropper.** Picking *any* arbitrary colour (a colour wheel, a hex
  input, an eyedropper) needs JavaScript. Without script the site can only show the 148 named
  colours — which is what it does, completely.
- **HSL values are rounded to whole degrees/percentages** by the build tool; HEX and RGB are exact.
- **Copy is select-then-Ctrl+C**, not a clipboard button — the Clipboard API requires script.
- Family assignment is by hue (neutrals = chroma ≤ 14), so a few names sit in a surprising family
  (e.g. Lavender lands in Blues, Magenta in Purples). The counts are real, the boundaries are ours.
- Tested in Chrome 159 on this machine. `color-mix()`, relative colour syntax and `:has()` are
  recent; older browsers will show flat swatches without ramps/complements.
- `index.html` is generated by `node tools/build.mjs` from
  `sources/css-color-names/css-color-names.json`; edit the source list or the build tool and
  rebuild rather than hand-editing the 2,300-line output.
