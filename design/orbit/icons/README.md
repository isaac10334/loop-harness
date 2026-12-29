# Orbit mark reader

Open [Icons](../index.html#icons) offline. Select a motion key, drag the rim or playhead, or jump to a labeled pose. Speed is local to this instrument; the workday transport is independent. Arrow keys move between marks, and Home/End jump to the first/last. On a narrow panel the top picker also reaches every key without scrolling. Use the size strip and **SVG** to inspect or copy a static mark. Grid and contrast affect only the lens.

## Editable source

[The glyph table](index.js) is the original artwork and timeline source. No icon font, external sprite or generated document is loaded. `Orbit.iconNames` lists 42 canonical names; `Orbit.icon('handoff', 20)` returns a decorative, `currentColor` SVG string. Name the enclosing control for assistive technology. The 24-unit drawing uses round 1.75-unit strokes, open ports and filled signals. Intended sizes are 16, 20, 24 and 32 px. Unknown names fall back to `icons`.

- `mark` takes the name, description, outline and optional solid path. `motion` takes the name, description, milliseconds, three pose labels and ordered layers. Keep new entries aligned with `groups` and `keyLabels`.
- `path` and `dot` layers take SVG path data, optional keys and an origin (default 12,12). Keys are `[fraction, dx, dy, opacity, scale, degrees]`; omitted fields mean identity. The sampler interpolates with smoothstep and holds the first/last key beyond the range. Finish at identity or opacity zero: the static API draws only the visible rest paths.
- The twelve gestures model delegation, collaboration, permission, blocking, recovery, forking, switching provider, decomposition, handoff, merging evidence, verification and learning. The reader starts at rest. Pointer selection previews motion once; keyboard selection is instant. With reduced motion, playback becomes manual stepping and the scrub controls stay available. There is no autonomous loop.

## VectorCraft proof

From the repository root with `vectorcraft-cli` on PATH, use a **fresh** basename. The Node recipe refuses to replace a sheet. It renders one named group per icon, not screenshots. VectorCraft converts that sheet into an editable native inspection copy and renders a proof; these are disposable outputs, not inputs to the app.

```powershell
node design/orbit/icons/proof.cjs plate-a
$d = 'design/exports/orbit-icons'
vectorcraft-cli info "$d/plate-a.svg"
vectorcraft-cli convert "$d/plate-a.svg" "$d/plate-a.vectorcraft"
vectorcraft-cli convert "$d/plate-a.vectorcraft" "$d/plate-a.png" --scale 1
```

Inspect the raster for joins, clipped tips and counter widths. Transfer any desired changes back to the glyph table. In Edge, compare the 16 px swatch against the lens, interrupt playback with the rim, jump between poses, and check the static SVG after changing size. Repeat with reduced motion and at 320 px width.
