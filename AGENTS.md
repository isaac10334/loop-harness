# Loop Harness

## Repository map

Start with [README.md](README.md) for what runs, [VISION.md](VISION.md) for the product direction and [specs/harness.md](specs/harness.md) for proposed behavior and acceptance scenarios. Keep those distinctions explicit. Update this map when adding a surface or changing an entry point.

| Path | Responsibility |
| --- | --- |
| `src/`, `Cargo.toml`, `Cargo.lock` | Rust service, local chat state, backend adapters and tests. The host owns effects and recovery. |
| `ui/` | Runnable TypeScript client and browser tests. `ui/surface.ts` adapts Loop Kit frames and events; `ui/index.html` is the service client, `ui/brief.ts` edits the per-room brief. `npm --prefix ui run package` embeds the built UI in the release binary. |
| `specs/` | Public product contracts, decisions and acceptance criteria. Link to Kit definitions; do not duplicate the SDK or import private briefs verbatim. |
| `design/` | [Offline prototype](design/index.html) and [guide](design/README.md). Open directly in a browser; fixtures reset on reload. Not connected to the service. |
| `design/src/`, `design/styles/` | Desk shell, panel interactions, variants, planning and ordered CSS. `design/index.html` declares load order. |
| `design/landing/`, `design/playground/` | Interactive introduction and isolated component bench; open either `index.html` directly. |
| `design/lab/` | [Instrument lab](design/lab/index.html): Magnetic Dock hosts live studies and nested docks. Fragment links open the comparison bench and local review notes. The shared TypeScript catalog in `studies.ts` feeds both hosts and the bench. `check-lab.mjs` checks all studies, `check-finishes.mjs` the GPU paths. See the [lab guide](design/lab/README.md). |
| `design/orbit/` | [Loop Harness task workspace](design/orbit/console.html) uses strict TypeScript in `workspace/`, Magnetic Dock, VGPU and Vercel UI SDK. Use the Studio preset to arrange studies beside a prompt. See the [workspace guide](design/orbit/CONSOLE.md) and `node design/tools/check-console.mjs`. [Classic Orbit](design/orbit/index.html) remains a separate [offline study](design/orbit/README.md) checked by `node design/tools/check-orbit.mjs`. |
| `design/references/` | Curated, searchable public links and interaction tests in `field-notes.js`. Keep third-party captures and personal examples out of Git. |
| `design/components/` | Path lens, route playback and offline UI SDK behavior. The desk connects snapshots to Plan in `design/src/replay.js`. See the design guide for provenance. |
| `design/plugins/` | Trusted demo tools and widgets, not a sandbox or proof of Wasm execution. |
| `design/assets/` | Shared artwork, icon paths, mark and editable print recipes. |
| `design/package.json`, `design/tools/` | `npm --prefix design ci --ignore-scripts` installs the prototype dependencies. `npm --prefix design run dev` builds and serves Studio with reload. `npm --prefix design test` checks the build, types, lint and primary UI. `pack.mjs` builds all three standalone pages; `check.mjs` compares packaged and editable views offline. |
| `design/exports/`, `local/`, `target/` | Ignored local exports/history, service data and build artifacts respectively. Never use them as source. |

## Design sessions

- Keep one canonical workbench. Add distinct experiences (for example `design/landing/index.html`) as siblings, not numbered copies of the desk. Link each from the design guide; document its own launch and checks. The packer and offline checks cover the desk, landing page and playground.
- Reuse assets across pages. Prefer CSS for grids, dots, gradients and simple state transitions; SVG for scalable marks and diagrams; timeline assets only for motion that explains a change. Keep editable sources or recipes with runtime assets, provenance, intended sizes, static fallbacks and reduced-motion behavior. Do not assume that a new external reference is included by the packer.
- For parallel design work, assign non-overlapping paths. One integrator owns entry points, shared tokens and packaging. Keep framework trials isolated from the service client and the no-build desk. No new production dependency or runtime decision is implied by a prototype.
- For desk changes, run `node design/tools/check.mjs` after installing the design dependencies as documented. Exercise the changed interaction, keyboard navigation, narrow widths and reduced motion separately. Use public-safe sample data and distinguish simulated behavior from live tests.

## Planning

[TASKS.tsv](TASKS.tsv) is the sole authoritative LH plan. Read and edit relevant rows directly; no Taskboard tools, plugin or server are needed. Prefer GridCraft interactively; ordinary TSV tools and scripts work independently. Filter rather than split the sheet. Git history tracks changes. Recheck the file before saving, reconcile concurrent edits, preserve unrelated rows and columns, and verify the parsed diff.

- Allocate `LH-` plus the maximum numeric suffix + 1. Never renumber or reuse IDs. Keep numeric order, UTF-8 tabs and one physical line per task. Use ⏎ for embedded breaks, no literal tabs in cells, double quotes per CSV rules and prefix formula-like text (`=`, `+`, `-`, `@`) with an apostrophe.
- Maintain scope, non-goals, Acceptance, Priority, Labels and BlockedBy IDs. Record parent/related links and unresolved decisions in Notes. File cross-project gaps in the owning project's spreadsheet when authorized; link only public-safe context here.
- Check dependencies and ownership first. Update Owner and Status together (backlog, todo, in_progress, blocked, in_review, done, canceled); clear inactive owners. Keep dates current, including Updated (UTC). Document blockers and next actions in Notes. Before review, record verification evidence and limits in Notes, set Verified and maintain PR, Branch, Base, Commit and StackedOn. Require acceptance checks and human approval before done.

## Engineering

Keep the repository public-safe. Do not commit provider payloads, private paths, credentials, databases or personal run history. Use disposable workspace fixtures. Never run an agent against the checkout serving that same agent.

Use Loop Kit public APIs, not sibling source imports. Prefer Rust for the service and Loop UI for the work surface. A trusted adapter is not a guest permission. Keep provider-specific types out of the shared protocol. Test denial, cancellation, restart and disposal alongside successful effects.

Inspect status, worktrees, open issues and PRs. Preserve other work. Branch from a refreshed base; use focused draft PRs. Run `cargo fmt --check`, `cargo test --locked` and `cargo clippy --locked --all-targets -- -D warnings`. Do not promote a build, publish, merge, or use paid providers without explicit permission.
