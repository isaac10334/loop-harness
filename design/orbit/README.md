# Orbit Studio · a day at the causeway

[Open the workday](index.html) directly in current Edge. No build, service, login, network or storage. This is a **rehearsal of the desktop**, not the required installed product. It extends the [design studio](../README.md); the older desk and the three portable builds are unchanged. Each new page starts its own fictional studio.

The [Loop Harness task workspace](CONSOLE.md) can also host this workday beside a prompt in [Studio](console.html#studio). The controls here describe Classic. [Memory Tape](index.html#tape) browses people on side A and workday events on side B.

## A five-minute pass

1. **Start guided run** at the first turn. In [Foundry](index.html#foundry) ask Pip what happens if the idea fails. Change temperament, initiative and voice; try the same question. Try another body under Look. Everything stays local to this page.
2. Follow the **amber button** in the bottom transport. In [Team](index.html#org), drag Pip to Atlas, or focus Pip, press M, choose Atlas and Move. Inspect the unchanged permissions and department. Groups and Messages are independent of reporting. Isaac is creative owner, Alex is an engineering collaborator; neither can report to an agent.
3. **Receive brief** returns to the [causeway](index.html#scene). The small player beneath the picture moves the traveler. The larger player below the desk advances *events*. **Hear the team** opens [Room](index.html#room). Choose the tower pin for the handoff, or ask for a replay. Change the human speaker, interrupt, delegate a review or request a human opinion. No request grants a capability.
4. In [Plan](index.html#plan) select the shoreline tape. Try Urgent, Undo, then split it with Atlas. Undo again for the reference run. Compare time, cost, checks and dependency lines. **Start work**, follow progress and **Trace incident** into [X-ray](index.html#xray). Inspect Inputs → shoreline mask. Try the delegated route, owner and provider separately.
5. **Check forecast** in [Learning](index.html#learning). Compare the agent’s report with verified milestones. Try Failure, Early or Revised and inspect why the finish moves. The nominal 53-minute run becomes 65 after a 12-minute wait. Finishing Glacier eight minutes early saves only seven because Amber becomes critical. Times and credits are calculated from synthetic inputs, not promises.
6. **Compare routes** at the same viewpoint. Drag the divider or use arrows, Home and End. Original, Amber and Glacier reach the tower in 5, 9 and 10 of 12 simulated attempts. The stronger shoreline costs clearance. **Decide on phone** opens [Companion](index.html#mobile). Choose a route or Neither, then record the preference as Isaac. It does not promote anything. Review Learning: the finished run contributes sample 37 for the next estimate. The baseline stays active.

## Run your own session

- The sidebar groups Workspace, Review and Library. Collapse a group or hide the entire sidebar with the top-left button. On phones use the **Orbit Studio** menu (**Instruments** when embedded).
- Open [Tasks](index.html#tasks) to sort, search or filter the live rehearsal. Select a task for Plan or an assignee for Foundry. The Orbit rehearsal and the outer prompt desk keep separate task data.
- **Assets** opens scene comparisons, characters, finishes, audio and icons. Arrow keys, Home and End browse the visible thumbnails. On a phone the drawer closes after selection. **Brief** jumps from the smaller scene view to its notes.
- [Studio](CONSOLE.md) supplies the material through Magnetic Dock. The standalone page uses the dark Liquid palette. [Shared tokens](studio-theme.css) color both sides of the embedded frame. The outer dock owns WebGPU rendering.
- **Watch** on wide displays pairs two live instruments; try Room with Companion and interrupt from either, or Plan with Learning to see a changed estimate. Adjust the width with the slider. Opening the watched instrument in the main slot or resizing below 960 px closes the secondary view, not its underlying work.
- Play advances events every 4.2 seconds without switching instruments, stopping at human judgment. It pauses when the document is hidden. Select the event name to jump with its instrument, or move the workday slider to stay on the current one. **What if…** jumps to a complication. On small screens use the Learning controls for the same four branches.
- Rewinding removes the preference and new sample from the active plan. Open the event menu and choose **Restore feedback** to bring back the previous result with its plan and provider settings before replaying or making a new choice. Replay retains team, plan and incident, clears the conversation and decision, and plays from the beginning. Reset restores the fixture after confirmation. Reload discards everything. There is no cross-window or cross-device synchronization.

## Replaceable sources

[Panel conventions](CONTRACT.md) · [Fixture and event transitions](studio.js) · [Desktop and Watch](desktop.js) · [Comparison](scene.js). The illustration is the original [Lakeshore canvas recipe](../assets/lakeshore.js) at seed 72, water 6, six steps from the seal. The existing [path lens](../components/path-lens.js) and [route strip](../components/route-strip.js) drive the interactive view. The other panels share cached stills from the same renderer. No game capture or externally generated imagery.

| Instrument | Editable recipe and interaction |
| --- | --- |
| [Foundry](foundry/README.md) and [Bodies](bodies/README.md) | SVG woodcut, procedural character rigs, expression and tone scores. Compare seven poses on four silhouettes or inspect a small print at 2×. |
| [Team](org/README.md) and [Room](room/README.md) | Department islands, reporting chart, temporary groups, annotated stills and bounded local exchanges. |
| [Plan](plan/README.md) and [Learning](learning/README.md) | Dispatch order, occupancy, critical path, synthetic history, calibration, progress and rework. |
| [Companion](mobile/README.md) | Phone and tablet layouts, touch comparison, inbox, interruptions and feedback. |
| [X-ray](xray/README.md) | Select a work package and follow particles through the input, delegation and evidence paths. |
| [Materials](materials/README.md) | Open the shared Magnetic Dock finish chooser in the Loop Harness workspace or try Sand in Instrument Lab. |
| [Icons](icons/README.md) | [Browse Lucide](index.html#icons) locally. Inspect stroke, ink, scale, directed motion and licensed SVG source. Reimport and attribution are in the archive guide. Run `node design/tools/check-icons.mjs`. |
| [Sound](sound/README.md) | Audition locally synthesized material and agent cues. Mute and Silent are sampler controls. No audio starts on page load. |

The characters, dialogue, microphone transcripts, grants, task outcomes, providers, clocks and learning observations are fixtures. An estimate is not scheduling; a preference is not authorization. No Loop Kit 0.4.0, account, Cloud, Registry, speech recognition, multiplayer, native window or model integration is exercised. See the [vision](../../VISION.md) for those goals.

## Verify

Use Node 24, Edge and the design dependencies (`npm --prefix design ci --ignore-scripts` if missing). From the repository root:

```sh
node design/tools/check-orbit.mjs
node design/orbit/learning/check.mjs
```

Set `CAPTURE=1` for local screenshots in `design/exports/orbit/`. The checks use offline Chromium, pointer and keyboard input, touch emulation, reduced motion, simulated GPU unavailability and a controlled clock. They are not a hardware performance benchmark, a physical-phone trial or human accessibility sign-off.
