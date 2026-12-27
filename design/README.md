# Loop Harness design studio

**[Open the current prototype](index.html)** directly in a modern browser. No build, server, account or installation. Refresh to reset. Orbit Studio is a fictional workspace, not a second app.

| Location | What belongs here |
| --- | --- |
| [index.html](index.html) | Canonical desk and ordered list of scripts and styles |
| [Landing](landing/index.html) | Interactive path comparison and simulated preference |
| [Playground](playground/index.html) | Inspect the same control against three repeatable fixtures |
| [components](components/) | Reusable browser controls and offline SDK behavior |
| [assets](assets/) | Reusable mark, icon paths and procedural illustrations |
| [src](src/) | Workspace shell, panels, variants and interaction logic |
| [styles](styles/) | Base, workbench, studio and planning styles, in cascade order |
| [plugins](plugins/) | Creative tools, hosted game and session widget fixtures |
| [tools](tools/) | Packaging and offline checks |
| `exports/` | Local-only portable build, previous builds and captures; never edit or commit |

Open any entry directly. From the repository root, `node design/tools/pack.mjs` refreshes `Loop Harness.html`, `Landing.html` and `Playground.html` in `design/exports/`. Each renders alone; keep the three together for navigation. Append a new filename for a desk-only copy; existing custom paths are refused.

Run `node design/tools/check.mjs` with Edge and the existing `ui` development dependencies installed. It refreshes all three exports, exercises each source and portable page offline, and compares desktop and narrow screenshots with reduced motion. Set `CAPTURE=1` to keep images under `exports/` or `BROWSER_CHANNEL=chrome` to use Chrome.

## Comparing paths

- In Wizard Tower, move the player and choose **Compare**. On phones close the side panel first. Drag across the image or use arrows, Home and End. Switch between Amber and Glacier. Escape returns to the desk; the snapshot cannot vote, change the game or advance a plan. The landing page simulates a preference locally.
- To iterate independently, open the playground and switch fixtures. `assets/lakeshore.js` paints a static 900 × 600 frame. Load it before `components/path-lens.js`, with `styles/tokens.css` and `components/path-lens.css`. Place `<path-lens></path-lens>` and call `lens.show({ seed: 72, water: 6, look: 2 })` after connection. Listen for `input`; read `dataset.provider` and the native range value (percent original). No animation or frame loop is needed.
- In the asset drawer, arrow keys move between cards by screen position without activating them. `components/spatial.js` is the Apache-2.0 licensed, tree-shaken [UI SDK Core](https://ui-sdk.dev/docs/core/llms.txt) helper, not AI SDK. To refresh in a disposable directory, install `@ui-sdk/core@0.1.0-beta.26` and `esbuild@0.28.2`, bundle `import {nearestInDirection} from "@ui-sdk/core"; window.nearestInDirection = nearestInDirection;` as a browser IIFE, and prepend the package license and version in a comment. The checked-in script keeps file URLs usable without installing dependencies. No agent bridge, production framework or service changes.

Use Git history for prior iterations. Keep screenshots and old standalone demos out of the source tree under `exports/history/`. Do not package personal guides, run histories or live workspace data.

## Direction and review

- Edit the goal or click the speech pin on the causeway. Use its crosshair to move it, write a short observation and draft a plan. This local scenario uses fixed planning templates; drafting again resets the four proposed tasks.
- Expand a proposal to edit its instruction, inspect estimated reads, changes and creations, and set a local earliest start. Use arrows to reorder parallel proposals. Simulate verification of all three to release the comparison. No real prompts are sent or scheduled.
- Switch between Original, Amber and Glacier in the same scene. Record a preference or neither. The simulation restores the original, leaves the goal open and keeps the reason for the next draft. Changing water or seed invalidates a comparison. See [vision](../VISION.md) and [interaction spec](../specs/harness.md).

## Studio walkthrough

- Select Wizard Tower → Play. Move with WASD or the arrow keys and press E at the seal. The pop-out mirrors the same scene. Change water, pines or the seed. This is a tiny original browser study of the lakeshore interaction, not the native engine or a production World IR editor.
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
