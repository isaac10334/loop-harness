# Instrument lab

Open [the lab](index.html) directly in desktop Edge. No server, login or service. These are working front-end experiments, not changes to the [canonical desk](../index.html) or its [first landing page](../landing/index.html). Agents, files, budgets, authority and job outcomes are fixtures. Drawings, layouts, local checks and interactions run in the browser.

## How to explore

[Open the VGPU rack](index.html#dock) or [play Magnetic Dock full-size](dock/index.html). **VGPU** filters the list without restarting either pane; turn it off for all fourteen. [Compare Liquid and Opal](index.html#dock+dock) or try [the revised brushed Ember](dock/index.html#ember).

### Magnetic Dock

Press Play. Take the blue **Sequencer** key and pull it slowly away from the seam. The steps keep advancing in your hand. Push into Wavetable’s left edge to open a split, cross to the center to stack, then change your mind and sweep back. The ribbed handle moves the whole group. On narrow stacks the names give way to instrument symbols, with the grip on a second line if needed. Release to land, or press **Esc** to cancel.

- **Pin & pull:** while holding over Wavetable, tap Space, right-click or tap with a second finger. Pull right from the pin. Direction chooses the cut; distance sizes it, with catches at thirds and half. Move back to the pin to stack. Repeat the pin gesture to unlock. Arrows pin a side; 1/2/3 or the wheel override size. The label by the hand shows the actual fraction after minimum sizes. Enter drops.
- **Splice:** pick up Phase and trace at least 30 px along the vertical divider just left of Tone. Both banks open to accept a column spanning the full desk. Or trace a horizontal divider for a row. Crossing the divider normally doesn’t splice. A split needs two surviving banks. The same choices are in Arrange → Insert along a divider.
- **Make room:** nearby edges indent before the vacant space moves. Hit tests use the original seats, not the animated surfaces. On a scrolling rack, neighbors give locally instead of moving entire rows away from your finger. Hover just inside the top or bottom to scroll. Reduced motion retains direct manipulation without the springs.
- **Switch operation:** hold Shift to stack, Ctrl/⌘ to swap or Alt to float. In **Dock guide**, remap these and the plain drag to Auto, Stack, Swap, Float, Split or Group. Choose a starting split fraction. These settings are local to this desk until reload.
- **Fold or float:** pull a tab or group grip to the top strip to fold it or the bottom strip to float it. Double-click a docked header to fold its group. Click a shelf entry to restore it, or drag it to a new location. Alt places a window beneath the pointer. Grips and sizers snap to nearby edges; hold Shift for precision. Drag a floating grip to the top strip or double-click to return, or tap Space mid-move to steer into another group. A return uses the saved tab gap or split if still available, otherwise a new bottom split.
- **Edit:** drag onto a tab face to insert, or use Ctrl+Shift+Left/Right. Drag a seam to resize or double-click to equalize. Shift+F10 opens Arrange from a tab. Ctrl+Z undoes a layout change; Ctrl+Shift+Z redoes it. The last docked group stays on the desk. Layout history never rewinds sound edits.

**Compare** opens a second, independent copy at its defaults. Change the selector above either pane. On narrow screens the panes stack; scroll the outer rail between them. [Try two activity controls](index.html#pulse+pulse): set one to Restrained, leave the other Expressive, start both and interrupt each. Compare does not copy edits or synchronize clocks. Changing a pane, closing the second pane or resetting it discards that instance. Switching the sidebar or opening references leaves the instances alone.

Flag a **study** to add it to the shortlist. Open the flag count in the study browser to take notes and download Markdown before leaving. Flags refer to experiments, not to an exact snapshot of each pane. Nothing is automatically saved, promoted or sent. The new-tab arrow opens a fresh, larger copy.

**References** searches the [field notes](../references/field-notes.js) by source, interaction or study. Filter to one instrument and **Copy brief** to reuse the questions in another design pass. Each colored action opens the corresponding study in the primary pane. Only explicitly following an external reference leaves the offline collection.

| Study | Try this | What to watch |
| --- | --- | --- |
| [Live widget](widget/index.html) | Right-click Loom or use **…** → **+ Fork**. Change the palette, choose **Preview**, **Check**, **Switch**, **Roll back**. Use F1 with the instrument focused, or the guide button. | A preview is not a switch. Editing invalidates a check. Rollback leaves the fork in history. The expanded surface stays playable. |
| [Asset browser](library/index.html) | Hover or focus a row. Shift-select a range, open it, then move between side peek, modal, full view and tab. Try the layout grid, filters, grouping and spatial navigation. | One selection across views. No column jump when row actions appear. |
| [Magnetic dock](dock/index.html) | Pin and pull a split, trace a seam, then grab a panel as it lands. **Arrange** provides a non-drag path. | Does the instrument stay in your hand as the desk gives way? Floats are inside this page, not OS windows. |
| [Flux](flux/index.html) | Pull the magnets apart or try Split, Bloom and Fuse. Swap Prism for Petrol. | Can the reflective liquid signal the attraction between two targets? |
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

Use Node 24, npm, Edge and the repo's existing Playwright Core dependency. Both optional GPU bundles are local build output, not checked into Git. They share one pinned dependency tree. The six standalone studies use original WGSL shaders. Magnetic Dock needs only the finish build. Instead of clipping [Liquid Layout’s seven passes](liquid/glass.js) to headers, [the Dock field](dock/meniscus.js) joins rounded panel distances with a localized smooth minimum. Proximity, load and velocity change the throat between them. The same pass shades its normal and raised edge without filtering instrument text. [The other finishes](dock/coating.js) use the same live geometry. [The spring driver](dock/kinetics.js) moves the original instruments, not screenshots; only the free edges and displaced seats integrate toward a goal. The [small adapter](finish/engine.js) gives them one full-screen VGPU pass with a 16-vector uniform block and a maximum pixel ratio of 1.5. The browser still owns layout, input and sound. The [build](finish/build.mjs) carries VGPU’s [MIT notice](liquid/vgpu/LICENSE).

Use the renderer indicator, not the appearance, to tell whether WebGPU started. When it cannot run, expect labeled CSS or Canvas approximations, or a still frame for the reef. A fresh checkout may log missing local scripts until built. The liquid study keeps its own renderer and [attribution](liquid/README.md).

```sh
npm --prefix ui ci --ignore-scripts
npm --prefix design/lab/liquid ci --ignore-scripts
npm --prefix design/lab/liquid run build
node design/lab/finish/build.mjs
node design/tools/check-lab.mjs
node design/tools/check-finishes.mjs
node design/lab/dock/check.cjs
node design/lab/dock/check-steer.cjs
node design/lab/dock/check-controls.cjs
node design/lab/dock/check-gestures.cjs
node design/lab/dock/check-glass.cjs
node design/lab/dock/check-motion.cjs
npm --prefix design/lab/liquid test
```

Set `CAPTURE=1` for the lab runner to write screenshots under `design/exports/lab/`. It opens all fourteen studies offline and checks independent panes, focus, reduced motion and desktop/phone widths. The positive GPU cases require WebGPU. `check-motion.cjs` samples instrument and tab positions during playback and rapid reversals, then uses a controlled frame clock to grab a settling panel. Set `HEADED=1` and `CAPTURE_DIR` to an existing directory to watch and retain frames. `check-glass.cjs` reads the real transparent canvas to verify necking and separation, then exercises device loss and missing-engine fallback. `check-finishes.mjs` verifies actual GPU submissions, style changes, independent dock finishes, transport state during drag, inactivity at rest and no-GPU fallback. Pass `LAB_ROOT` pointing to an extracted `design/lab` to test the same files outside the checkout. These checks do not measure GPU time, audio quality or physical touchscreen behavior. Use [the desk checks](../README.md) separately; the three existing portable pages do not embed this collection.

**Movement rule:** mark neighbors that must stay still with `data-stable`. Use the lab runner's `guard` around a real interaction. It samples x, y, width and height on animation frames, rejects disconnected witnesses and allows at most 0.25 CSS px drift on positive paths. A negative control must move. This catches transient shifts after input, including transforms that CLS alone can overlook. Do not mark the object that intentionally morphs. It is a regression check for specific paths, not proof of universal stability, throughput or accessibility.

Keep additions independent: one directory per study, one entry in `bench.js`, one mini-illustration in `plates.js`, and a focused test. The lab and library reuse [the offline UI SDK helper](../components/spatial.js) for directional focus. Everything in the rack is trusted local code, not an untrusted plugin host.
