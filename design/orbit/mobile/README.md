# Lakeshore companion

Open [Companion](../index.html#mobile) directly. The phone belongs to Isaac. At 640 px of panel width or more, **Tablet** keeps the inbox next to the active thread, activity or comparison. Narrow panels use one screen at a time; the bezel disappears below 456 px.

- Start the day on the landscape. Open **Activity** to inspect task status, estimates and incidents. Tap a task to message its owner. **Interrupt** pauses the day and holds automatic replies in both Companion and Room. Playing the day again leaves replies held; **Resume team** releases replies without changing playback. The bell mutes routine chatter, not direct messages or decision notices.
- **Voice** opens a simulated team note. The microphone in a conversation targets just that thread. Use or cancel the sample transcript, edit it, then send with Enter; Shift+Enter inserts a line. No recording, audio playback, network or persistence. Direct agent replies are scripts, charged against Room’s shared reply budget. Human contacts don’t auto-reply.
- Unread counts follow incoming messages. A dot flags an incident or comparison, and a notice in chat opens it directly. At step 10 the phone opens Compare unless you’re typing or using the simulated microphone. Drafts and the caret stay put across ordinary workday updates. Custom agents share the same access checks and reply budget.
- **Compare** → **Jump to review** advances the rehearsal to Isaac’s decision. Each filled tick counts one tower arrival in 12 simulated runs. On short screens, **See results & choose** brings the choices into view. Drag the divider or use the range’s arrow, Home and End keys. The view buttons also work without dragging. Pick Amber, Glacier or Neither, then explicitly record the preference. The original stays active. Replay clears drafts, messages and the choice.

## Editable recipe

[Script](index.js) draws a mirrored field chart with repeated cubic contours and a dashed traverse. Local SVG strokes supplement the studio icons. The [stylesheet](style.css) builds the milled shell and switches layout by panel and screen dimensions. All scene layers use the shared 3:2 Lakeshore stills at the same viewpoint; only the Amber layer clips during the wipe. The short synthetic voice waveform stays static with reduced motion.

For regression checks, exercise the flow above at 320 × 500, 390 × 844, 640 × 500 and 768 × 1024, plus both preview sizes at 1240 × 735. Verify a draft survives a step change and a visit to Room, denied recipients can’t receive messages, a held agent doesn’t spend a reply, and every choice reaches learning without promotion.
