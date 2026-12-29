# Tide gauge · Orbit Sand

Load `index.js` as a classic script. Pass `OrbitSand(host)` an empty, inset, non-interactive layer beneath the header and content. Call `set(0…1)` for response and contrast, `kick(dx,dy)` for successive panel deltas in CSS pixels, and `destroy()` before removal. Brush the header or tap a bank to throw grains. Motion preference changes and resizing rebuild the resting bed. Zero intensity or reduced motion keeps it still.

The original procedural recipe is all in `index.js`: edit `minerals` and `fill()` for the quartz/amber bands, slope and wall profile. `step()` integrates gravity and friction at 60 Hz, randomizes traversal to avoid drift and tests one lattice crossing at a time. A grain can roll downhill only over an open shoulder (approximately 45° repose). The slope and friction are stylized, not calibrated physical units.

Canvas 2D and a byte occupancy grid avoid a GPU requirement and texture ping-pong. Only the thin rim contains particles; drawing is a single bounded ImageData upload per active frame. No loop runs at rest. The shell still provides contrast if 2D canvas is unavailable. To check conservation, compare occupied alpha pixels before and after a throw at fixed dimensions; the pattern should change but the count should not. Verify a settled frame stays unchanged and a destroyed layer leaves no canvas.
