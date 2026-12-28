# Instrument lab

Open [the lab](index.html) directly in desktop Edge. No server, login or service. These are working front-end experiments, not changes to the [canonical desk](../index.html) or its [first landing page](../landing/index.html). Agents, files, budgets, authority and job outcomes are fixtures. Drawings, layouts, local checks and interactions run in the browser.

## How to explore

[Start in Magnetic Dock](index.html). Pocket Reef shares a stack with Wavetable and Phase. **Instruments** opens the library: click to add a study to the largest bay, drag a new study into place, or click a marked item to find it. The [sound desk alone](dock/index.html) starts with Wavetable. **Lab** opens the [comparison bench](index.html#dock) with references and review notes. **VGPU** filters its list without restarting either pane.

**Sub-dock** adds another working desk, up to two levels deep. It has its own layout, history, and blueprints. It follows its parent’s material and inset until you change them locally. Choose **Follow parent material and inset** to reconnect. In current Edge, switching tabs, folding and rearranging keep the child page alive. Closing a study unloads it: Undo restores its place, not discarded edits. Reload resets the workspace.

### Magnetic Dock

Press Play. Pull **Sequencer** slowly away from its seam by the name. The steps keep advancing in your hand. Push into Wavetable’s left edge to open a split, cross to the center to stack, then change your mind and sweep back. The dotted handle moves a whole group. On narrow stacks the names give way to instrument symbols, with the grip on a second line if needed. Release to land, or press **Esc** to cancel.

- **Materials:** use the swatch to set a finish and its panel inset. Compare [Reef](dock/index.html#reef)’s molded shell, recessed screens and raised keys with Liquid, [Pool](dock/index.html#pool), [Jello](dock/index.html#jello), Mica, Prism, Aerogel and Beeswax. Reef needs no GPU. Zero intensity also stops drawing. Liquid, Pool and Prism sample the live instrument controls for their optical response, not screenshots or playback meters.
- **Rim and joins:** Liquid, Pool, Jello and Beeswax remember separate **Smooth rim**, **Rim radius** and **Join softness** settings. Try moving Smooth rim from zero to full at a T-junction. In Jello compare sharp and soft contact, then change **Drag stretch** while keeping the raised lip. In Pool move across the water to send out a short ripple. Reduced motion keeps the still caustics. Material sliders require WebGPU.
- **Inspect:** click **Inspect** to turn the panels over, or use **I** for an instant switch. Pick an instrument on a stack, adjust its preferred width and height or turn guidance off. The dashed outline is the current slot; the solid outline is the preference. Try a divider while still on the back. Pull past the catch or hold Shift to bypass it. Press Esc to return. Set **Limit** to enforce the preferred width, height or both, separately from guide catches. Sequencer starts at a 280 px height limit. Flexible finishes resist overtravel and settle back on release; rigid finishes and reduced motion stop at the limit. A tiled bank still fills its allotted space if there is no divider on that axis or limits conflict. A tall Sequencer runs the same 16 steps vertically. **Finish** overrides the shared skin for one instrument. **Lock against closing** protects a tab (on for Master). Preferences follow instruments through layout undo.

- **Pin & pull:** while holding over Wavetable, tap Space, right-click or tap with a second finger. Pull right from the pin. Direction chooses the cut; distance sizes it, with catches at thirds and half. Move back to the pin to stack. Repeat the pin gesture to unlock. Arrows pin a side; 1/2/3 or the wheel override size. The label by the hand shows the actual fraction after minimum sizes. Enter drops.
- **Splice:** pick up Phase and trace at least 30 px along the vertical divider just left of Tone. Both banks open to accept a column spanning the full desk. Or trace a horizontal divider for a row. Crossing the divider normally doesn’t splice. A split needs two surviving banks. The same choices are in Arrange → Insert along a divider.
- **Drop zones:** press **Z** before or during a drag, or choose **Show drop zones** in Dock guide. Green centers stack, blue edges split one panel, dashed headers insert tabs and the gold outer rim splits the whole desk. White marks the current choice. Moving straight over a divider won’t splice it. A local split follows the recipient’s edges. A tab revealed by the move inherits the existing seat, even if it prefers less space; the next divider resize applies its limits. To split the whole desk, push to any window edge, including past the fold and float strips. Look for the gold outline and **Desk** label. If a column won’t fit, the desk won’t silently turn it into a row. On a scrolling rack, hover just inside the top or bottom to scroll. Reduced motion skips settling.
- **Move or swap:** dragging one tab from a stack carries a small chip; dotted outlines show which neighbors would move. The grip carries the live group. Hold a tab or grip still until **Drag to swap** appears, then drag to the other panel. Middle-click a tab, press Delete on a focused tab, or use Arrange to close it.
- **Switch operation:** hold Shift to stack, Ctrl/⌘ to swap or Alt to float. In **Dock guide**, remap these and the plain drag to Auto, Stack, Swap, Float, Split or Group. Choose a starting split fraction. These settings are local to this desk until reload.
- **Fold or float:** pull a tab or group grip to the top strip to fold it or the bottom strip to float it. Double-click a docked header to fold its group. Click a shelf entry to restore it, or drag it to a new location. Alt places a window beneath the pointer. Grips and sizers snap to nearby edges; hold Shift for precision. Drag a floating grip to the top strip or double-click to return, or tap Space mid-move to steer into another group. A return uses the saved tab gap or split if still available, otherwise a new bottom split.
- **Dividers:** drag across to resize, double-click to equalize, or pull either endpoint to expose the available connections. Pull down between Presets and Wavetable. Follow one of the two curved paths to its dot to extend that side. The chosen target fills in and the solid line and outline preview the cut without moving the panels. Release to connect, or pull back or press Esc to cancel. Pull right on the divider above Sequencer to link both rows. If the dividers are offset, choose which side to keep. Once linked, pull away from the junction to separate. Pull a long cut inward to shorten at a cross-cut. Focus a divider and use Enter (Shift+Enter for the other side) or resize with the arrow keys. A single uninterrupted split with no crossing has nowhere to extend.
- **Edit:** drag anywhere on a header to insert, or use Ctrl+Shift+Left/Right. A peeled tab won’t auto-split its own stack until you leave the stack and return. Pin it with an arrow for an immediate split. Shift+F10 opens Arrange from a tab. Ctrl+Z undoes a layout change; Ctrl+Shift+Z redoes it. The last docked group stays on the desk. Layout history never rewinds sound edits.

**Compare** opens a second, independent copy at its defaults. Change the selector above either pane. On narrow screens the panes stack; scroll the outer rail between them. [Try two activity controls](index.html#pulse+pulse): set one to Restrained, leave the other Expressive, start both and interrupt each. Compare does not copy edits or synchronize clocks. Changing a pane, closing the second pane or resetting it discards that instance. Switching the sidebar or opening references leaves the instances alone.

Flag a **study** to add it to the shortlist. Open the flag count in the study browser to take notes and download Markdown before leaving. Flags refer to experiments, not to an exact snapshot of each pane. Nothing is automatically saved, promoted or sent. The new-tab arrow opens a fresh, larger copy.

**References** searches the [field notes](../references/field-notes.js) by source, interaction or study. Filter to one instrument and **Copy brief** to reuse the questions in another design pass. Each colored action opens the corresponding study in the primary pane. Only explicitly following an external reference leaves the offline collection.

| Study | Try this | What to watch |
| --- | --- | --- |
| [Live widget](widget/index.html) | Right-click Loom or use **…** → **+ Fork**. Change the palette, choose **Preview**, **Check**, **Switch**, **Roll back**. Use F1 with the instrument focused, or the guide button. | A preview is not a switch. Editing invalidates a check. Rollback leaves the fork in history. The expanded surface stays playable. |
| [Asset browser](library/index.html) | Hover or focus a row. Shift-select a range, open it, then move between side peek, modal, full view and tab. Try the layout grid, filters, grouping and spatial navigation. | One selection across views. No column jump when row actions appear. |
| [Magnetic dock](dock/index.html) | Pin and pull a split, trace a seam, then grab a panel as it lands. **Arrange** provides a non-drag path. | Does the instrument stay in your hand as the desk gives way? Floats are inside this page, not OS windows. |
| [Pocket Reef](pixels/index.html) | Steer Pico through the reef, hatch a jellyfish, lower the resolution and try Lunar. | Compare discrete pixel steps with the fluid response of the creatures. |
| [Swarm](swarm/index.html) | Switch from Bloom to Moth, choose Vortex and pin a force in the field. | Drag a formation apart and watch it resolve. |
| [Foil](foil/index.html) | Spin the platter, then change the groove density and finish. | Does light make direction and momentum easier to read? |
| [Filament](filament/index.html) | Stretch the pins, pluck the fibers and compare Silk with Woven gold. | Follow the change in tension without moving the controls. |
| [Relief](relief/index.html) | Raise a ridge, carve a channel, change the angle of the light and undo. | Which details should stay legible on a physical-looking control? |
| [Live activity](pulse/index.html) | Expand a running render, cancel, inject failure and retry. Then **Test glitch**. | The previous and next controls stay fixed. The deliberate glitch should register in the shift meter. |
| [Patch bay](patch/index.html) | Bind Scale to Pulse. Edit JSON, export and re-import. Try a missing reference, then revert. | Property references are validated data, never executable expressions. Failed drafts keep the last good graph. |
| [Team relay](relay/index.html) | Try flat leads, then one or two directors. Send a request, accept, hand off to a new session and deliver. | The request survives a change of context. Watch the route and remaining budget, not just the reporting lines. |
| [Liquid layout](liquid/index.html) | Try Wild versus Subtle with the same drag. Escape cancels. Preview the synthesized cues or change their order with the keyboard. | Check **vgpu / WebGPU** versus **CSS fallback**. Frame timing is not GPU time. See [build, fallback and attribution](liquid/README.md). |
| [Forecast](forecast/index.html) | Brief two agents. Change the weather, inspect each result and choose neither. Try routing, docking and asset browsing directly on the page. | An alternative product introduction. Pausing weather and trying a live tool need not discard the review. |

## Reproduce and check

Use Node 24, npm, Edge and the repo's existing Playwright Core dependency. The optional GPU builds share one pinned dependency tree and produce ignored local bundles. The five standalone shader studies use the [single-pass adapter](finish/engine.js). The [finish build](finish/build.mjs) includes VGPU’s [MIT notice](liquid/vgpu/LICENSE) and bundles [UI SDK Web Components](dock/primitives.ts) (Apache-2.0) for the transport, instrument buttons and scroll areas. Without these bundles the desk uses CSS, native controls and native scrolling. The local agent bridge, custom scroll thumbs and elastic overtravel need the build. No server, React or service client is required.

The Dock runs [Liquid Layout’s seven passes](liquid/vgpu/liquid-pipeline.ts) with its own [distance field](dock/field.wgsl) and [material shading](dock/materials.wgsl). The build substitutes those two stages for Dock only. Proximity, velocity and pressure from the [live instruments](dock/meniscus.js) change the join. The [spring driver](dock/kinetics.js) moves only the held panel’s free edges while you aim. Seats settle after release, and a new tab inherits its recipient’s frame rather than the pickup velocity. Text and controls remain native DOM. The renderer sleeps at rest. A bounded startup gate reveals the measured instruments with either the ready field or the CSS fallback; a late adapter cannot restyle an active desk.

Use the renderer indicator, not the appearance, to tell whether WebGPU started. When it cannot run, expect labeled CSS or Canvas approximations, or a still frame for the reef. A fresh checkout may log missing local scripts until built. The liquid study keeps its own renderer and [attribution](liquid/README.md).

```sh
npm --prefix ui ci --ignore-scripts
npm --prefix design/lab/liquid ci --ignore-scripts
npm --prefix design/lab/liquid run build
node design/lab/finish/build.mjs
node design/tools/check-lab.mjs
node design/tools/check-finishes.mjs
npm --prefix design/lab/liquid run check:dock
node design/lab/dock/check-workspace.cjs
node design/lab/dock/check.cjs
node design/lab/dock/check-steer.cjs
node design/lab/dock/check-zones.cjs
node design/lab/dock/check-resize.cjs
node design/lab/dock/check-controls.cjs
node design/lab/dock/check-gestures.cjs
node design/lab/dock/check-glass.cjs
node design/lab/dock/check-light.cjs
node design/lab/dock/check-motion.cjs
node design/lab/dock/check-blueprints.cjs
node design/lab/dock/check-stability.cjs
npm --prefix design/lab/liquid test
```

Set `CAPTURE=1` for the lab runner to write screenshots under `design/exports/lab/`. It opens all thirteen studies offline and checks independent panes, focus, reduced motion and desktop/phone widths. The positive GPU cases require WebGPU. `check-zones.cjs` checks the visible center after a split preview and lands on each outer edge. `check-resize.cjs` tests capture, visible connection choices, switching and canceling a join, keeping either row height, linked seams and guide catches. `check-gestures.cjs` includes touch-emulated divider release and cancellation with reduced motion. `check-light.cjs` samples final WebGPU pixels during row and column resizes at 110% display scaling. It checks lighting on distant rims and inside the resized panel. `check-workspace.cjs` exercises the default route, SDK agent, scroll thumb, transport keys, child state, inheritance, launch gestures, locks, swaps and limits. `check-motion.cjs` samples instrument and tab positions during playback and rapid reversals, then uses a controlled frame clock to grab a settling panel. Set `HEADED=1` and `CAPTURE_DIR` to an existing directory to watch and retain frames. `check-glass.cjs` reads the floating-point field and composited canvas to verify the join, separation, material responses, disposal and fallback. `check-blueprints.cjs` checks flip reversal, overrides, history and live pads. `check-stability.cjs` delays renderer loading and device creation, tests native selection and measures nearby controls frame by frame. `check-finishes.mjs` verifies actual GPU submissions, style changes, independent dock finishes, transport state during drag, inactivity at rest and no-GPU fallback. Pass `LAB_ROOT` pointing to an extracted `design/lab` to test the same files outside the checkout. These checks do not measure GPU time, audio quality or physical touchscreen behavior. Use [the desk checks](../README.md) separately; the three existing portable pages do not embed this collection.

**Movement rule:** mark neighbors that must stay still with `data-stable`. Use the lab runner's `guard` around a real interaction. It samples x, y, width and height on animation frames, rejects disconnected witnesses and allows at most 0.25 CSS px drift on positive paths. A negative control must move. This catches transient shifts after input, including transforms that CLS alone can overlook. Do not mark the object that intentionally morphs. It is a regression check for specific paths, not proof of universal stability, throughput or accessibility.

Keep additions independent: one directory per study, one entry in `bench.js`, one mini-illustration in `plates.js`, and a focused test. The lab and library reuse [the offline UI SDK helper](../components/spatial.js) for directional focus. Everything in the rack is trusted local code, not an untrusted plugin host.
