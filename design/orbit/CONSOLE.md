# Forecast → Orbit Studio

[Start on the train](console.html) · [Open the desk](console.html#scene) · [Cast a teammate](console.html#foundry) · [Jump to the phone decision](console.html#mobile) · [Memory Tape](console.html#tape) · [Icon archive](console.html#icons)

Build the shared Lab bundles below, then open the local file in Edge. Without the bundles the dock uses native controls and a static finish. This rehearses an installed desktop and its companion; it does not install anything. No server, external fonts, storage, account or provider. Reload discards every workspace. Separate browser tabs are independent. To keep a conversation, use **Return to Forecast** in the workspace menu rather than opening another tab.

## Five minutes at Lakeshore

1. Change the weather. On the phone, open **Team room**, send a note about the bend, then **Open desktop**. On a narrow display choose **Use phone**, then **Back to train**. The same note is in Room. The phone and desktop read one in-memory state, not a network feed.
2. Use the amber control to **Shape an agent**. Pin a comparison, change the preset and ask the same question. **New agent** starts from the current profile. Name the guest, then **Place in team**. Move the guest on the map or use the reporting selector. Two guest berths per workspace; reporting never adds grants. Isaac owns creative direction; Alex is a human engineering collaborator.
3. **Receive brief**. Find the tower without a tutorial. In the call sheet, give your guest the shoreline trial; watch the estimate change. Restore Forge for the reference run. Try moving a tab or duplicating Direction before continuing. Use **Hear the team** to inspect the handoff or ask an agent directly. Try the Team map’s Messages view for filtered transmission playback.
4. **See estimate**. Inspect the critical path. Start work, follow progress, then inspect the missing mask in X-ray. Recheck the forecast against the verified milestones. With default inputs the 53-minute plan becomes 65 minutes; the alternate early shoreline makes it 46, not 45, because Amber constrains completion.
5. Compare the same approach at step 6. Original, Amber and Glacier reach the tower in 5, 9 and 10 of 12 fictional trials. **Send to phone**; compare width and daylight visibility, then record Isaac’s preference. On shorter displays use **See results & choose**. Review Learning: 37 simulated observations now inform the next estimate. No selection replaces the baseline.

**Play** runs the fixture without steering your desk and stops before a human decision. The chapter title opens direct jumps. Scrub to keep the current panel. The branch button selects one of four incidents. Rewind drops feedback from the active forecast; the chapter menu can restore it with its inputs. Confirming **Replay** clears messages, drafts and feedback and runs with the retained cast, plan and scenario. **Reset workspace** discards its edits only. The workday is deterministic for fixed inputs; pointer motion, sand and sound are not part of the event log.

## Build a desk

The switcher offers Direction, Conversation, Engineering, Planning, Monitor and Casting. The chevron menu duplicates a layout under a new name or restores the preset. The Orbit Studio menu creates independent named local workspaces. Instrument state belongs to the workspace; split ratios, tabs and finish belong to the desk. The guide selects preset desks and specific companion tabs; use the instrument picker and transport for free exploration. Unmounted tools save their own working data, not every transient scroll position or animation frame.

- [Magnetic Dock](../lab/README.md) runs the desk. Drag a tab to an edge to split or the middle to stack. Hold before dragging to swap. Use Shift+F10 for Arrange, Ctrl+Z for layout undo and **I** for blueprints. Double-click a group header to fold it onto the shelf. On narrow screens scroll between bays or use Instruments to bring one into view.
- The material swatch and [Materials](console.html#materials) use the same [finish registry](../lab/dock/themes.js). Planning starts with **Sand**. Move along the bottom rim to part a dune and watch it settle. Reduced motion keeps the grains still. The seven-pass VGPU compositor draws one field for the whole desk. Check the renderer label in the swatch menu. Reef uses CSS by design.
- Orbit supplies panel recipes and desk presets. The [shared shell](../lab/dock/shell.js) supplies the same Vercel UI SDK buttons and scroll area as the Lab, and the workday transport uses the SDK toolbar. Layout undo resets on desk switch. Per-instrument blueprints, finish adjustments and the scroll position return with the desk.
- [Memory Tape](tape/index.js): side A browses people and opens profiles, side B cues workday events. Play scans the tape without changing the simulation. **Open** commits the seek and opens Room. Reel area follows tape length. [Pocket Reef](../lab/pixels/index.html) remains in the lab.
- [Desk sounds](sound/README.md) are opt-in in the workspace menu. No recording; the phone transcript is a text fixture. [Lucide](icons/README.md) is local, including editable SVGs and license notices. Character illustrations remain distinct from utility glyphs.

## Verification

With Node 24, Edge and the existing `ui` development dependencies, run from the repository root:

```sh
npm --prefix design/lab/liquid ci --ignore-scripts
node design/lab/finish/build.mjs
npm --prefix design/lab/liquid run check:dock
node design/tools/check-console.mjs
node design/lab/dock/check-glass.cjs
node design/orbit/foundry/check.mjs
node design/tools/check-icons.mjs
node design/tools/check-orbit.mjs
node design/orbit/learning/check.mjs
node design/tools/profile-dock.mjs --orbit
```

Set `CAPTURE=1` for the console check alone to regenerate local screenshots in `design/exports/console/`. See [measurements](../lab/dock/PERFORMANCE.md) for sample boundaries. The tests use offline Edge and emulated touch, visibility and GPU restrictions; no physical device, live synchronization, native shell, provider, billing, Loop Kit integration or human listening test is implied.
