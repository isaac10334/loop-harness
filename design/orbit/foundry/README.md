# Foundry

Open [the workshop](../index.html#foundry) in Edge. Pick a teammate with the arrows or the count between them. The pencil opens the alias field. Edits are live in this rehearsal; **Remix** leaves the alias, specialty, reporting line and provider alone. Its arrow restores the previous mix. Rehearsal dialogue stays out of the team room.

**New agent** copies the current look, temperament, specialty, provider and reporting line into one of two guest spots. Give the guest an alias under **Team**. Guests can read shared evidence and run assigned sandbox trials, but never inherit a specialist’s grants or history. **Reset** clears the guest spots and edits.

Use **Compare** to pin the current profile on the left. Pick another agent or apply a preset under **Nature**. Ask a follow-up to see both answers to the same question. The undo arrow reverses the last preset or remix. Turn off **Compare** to release the pin. Hide **Inspector** and **Dialogue** independently for a full-stage portrait.

## Editable recipe

- `lake()` in [index.js](index.js) draws the 720 × 500 woodcut. The sky, beacon, fir silhouettes and ripples are original SVG paths. Seed 72 fixes the stars, trees and water glints. The portrait uses the shared Bodies renderer. The ring tracks initiative; the reflection and sky follow the agent color. The eight enamel faces are the paths in `personalities`.
- `line()` combines the current prompt, specialty, temperament, initiative, style and response to uncertainty. Follow either question or return to the opening line. **Play voice tones** uses a short, local oscillator score, not synthesized speech or a provider. Each voice specifies a base pitch, note duration, waveform and semitone pattern. A profile change, stop or unmount closes the audio context.
- At 760 px panel width and below, the portrait strip follows the editor. Tap it to return to the full conversation. Reduced motion keeps pose changes and removes animation.

## Quick check

Run `node design/orbit/foundry/check.mjs` from the repository root with the existing UI dependencies. Set `CAPTURE=1` for desktop and 320 px captures under `design/exports/orbit/`.

Ask Pip what happens if the idea fails. Select **Skeptical**, then **Ask first**. Use Home and End on Initiative and change the manager under **Team**. The same reply should change its stance and name the new manager. Try a new body and color, audition a voice, switch panels mid-tone, then return. The edited profile should remain and the audio should have stopped. Reset restores the starting cast.
