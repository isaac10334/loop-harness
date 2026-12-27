# Orbit Studio · Loop Harness interaction study

Open [index.html](index.html) directly in a modern browser. Refresh to reset. To share a self-contained copy, run `node design/desk/pack.mjs Orbit.html` from the repository root with a new output filename. No dependencies, server, accounts or remote calls.

## Walkthrough / acceptance checks

1. In Art direction, disconnect Loop Cloud. Nine items become six. Open Characters: it still has both people. Reconnect the cloud in Art direction and check Events. Pause sync to see the local state reflected in the footer.
2. Enable `star(asset)` in Hooks. Create an image, choose a scene and add it. The same asset now appears in Environments and Starred. The prompt changes the seed, not the semantics. Create a character with a different silhouette and palette; select it to download a PNG.
3. Open Provider IDE. Change the image title and `scene` (0–5). Build a preview and use the fork. Check both Create and the sidebar. Restore the built-in from Providers. Adding a `network` key should fail without changing the current binding. Disable both tools: the launchers disappear but saved outputs remain until refresh.

## Source and boundaries

- `assets/loop.svg` is a proposed mark; `assets/icons.js` exposes 24-unit paths. `assets/prints.js` is the editable illustration recipe, not a model. Call `paint(canvas, descriptor)` to render a 1200 × 800 fixture. All artwork here is original to the study.
- `plugins/` contains the two independent trusted demo contributions (commands, forms, sample descriptors and editable defaults). Remove either script tag and the corresponding tool is absent. `desk.js` composes the view, inspector and registry. No external or user-supplied modules should be loaded: this is not a sandbox.
- Inspired by Loop's derived views, scoped capabilities and variant proposals: a view selects objects, a fork previews before rebinding, and changing a binding does not imply new grants. Names and recipes are illustrative, not published WIT contracts. The IDE validates JSON defaults, not source code. No actual Wasm compilation, guest execution, inference, durable storage or Loop Cloud replication. Sync is an indicator and event simulation. Only the two exact hook commands shown are interpreted.
- Production direction: keep grants, revocation, receipts and recovery in the host. Move tool surfaces to typed Loop UI contributions backed by independently pinned components. The host should verify a built artifact, not trust the labels in this mockup.
