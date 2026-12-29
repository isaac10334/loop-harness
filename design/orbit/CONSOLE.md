# Loop Harness task workspace

[Open the desk](console.html) · [Agents](console.html#agents) · [Timeline](console.html#timeline) · [Materials](console.html#materials)

Follow [Run Studio](../README.md#run-studio) for the shared install, development server and offline build. **Studio** opens the causeway beside a prompt at Fluid intensity. The material shelf changes both panels. Inside Orbit, use the grouped sidebar for **Tasks** and the bottom **Assets** drawer to compare scenes. The causeway shares its stack with Forecast, Pocket Reef and Foil. On phones the editor and studies share one stack. Use **Instruments** to place any study or **Ctrl+K** to search. For a direct link use [#studio](console.html#studio) or a [study ID](../lab/studies.ts) such as [#study/foil](console.html#study/foil).

Moving or switching tabs keeps live study state in current Edge. Closing a study or changing to a layout without it releases the frame. Reopening a discarded study starts a new fixture. The plan stays in memory across desks. **Reloading resets the draft.** Orbit’s fictional team and the editable planning examples have independent data. No login, model discovery or inference.

## Plan a small handoff

1. Choose **Workspace → New plan** to enter a short shared goal and a larger first prompt, or try the selected **Build quick open** task. Use **New task** for unrelated work. Ctrl+K opens a task, agent or panel by name.
2. Put the caret at a boundary and press **Split prompt**, or leave the caret at the start for suggestions from paragraphs, lines or sentences. Review each instruction. Edit, join or add steps before applying. Suggestions use text boundaries and the assigned context budget. They do not infer semantic dependencies.
3. Choose **In order** to pass one verified summary to the next prompt. Choose **Independent** to give each part the same original inputs. A downstream task waits for every required branch. Assign parts to different agents to see concurrent lanes. One agent works on one prompt at a time. Drag a bar’s end or use arrow keys to revise its minutes.
4. **Preview** the exact model input. **Copy prompt** includes the goal, role, instructions, direct inputs, task and a request for evidence. Use it with a model separately. Token counts approximate four characters per token and omit future replies. Long common instructions or results can exceed a small context window even after a split.
5. Inspect the actual work, then **Record result** with a concise summary and evidence. This is a manual verification. Changes to the effective prompt invalidate affected checks and preserve notes. No result is sent automatically.
6. **Merge** recombines a parent’s parts, including nested descendants. It restores the parent assignment and keeps revised instructions and result notes for review. An unchanged split restores the original prose. **Undo edit** reverses plan changes, including merging and agent edits. Dock undo restores layouts independently.

## Talk to an agent or group

Choose a portrait above **Prompt** to open a direct chat. Use the same strip to switch people or groups, or choose **Chats** for the full list. **Prompt** returns to your work. The **Assigned to** menu controls task ownership independently.

- **New agent** opens the personality editor. Choose a portrait, color and personality, then add the agent’s own instructions. Select the chat header to view assignments or edit a profile. Personality guidance appears in the prompt preview and changes the scripted replies.
- **New group** takes a name and at least two agents. Each member replies in the shared conversation. Enter sends, Shift+Enter adds a line and Escape goes back.
- Each conversation keeps its own messages and draft while you switch layouts. Replies use local examples. Undoing an agent’s creation removes chats involving that agent. Reloading clears all conversations.

In **Agents**, edit the reporting line, role, local model label, context window, instructions, color or portrait. Reporting lines cannot form a cycle and confer no permissions. The [typed model](workspace/model.ts) owns planning and verification. The [desk adapter](workspace/index.ts) connects it to [Magnetic Dock](../lab/README.md). The task list, editor, timeline and roster share one plan across Studio, Workspace, Planning and Team. Narrow windows use one stack. The finish shelf offers the Lab’s VGPU materials, CSS Reef and a static fallback. The prompt toolbar, instrument library and scroll area use Vercel UI SDK components.

The [classic study](index.html) retains the causeway, phone, agent map and Memory Tape. The [original desk](../index.html) remains independent.

## Checks

Use the design dependencies and Edge for the browser checks.

```sh
npm --prefix design test
node design/tools/profile-dock.mjs --orbit
node design/tools/check-orbit.mjs
```

Set `CAPTURE=1` for console screenshots under `design/exports/console/`. See [measurement limits](../lab/dock/PERFORMANCE.md).
