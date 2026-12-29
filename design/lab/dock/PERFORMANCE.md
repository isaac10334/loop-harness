# Dock performance and stability

Run `node design/tools/profile-dock.mjs` from the repository root with the existing UI Playwright dependency and Edge installed. Use `--lab` or `--orbit` to isolate one page. Optional environment: `TRACE=1` counts Chromium timeline Paint events; `DPR=2` exercises high-density backing stores; `HEADED=1` shows the browser; `BROWSER_CHANNEL` overrides `msedge`. Tests use temporary offline profiles, not an existing workspace.

## What is measured

- Before navigation the probe registers an animation-frame observer. From the first visible witness it re-queries interior controls and compares x, y, width and height every frame. Missing witnesses, fewer than three samples, browser exceptions or more than 0.25 CSS px of drift fail the run. Only common controls are compared across intentional content switches. This checks boxes, not glyph outlines, painted pixels, intentional cursor/slider motion or every layout. `node design/lab/dock/check-stability.cjs` also delays GPU startup, injects a transient displacement as a negative control and checks narrow headers.
- Separate timing phases omit the continuous box reads. `p95`, `max` and `over16` describe rAF timestamp intervals (ms, count above 16.75 ms), not presented frames. `input95` is keyboard/pointer event timestamp to next rAF callback, not input-to-photon latency. Zero means no samples or below rounding precision. Task/script times, layout and style counts and post-GC memory come from CDP; task time includes probe overhead. `removed` counts removed child nodes, including text. `submits` counts WebGPU queue calls, **not** GPU time or canvas raster work. Child frames are listed separately. Trace events are browser-wide within each time window, not per-element or per-frame paint counts.

## Lab findings

Edge 159 headless, 1280 × 820, DPR 1, WebGPU, normal motion. Initial spot check at `b75c276` (1.6 s each): idle / hover sweep / playback had 384 / 378 / 384 frame intervals, all 4.3 ms p95, with 0 / 79 / 0 Dock submits. The fuller pre-fix exercise used the working tree during concurrent finish changes. The post-fix sample enabled timeline tracing. These are individual observations under variable machine load, not controlled speedups or CI timing gates.

| Exercise | Before | After |
| --- | ---: | ---: |
| Preset title box width change | 41.97 px | 0 px |
| Cutoff readout x displacement (preset to End) | 7.08 px | 0 px |
| Playback, 1.6 s: removed nodes / style recalculations | 78 / 35 | 0 / 13 |
| Tab drag, 60 moves: GPU submits / script ms | 385 / 394 | 94 / 130 |
| Tab drag: p95 frame / input ms | 41.8 / 42.4 | 41.7 / 40.4 |
| Split resize, 60 moves: layouts / removed nodes | 142 / 84 | 100 / 0 |
| Split resize: p95 frame / input ms | 45.8 / 49.7 | 37.5 / 34.3 |
| Search typing: p95 input ms | 26.2 | 15.7 |

The patch title and centered dial outputs were sized to their current text. Reserving the available width stops those boxes moving. Playback rebuilt the clock and rewrote unchanged labels; now it retains separator spans and updates only changed fields. Plotting reuses same-size canvas buffers and reads the phase slider outside the sample loop. During pickup the field and spring independently scheduled a draw; the field now yields while the spring owns the next pose and continues animating at rest. Steady idle had zero layouts, paints and submissions. **Drag and resize can still miss frame budgets**: the traced resize had 2,689 Paint events and a worst 296 ms gap; full live panel layout and repaint remain expensive. The trace does not attribute that gap to any one shader or CPU task.

A follow-up without tracing passed all frame checks, including the `01.02.01` beat boundary and rewind. It recorded 67 drag submissions and 29.3 / 37.6 ms p95 frame gaps during drag / resize. Playback removed no nodes.

In a nested desk the pixels/swarm studies submitted 30/301 times over ~1.2 s, then 0/0 with zero child rAF callbacks after parking the tab. Closing the nested desk three times left one document, 350 listeners and 1,941 → 1,940 nodes after GC (5.29 → 5.32 MiB JS heap). At DPR 2 the 1280 × 820 field used 1920 × 1230 pixels (1.5× cap); the 606 × 295 terrain used 1212 × 590.

## Orbit console measurements

Use `--orbit` only with the console present. The default run also covers that page if available.

The new `console.html#scene` before avatar caching showed 0 px drift through reveal, hover/focus, assignment, six materials, playback across a step and idle. Witnesses include the deck, icons, call sheet headings, assignment field and replay input. Idle and the second desk each had zero layouts, Paint events or WebGPU submissions. Over 4.46 s of playback: 4.3 ms p95 frame interval, 4 layouts, 8 Paint events and 65 removed nodes. Call sheet updates rebuilt task avatars even with unchanged owners. Three returns from another desk held at 2,648 nodes and 127 listeners after the first return (4.86 → 4.92 MiB JS heap); before switching, 1,912 nodes and 111 listeners. A short plateau does not rule out leaks. At DPR 2 the two rim canvases used 1372 × 1093 and 774 × 1372 backing pixels.

Final console run (`TRACE=1`, same Edge and size): 0 px observed drift in the same geometry probes. With portrait caching and fewer scene rebuilds, playback dropped to 20 removed nodes in 4.46 s (4 layouts, 8 paints). Both parked desks again had zero layouts and paints. Three returns held at 2,668 nodes and 131 listeners, 4.88 → 4.94 MiB. Tab preview drag and Room typing had p95 frame gaps of 4.3 ms, with 9 and 27 layouts respectively. The probe includes its own animation callbacks, not just application work.

Sixty divider moves rebuilt rim buffers repeatedly. Stretching only the previous decorative layer until 70 ms after the last size change reduced 181 layouts to 65 and script time from 89 to 22.54 ms. Paint events did not improve (304 → 307). P95 frame gap fell from 8.3 to 4.3 ms but two gaps still exceeded 16.75 ms and the maximum was **141.6 ms** (previously 195.8). Hover peaked at 29.2 ms. Runs are sequential samples under variable host load, not isolated benchmarks. Next: trace raster and compositing on hardware, especially the full-size scene during continuous resize. Do not infer sustained frame rate from p95.

Separate simulated `document.hidden` + `visibilitychange` checks paused both transports. Headless CDP freeze did not deliver an actual visibility transition here, so real background-tab throttling is unverified. These runs do not measure driver memory, long-term heap trends, physical display cadence or other browsers.
