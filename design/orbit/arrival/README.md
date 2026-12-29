# Forecast · the commute

Load `arrival/style.css` and the classic `arrival/index.js` after the Orbit host, icons and mobile panel. Give the mount a full viewport. The host owns navigation and forwards its usual panel updates:

```js
const dispose = window.OrbitArrival(root, () => {
  dispose();
  openDesktop(); // keep the same Orbit.state
});
// On each host emission while the introduction is mounted:
dispose.update(reason);
```

Open desktop is immediately available; the phone is optional. At 820 CSS pixels and below, Use phone and Back to train switch views without remounting the companion. Its messages and decisions use the same simulation as the desktop. Call `dispose()` on any other exit too. Disposal is idempotent.

## Artwork and checks

The original seeded skyline, train and weather are drawn by [Nightline](../../lab/forecast/nightline.js) in an isolated document so its resize observer, animation and visibility listener go away together. The stage places the rail at 51.7% of the panorama height. The static landscape stays visible when precipitation pauses; reduced motion starts paused. No network, audio, duplicate fixture or exported bitmap is needed.

In an offline browser, check the 1240 × 735 side-by-side view and 320 × 500 touch view. Switch weather, pause and resume, enter Compare, return to the train, and activate Open desktop by keyboard. Verify the shared state survives, the frame is gone and subsequent updates do not reach the destroyed phone. Keep test captures in ignored `design/exports/arrival/`.
