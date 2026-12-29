# Loop Harness task workspace

[Open the desk](console.html) · [Agents](console.html#agents) · [Timeline](console.html#timeline) · [Materials](console.html#materials)

Build once after checkout and again after changing the TypeScript, CSS or shaders. From the repository root with Node 24 and npm, use the existing Lab lockfile.

```sh
npm --prefix design/lab/liquid ci --ignore-scripts
node design/orbit/build.mjs
```

Open `design/orbit/console.html` from disk in Edge. The build creates ignored local bundles in `design/orbit/dist` and `design/lab/finish/dist`. No server, login, model discovery or inference. **Reloading resets the draft.** The sample agents, models, completion notes and time estimates are editable examples.

## Plan a small handoff

1. Choose **Workspace → New plan** to enter a short shared goal and a larger first prompt, or try the selected **Build quick open** task. Use **New task** for unrelated work. Ctrl+K opens a task, agent or panel by name.
2. Put the caret at a boundary and press **Split prompt**, or leave the caret at the start for suggestions from paragraphs, lines or sentences. Review each instruction. Edit, join or add steps before applying. Suggestions use text boundaries and the assigned context budget. They do not infer semantic dependencies.
3. Choose **In order** to pass one verified summary to the next prompt. Choose **Independent** to give each part the same original inputs. A downstream task waits for every required branch. Assign parts to different agents to see concurrent lanes. One agent works on one prompt at a time. Drag a bar’s end or use arrow keys to revise its minutes.
4. **Preview** the exact model input. **Copy prompt** includes the goal, role, instructions, direct inputs, task and a request for evidence. Use it with a model separately. Token counts approximate four characters per token and omit future replies. Long common instructions or results can exceed a small context window even after a split.
5. Inspect the actual work, then **Record result** with a concise summary and evidence. This is a manual verification. Changes to the effective prompt invalidate affected checks and preserve notes. No result is sent automatically.
6. **Merge** recombines a parent’s parts, including nested descendants. It restores the parent assignment and keeps revised instructions and result notes for review. An unchanged split restores the original prose. **Undo edit** reverses plan changes, including merging and agent edits. Dock undo restores layouts independently.

In **Agents**, edit the reporting line, role, local model label, context window, instructions, color or portrait. Reporting lines cannot form a cycle and confer no permissions. The [typed model](workspace/model.ts) owns planning and verification. The [desk adapter](workspace/index.ts) connects it to [Magnetic Dock](../lab/README.md). The task list, editor, timeline and tree share one plan across Workspace, Planning and Team. Narrow windows use one stack. The finish shelf offers the Lab’s VGPU materials, CSS Reef and a static fallback. The prompt toolbar, instrument library and scroll area use Vercel UI SDK components.

The [classic study](index.html) retains the causeway, phone, agent map and Memory Tape. The [original desk](../index.html) remains independent.

## Checks

Use the repository’s existing UI development dependencies and Edge for the browser checks.

```sh
npm --prefix design/lab/liquid run check:workspace
npm --prefix design/lab/liquid run check:dock
node --test design/orbit/workspace/model.test.mjs
node design/tools/check-console.mjs
node design/tools/profile-dock.mjs --orbit
node design/tools/check-orbit.mjs
```

Set `CAPTURE=1` for console screenshots under `design/exports/console/`. See [measurement limits](../lab/dock/PERFORMANCE.md).
