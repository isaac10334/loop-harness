# Orbit icon archive

Open [Icons](../index.html#icons) from disk. **All** starts with the 42 Orbit meanings, then the rest of Lucide. **Lucide** shows the exact 2,212 canonical names; **Motion** isolates the 12 directed adaptations. Other categories are local overlapping filters on names and tags, not an upstream taxonomy. Search accepts multiple words, legacy names and Orbit synonyms such as `delegation`. Page through groups of 42; arrows, Home and End move inside a page. Filtering never replaces the proof you are inspecting.

Click a key for a single drawing preview. Keyboard selection opens the static rest pose. Drag the rim or playhead, choose a pose or change playback speed independently of the workday. Reduced motion makes playback manual and disables speed. Every icon supports a layer-by-layer drawing study; the twelve directed sequences reveal only the changing parts (the check inside a shield, for example). These are Orbit studies, not upstream animations.

Inspect 16, 20, 24 and 32 px samples alongside the enlarged lens. Pick stroke width and ink, or reset to a 2-unit `currentColor` stroke. **SVG** shows the selected size, ink and stroke at rest even when paused mid-draw. Copy or save the self-contained source with attribution. If local clipboard permission is unavailable, the text stays selected for keyboard copy.

## Reuse and source boundaries

- [lucide.js](lucide.js) contains the complete **lucide-static 1.96.0** SVG bodies and tags, one editable row per canonical name, plus 325 legacy filename aliases mapped by identical geometry. Common 24×24 SVG wrappers are factored out. No icon font, external sprite, network request, package runtime or build is required. Load after Orbit initialization and before [index.js](index.js).
- [index.js](index.js) owns Orbit's semantic mapping, directions and reader. `Orbit.icon('git-branch', 20)` returns a decorative `currentColor` SVG. Name its enclosing control. `Orbit.iconNames` lists unique reader keys. Existing Orbit meanings win for `merge`, `phone`, `split` and the legacy `inspect`; prefix any upstream name with `lucide:` to bypass this, e.g. `Orbit.icon('lucide:phone', 16)`. Unknown names use `icons`; invalid sizes use 20 px. The API uses default ink and stroke regardless of local reader adjustments.
- [original.cjs](original.cjs) preserves the former bespoke Orbit drawings and keyframes for the [proof recipe](proof.cjs) only. Neither file is loaded at runtime. `node design/orbit/icons/proof.cjs plate-a` writes a grouped SVG into `design/exports/orbit-icons/` and refuses replacement. This historical proof is not a Lucide export.

## Selection and licensing

[Lucide](https://lucide.dev/) fits the existing round 24-unit grid, single-width controls and offline search through supplied tags. Preserve the complete [ISC and Feather MIT notices](LICENSE-lucide.txt) with redistributions, including pages using `Orbit.icon`. The static export embeds both notices. No third-party motion or proprietary player is bundled.

Alternatives considered for this instrument:

- [Tabler](https://tabler.io/icons) (MIT) also fits the grid and offers more breadth; a second outline and filled collection would add redundant results.
- [Phosphor](https://phosphoricons.com/) (MIT) offers multiple designed weights, useful for a weight comparison rather than continuous stroke inspection.
- [Iconoir](https://iconoir.com/) (MIT) offers a lighter outline language; Lucide's tags and legacy names better serve this searchable archive.
- [Material Line Icons / line-md](https://github.com/cyberalien/line-md) (MIT) is an open animated SVG alternative to [Lordicon](https://lordicon.com/). Instead of mixing a second visual family or assuming redistribution rights to a hosted catalog, Orbit controls the same local SVG layers for scrubbing, reduced motion and exact static rests.

## Reproduce and verify

From the repository root with Node 24, npm and `tar`, download the pinned [source package](https://www.npmjs.com/package/lucide-static/v/1.96.0) to a temporary location. Only the first command needs network access. [import.mjs](import.mjs) checks SHA-512 before reading the tarball, validates counts and alias matches, and rewrites only the local archive and license. Make adaptations in the reader, not the generated file. Review the motion layer indices when upgrading.

```powershell
npm pack lucide-static@1.96.0 --ignore-scripts --pack-destination $env:TEMP
node design/orbit/icons/import.mjs "$env:TEMP/lucide-static-1.96.0.tgz"
node design/tools/check-icons.mjs
```

The [offline Edge check](../../tools/check-icons.mjs) uses the same design Playwright Core installation as [check-orbit](../../tools/check-orbit.mjs). It covers canonical and legacy resolution, motion and stepping, filter and keyboard behavior, actual export bytes, selection persistence and 320 px fit.
