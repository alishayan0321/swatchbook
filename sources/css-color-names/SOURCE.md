# Source — `css-color-names`

The 148 colour names and hex values in SWATCHBOOK come from this upstream project:

- **Repository:** https://github.com/bahamas10/css-color-names
- **File used:** `css-color-names.json` (vendored here verbatim as `css-color-names.json`)
- **Author:** Dave Eddy
- **Licence:** MIT — see [`LICENSE`](LICENSE) in this folder; the upstream `README.md` is vendored beside it.
- **Fetched:** 2026-12-18, from `https://raw.githubusercontent.com/bahamas10/css-color-names/master/css-color-names.json`

`tools/build.mjs` reads `sources/css-color-names/css-color-names.json` directly to generate
`index.html`. Everything else — RGB/HSL conversion, hue-family grouping, display names, tints,
shades and complements — is computed by the build tool or by CSS in the browser.

The upstream list is a JSON object mapping lowercase CSS colour names to `#rrggbb` hex strings.
It includes the CSS aliases (`aqua`/`cyan`, `fuchsia`/`magenta`, `gray`/`grey`, …), which is why
the count is 148 names rather than 148 distinct colours.
