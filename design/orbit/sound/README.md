# Field sampler

Open [Sound](../index.html#sound) directly. Choose an agent and a material, then press a cue key (1–7 while the desk has focus) or **Audition** to replay the selected key. Force changes the strike, not the master gain. Drag the volume dial up or right, or focus it and use the arrow keys. Mute cuts playback; Silent also closes the audio context and keeps the caption and scope usable. Neither unmuting nor leaving Silent starts a cue. These controls also apply to Studio feedback, independently of Room chatter.

## Studio feedback

`Orbit.cuesEnabled` defaults to `false`. Set it to `true` from the host toggle, then call `Orbit.cue(name)` for `select` (short tick), `dock` (descending catch), `complete` (four rising strikes) or `notify` (rising pair). Unknown names do nothing. Each cue replaces the previous host cue; disabling feedback stops it and closes its context. The seven explicit sampler auditions remain available with feedback off.

Both paths use the same agent, Foundry voice, material, force and volume settings. Humans and unscored guests (`guest1`, `guest2`) use Pip’s profile without changing the selection. Call from a user gesture where possible: browsers may suspend Web Audio until interaction. Missing or rejected audio is silent; feedback is never confirmation that a host action succeeded.

## Editable recipe

All sound is original mono PCM rendered at 24 kHz in [index.js](index.js), with no recordings, sample files or microphone access. `cues` scores the seven gestures in milliseconds, semitones and accent. `agents` gives each of the eight agents a root frequency, cadence and answering interval. Foundry voice adjusts register and articulation. The selected agent is shared; humans fall back to Pip for audition. The sampler follows a newly chosen Materials finish on entry; comparing other finishes here does not repaint the camera.

- **Fire enamel:** short inharmonic glazed strike; crackle adjusts the bright grit and the delayed glass rebound.
- **Sailcloth:** eleven band-limited friction bursts followed by a pitched padded snap. Tension changes the zip duration. Separate reverses the weave and releases the snap first.
- **Verdigris:** scuffed approach, low magnetic pull and slightly detuned hollow catch. Oxidation adds rasp and shortens the metal decay.

`relief` measures 48 frequency bands in the actual dry buffer. The scope plots time left to right with bass in front, treble behind. It does not meter system output. Reduced motion omits the playhead and key travel. The same static plot remains available if Web Audio is missing. The chassis reflows below 780 and 620 CSS pixels; at 320 px it scrolls vertically.

## Quick check

Load the panel without touching any controls. Change material, agent and force: no playback. Try all seven keys, interrupt a long cue with Select, and repeat in Mute and Silent. Check that volume survives toggling, agent changes reach Foundry, and navigating away stops audio. Returning keeps the desk settings until Studio reset. Compare the same Dock cue after changing a material parameter in Materials.
