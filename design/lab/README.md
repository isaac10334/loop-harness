# Instrument lab

Open [the lab](index.html) directly in desktop Edge. No server, login or service. These are working front-end experiments, not changes to the [canonical desk](../index.html) or its [first landing page](../landing/index.html). Agents, files, budgets, authority and job outcomes are fixtures. Drawings, layouts, local checks and interactions run in the browser.

## How to explore

**Compare** opens a second, independent copy at its defaults. Change the selector above either pane. On narrow screens the panes stack; scroll the outer rail between them. [Try two activity controls](index.html#pulse+pulse): set one to Restrained, leave the other Expressive, start both and interrupt each. Compare does not copy edits or synchronize clocks. Changing a pane, closing the second pane or resetting it discards that instance. Switching the sidebar or opening references leaves the instances alone.

Flag a **study** to add it to the shortlist. Open the flag count in the study browser to take notes and download Markdown before leaving. Flags refer to experiments, not to an exact snapshot of each pane. Nothing is automatically saved, promoted or sent. The new-tab arrow opens a fresh, larger copy.

**References** searches the [field notes](../references/field-notes.js) by source, interaction or study. Filter to one instrument and **Copy brief** to reuse the questions in another design pass. Each colored action opens the corresponding study in the primary pane. Only explicitly following an external reference leaves the offline collection.

| Study | Try this | What to watch |
| --- | --- | --- |
| [Live widget](widget/index.html) | Right-click Loom or use **…** → **+ Fork**. Change the palette, choose **Preview**, **Check**, **Switch**, **Roll back**. Use F1 with the instrument focused, or the guide button. | A preview is not a switch. Editing invalidates a check. Rollback leaves the fork in history. The expanded surface stays playable. |
| [Asset browser](library/index.html) | Hover or focus a row. Shift-select a range, open it, then move between side peek, modal, full view and tab. Try the layout grid, filters, grouping and spatial navigation. | One selection across views. No column jump when row actions appear. |
| [Magnetic dock](dock/index.html) | Drag a tab to a center, edge or the bottom rail. Try a group grip, resize a seam and undo. **Arrange** provides a non-drag path. | Does the drop match the highlighted rectangle? Floats are inside this page, not OS windows. |
| [Live activity](pulse/index.html) | Expand a running render, cancel, inject failure and retry. Then **Test glitch**. | The previous and next controls stay fixed. The deliberate glitch should register in the shift meter. |
| [Patch bay](patch/index.html) | Bind Scale to Pulse. Edit JSON, export and re-import. Try a missing reference, then revert. | Property references are validated data, never executable expressions. Failed drafts keep the last good graph. |
| [Team relay](relay/index.html) | Try flat leads, then one or two directors. Send a request, accept, hand off to a new session and deliver. | The request survives a change of context. Watch the route and remaining budget, not just the reporting lines. |
| [Liquid layout](liquid/index.html) | Try Wild versus Subtle with the same drag. Escape cancels. Preview the synthesized cues or change their order with the keyboard. | Check **vgpu / WebGPU** versus **CSS fallback**. Frame timing is not GPU time. See [build, fallback and attribution](liquid/README.md). |
| [Forecast](forecast/index.html) | Brief two agents. Change the weather, inspect each result and choose neither. Try routing, docking and asset browsing directly on the page. | An alternative product introduction. Pausing weather and trying a live tool need not discard the review. |

## Reproduce and check

Use Node 24, npm, Edge and the repo's existing Playwright Core dependency. The optional GPU bundle is local build output, not checked into Git. A checkout without it still supports the other studies and the liquid study's fallback.

```sh
npm --prefix ui ci --ignore-scripts
npm --prefix design/lab/liquid ci --ignore-scripts
npm --prefix design/lab/liquid run build
node design/tools/check-lab.mjs
node design/lab/dock/check.cjs
npm --prefix design/lab/liquid test
```

Set `CAPTURE=1` for the lab runner to write screenshots under `design/exports/lab/`. It opens file URLs offline, exercises all eight journeys, checks independent panes, focus, reduced motion and desktop/phone widths. The dedicated liquid test needs WebGPU and also checks its fallback. Use [the desk checks](../README.md) separately; the three existing portable pages do not embed this collection.

**Movement rule:** mark neighbors that must stay still with `data-stable`. Use the lab runner's `guard` around a real interaction. It samples x, y, width and height on animation frames, rejects disconnected witnesses and allows at most 0.25 CSS px drift on positive paths. A negative control must move. This catches transient shifts after input, including transforms that CLS alone can overlook. Do not mark the object that intentionally morphs. It is a regression check for specific paths, not proof of universal stability, throughput or accessibility.

Keep additions independent: one directory per study, one entry in `bench.js`, one mini-illustration in `plates.js`, and a focused test. The lab and library reuse [the offline UI SDK helper](../components/spatial.js) for directional focus. Everything in the rack is trusted local code, not an untrusted plugin host.
