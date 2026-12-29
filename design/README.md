# Loop Harness design studio

## Run Studio

From the repository root with Node 24.2+ and npm, install once and start the development server.

```sh
npm --prefix design ci --ignore-scripts
npm --prefix design run dev
```

Open [Studio](http://127.0.0.1:4173/). Orbit and the prompt editor share a dock. Use **Instruments** to drag a study into a new pane, or press **Ctrl+K** in the desk to search tasks, people, panels and studies. **Studio → Workspace** returns to the four planning panels. [Compare studies](http://127.0.0.1:4173/lab/#dock+pixels) keeps two independent copies and a shortlist. The fixtures run entirely in the browser.

The server binds to IPv4 loopback. Set `PORT` to change the port. Edits to TypeScript, JavaScript, styles, pages, shaders and artwork rebuild the bundles and reload the page with source maps. **Reload discards drafts.** Restart the server for tooling or dependency changes. For a stable offline snapshot run `npm --prefix design run build` and open [Studio from disk](orbit/console.html#studio). The original desk, landing page and playground still work directly after checkout.

| Check from the repository root | Coverage |
| --- | --- |
| `npm --prefix design run check` | Oxlint across design sources, strict TypeScript and desk model tests |
| `npm --prefix design test` | Build, checks above, loopback integration and offline Edge tests for Quick Open, planning and nested docks |
| `npm --prefix design run test:studies` | After building, exercise the bench, Classic Orbit and three portable pages in Edge |
| `npm --prefix design run test:gpu` | After building, check actual WebGPU rendering, idle behavior, disposal and fallback in Edge |

[One build](tools/build.ts) shares the UI SDK, VGPU and Playwright versions pinned in this directory. The [dock runtime](lab/dock/runtime.js) owns load order. [Layout constructors](lab/dock/layout.ts) and the [catalog](lab/studies.ts) are shared by the task workspace and sound desk. [The renderer](lab/finish/renderer.ts) owns device lifetime. Both liquid surfaces share [the seven-pass adapter](lab/finish/liquid.ts). Keep the two shader variants separate. The scoped npm override updates the transitive MCP server pinned by VGPU 0.7.1. The prototype does not start that server.

## Other entry points

| Location | What belongs here |
| --- | --- |
| [index.html](index.html) | Canonical desk and ordered list of scripts and styles |
| [Landing](landing/index.html) | Interactive path comparison and simulated preference |
| [Playground](playground/index.html) | Inspect the same control against three repeatable fixtures |
| [Instrument lab](lab/index.html) · [Guide and checks](lab/README.md) | Arrange live studies in Magnetic Dock, open independent sub-docks or [compare two studies](lab/index.html#dock+pixels). The [particle field](lab/swarm/index.html) and [landing concept](lab/forecast/index.html) also run alone. Independent of the three single-file builds. |
| [Loop Harness task workspace](orbit/console.html) · [Build and guide](orbit/CONSOLE.md) | Split and recombine prompts, inspect local agent profiles and adjust duration on the timeline. Uses the Lab’s Magnetic Dock, VGPU and Vercel UI SDK build. |
| [Orbit Studio workday](orbit/index.html) · [Guide and checks](orbit/README.md) | Follow a causeway brief from agent customization to mobile feedback. Pair live views with Watch. Uses the shared Lakeshore artwork, route strip and path lens. Separate from the three portable builds. |
| [Reference library](references/field-notes.js) | Search via **References** in the lab, follow sources and copy a filtered design brief. |
| [components](components/) | Reusable browser controls and offline SDK behavior |
| [assets](assets/) | Reusable mark, icon paths and procedural illustrations |
| [src](src/) | Workspace shell, panels, variants and interaction logic |
| [styles](styles/) | Base, workbench, studio and planning styles, in cascade order |
| [plugins](plugins/) | Creative tools, hosted game and session widget fixtures |
| [tools](tools/) | Packaging and offline checks |
| `exports/` | Local-only portable build, previous builds and captures; never edit or commit |

For portable copies, use the original no-build pages. From the repository root, `node design/tools/pack.mjs` refreshes `Loop Harness.html`, `Landing.html` and `Playground.html` in `design/exports/`. Each renders alone; keep the three together for navigation. Append a new filename for a desk-only copy; existing custom paths are refused.

Run `node design/tools/check.mjs` with Edge and the `design` development dependencies installed. It refreshes all three exports, exercises each source and portable page offline, and compares desktop and narrow screenshots with reduced motion. Set `CAPTURE=1` to keep images under `exports/` or `BROWSER_CHANNEL=chrome` to use Chrome.

## Replay a comparison

1. In the [workbench](index.html), choose **Play**, move a step, then **Compare**. The comparison starts at your position. The vertical divider compares Original with Amber’s center lights or Glacier’s edge markings. Drag it or focus it and use arrows, Home or End. **2×** crops both sides around the same causeway.
2. The separate horizontal control moves the traveler. Play the route, scrub, or jump to **First turn** (six steps left). This is a generated approach in the selected lane, not a recording of the player’s movements. The live game stays put. Escape closes the comparison without changing it.
3. **Pin this moment** pauses playback. Edit the observation, then **Save pin**. This replaces one working feedback pin, not a proposal or vote. Open the replay under the observation to restore the exact step, lane, provider, zoom and split. **Draft plan** explicitly attaches it to a new plan. Change water or seed: the old replay remains inspectable but its scene pin disappears. Restore the inputs, remove the replay, or capture a new one before drafting again.
4. On the [landing page](landing/index.html), follow **Go to first turn**, then choose a preference or neither. The local receipt keeps that moment even after seeking. In the [playground](playground/index.html), vary water and forest density without losing your place. Change fixtures to reset terrain and position; **Reset preview** also restores Amber, 38% original and 1×.

### Reuse and handoff

- Load `styles/tokens.css`, `components/path-lens.css` and `components/route-strip.css`, then `assets/lakeshore.js`, `components/route-strip.js` and `components/path-lens.js` in order. Place `<path-lens></path-lens>` and call `lens.show({ seed: 72, water: 6, look: 2 })` after connection. Listen for `input`; read `lens.frame.step` (remaining steps), `lens.dataset.provider`, `lens.range.value` (percent original) and `lens.hasAttribute("zoomed")`. Use `lens.seek(6)`, `lens.pause()` and `lens.zoom(true)` for host actions. `show` resets the supplied frame, not the crop or divider.
- `<route-strip>` also works alone. Set `.step` to pause and seek silently; user changes emit `routechange` with `detail.step`. The native range runs from 0 to 10 **elapsed**, so the displayed count runs from 10 to 0. Static by default. Only deliberate playback advances a tile every 650 ms. Manual seeking, hiding the page or disconnecting stops playback. Reduced motion needs no animation to reach any state.
- `assets/lakeshore.js` is the original, editable 900 × 600 illustration recipe. The seed, terrain and height key one cached backdrop; the two proposals replace only lane inlays. The traveler and the desk pin in `src/replay.js` share the `lakeshorePoint(lane, step)` projection. The contour motif is editable SVG in `landing/landing.css`. No external imagery, fonts or runtime requests.
- Check `design/tools/check.mjs` from the repo root after edits. It checks source/export screenshot equality, route and divider keys, detail view, saved/stale replay, plan dependencies, phone controls, landing receipt and playground reset. Also try uninterrupted playback, interrupt with a landmark and test Escape while playing. Treat screenshots as visual checks, not evidence of human accessibility testing.
- **Next study:** try a real lane change with the same controls. Is a synthetic approach enough, or do reviewers need the exact detour that preceded a pin? Preserve the separation between an observed trace and a generated preview. The current pin and plan are memory-only, with no durable history or agent calls.

- In the asset drawer, arrow keys move between cards by screen position without activating them. `components/spatial.js` is the Apache-2.0 licensed, tree-shaken [UI SDK Core](https://ui-sdk.dev/docs/core/llms.txt) helper, not AI SDK. To refresh in a disposable directory, install `@ui-sdk/core@0.1.0-beta.26` and `esbuild@0.28.2`, bundle `import {nearestInDirection} from "@ui-sdk/core"; window.nearestInDirection = nearestInDirection;` as a browser IIFE, and prepend the package license and version in a comment. The checked-in script keeps file URLs usable without installing dependencies. No agent bridge, production framework or service changes.

Use Git history for prior iterations. Keep screenshots and old standalone demos out of the source tree under `exports/history/`. Do not package personal guides, run histories or live workspace data.

## Direction and review

- Edit the goal or click the speech pin on the causeway. Use its crosshair to move it (click or arrows and Enter; Escape cancels). Moving a pin by hand detaches the replay. Write a short observation and draft a plan. This local scenario uses fixed planning templates; drafting again resets the four proposed tasks.
- Expand a proposal to edit its instruction, inspect estimated reads, changes and creations, and set a local earliest start. Use arrows to reorder parallel proposals. The diagram keeps stable input identities even when priority changes. Select Amber, Glacier or Replay on the diagram to inspect its prerequisite. Simulate verification of all three to release the comparison. No real prompts are sent or scheduled.
- Switch between Original, Amber and Glacier in the same scene. Record a preference or neither. The simulation restores the original, leaves the goal open and keeps the reason for the next draft. Changing water or seed invalidates a comparison. See [vision](../VISION.md) and [interaction spec](../specs/harness.md).

## Studio walkthrough

- Select Wizard Tower → Play. Move with WASD or the arrow keys and press E at the seal. On phones the desk opens on the scene instead of the Plan panel; use the on-screen arrows and Seal button. The pop-out mirrors the same scene. Change water, pines or the seed. This is a tiny original browser study of the lakeshore interaction, not the native engine or a production World IR editor.
- In Agents, pick a role or use @Mina in the team room. Try toggling relay. Ask for a checklist or click Session guide. Import a local guide with article, summary, details and pre elements. Imported content is read as text, not run. Inspect the check, copy or draft a prompt, and explicitly confirm verification to advance. Pin for this visit or dismiss. Never put sensitive data into a shared screenshot or clipboard.
- Open Compact asset strip → Preview, then revert or apply locally. Each apply snapshots prior object values for restoration as drafts. The pencil opens Harness edit mode. Inspect a layer, float a widget, or edit a bounded JSON recipe. All drafts, chat, backups and grants reset on reload. These are UI fixtures, not real cross-workspace authority, durable variants, agent calls, or a general-purpose runtime.
- Engine separates cloud selection, local projection, sync settings and simulated per-agent access. The Git adapter is configured there rather than a top-level tab.

## Workbench walkthrough

- Expand `src → scenes`, open a file, edit it and jump through its outline. Under Engine, select Git to stage or unstage changes. Tasks and Run open a simulated terminal. The editor buffers, staging and test results are in memory only; nothing touches a checkout or executes a command.
- In Explorer → Wiring, change Project files to Cloud snapshot. Use Show in asset browser to focus its provider, then Back to see the source-only tree. Engine and Tasks have separate wiring. Try disconnecting a section, or setting Creative tools to Enabled forks after pinning a fork.
- Close the drawer, then reveal a provider again. Click a provider card to inspect its wiring or edit a creative recipe. Select Images or Characters and filter the strip to preview an asset beside the editor.
- `src/bench.js` owns the tree, feed selections and tab navigation; `src/surfaces.js` owns the editor, terminal and bottom drawer. `styles/workbench.css` supplies dark workbench styling. The tree recurses over sample paths; this is a density study, not a performance test of large repositories.

## Creative workspace checks

1. In Art direction, disconnect Loop Cloud. Nine items become six. Open Characters: it still has both people. Reconnect the cloud in Art direction and check Events. Pause sync to see the local state reflected in the footer.
2. Enable `star(asset)` in Hooks. Create an image, choose a scene and add it. The same asset now appears in Environments and Starred. The prompt changes the seed, not the semantics. Create a character with a different silhouette and palette; select it to download a PNG.
3. Open Provider IDE. Change the image title and `scene` (0–5). Build a preview and use the fork. Check both Create and the sidebar. Restore the built-in from Providers. Adding a `network` key should fail without changing the current binding. Disable both tools: the launchers disappear but saved outputs remain until refresh.

## Source and boundaries

- `assets/loop.svg` is a proposed mark; `assets/icons.js` exposes 24-unit paths. `assets/prints.js` is the editable illustration recipe, not a model. Call `paint(canvas, descriptor)` to render a 1200 × 800 fixture. All artwork here is original to the study.
- `plugins/` contains the two independent trusted demo contributions (commands, forms, sample descriptors and editable defaults). Remove either script tag and the corresponding tool is absent. `desk.js` composes the view, inspector and registry. No external or user-supplied modules should be loaded: this is not a sandbox.
- Inspired by Loop's derived views, scoped capabilities and variant proposals: a view selects objects, a fork previews before rebinding, and changing a binding does not imply new grants. Names and recipes are illustrative, not published WIT contracts. The IDE validates JSON defaults, not source code. No actual Wasm compilation, guest execution, inference, durable storage or Loop Cloud replication. Sync is an indicator and event simulation. Only the two exact hook commands shown are interpreted.
- Production direction: keep grants, revocation, receipts and recovery in the host. Move tool surfaces to typed Loop UI contributions backed by independently pinned components. The host should verify a built artifact, not trust the labels in this mockup.
