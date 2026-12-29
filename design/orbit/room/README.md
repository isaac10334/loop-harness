# Room · pinned review

Open [Room](../index.html#room) in Edge. At **Two approaches**, choose a pin on the causeway. Each pin keeps its own draft and notes. Select Amber or Glacier to change the study without moving the camera. **Ask for replay** sends a question between two agents; open the returned still to see the frame without annotations. **Tower** shows the handoff and its outstanding checks.

- Select a teammate to address them. **Voice** inserts an editable sample transcript, not a recording. Undo restores the previous draft unless you edited the transcript. Enter sends; Shift+Enter adds a line.
- **Delegate** requests a bounded review. **Escalate** follows the current reporting line or requests human review. Escape closes either preview. No task owner, grant or active scene changes.
- Watch **Companion** beside Room. **Interrupt** pauses playback and holds new agent replies across both views. **Release** allows replies again without starting playback. **Mute** hides routine conversation, not evidence or direct answers.
- While held, **Redirect** replaces Delegate. Choose a reviewer and a return format. Sending records the new instruction without releasing the team, consuming a reply or queuing an automatic answer. Open **Why this route?** on the receipt to inspect the reason. The stamp gives the workday step and the message’s order in the shared rehearsal log, not wall-clock time.
- The eight-reply limit covers new simulated agent messages in Room, Companion and Team. Explicit pin reviews are shared; direct messages from outside Room are not published on pins. A replay exchange needs two; a direct answer needs one. Humans can still leave notes when the limit is spent. A recipient must have `Read shared evidence`. Replay resets the conversation; changing the workday step does not.

## Recipe and checks

[The room script](index.js) draws original SVG leader lines over the shared 900 × 600 Lakeshore still from `Orbit.scene`. Keep `locations` and the matching `.rm-turn`, `.rm-clearance` and `.rm-handoff` label positions in [the stylesheet](style.css) together when changing the crop. Labels use the Bodies portraits; the original inline line symbols are drawn for 17 px controls. Reduced motion omits local color transitions. No microphone, network, provider or storage access.

Run `node design/tools/check-orbit.mjs` from the repository root for the integrated walkthrough. For a focused review, reassign the three studies to a single agent in Plan and repeat the replay exchange. The agent should appear once and never message itself. Check the narrow layout at 320 × 500, keyboard focus after canceling an escalation, and the synthetic counts at **Compare evidence**. Only Isaac can record a preference at **Isaac’s call**.
