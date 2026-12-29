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

Run `node design/tools/profile-dock.mjs --orbit` after building the Lab finish bundle. Orbit now uses the same full-window VGPU field as the Lab. Earlier measurements of separate Canvas rims do not describe this implementation.

One offline Edge run at 1280 × 820 found zero pixel drift during reveal, hover, focus, assignment, all eight finishes, playback and idle. With Sand selected, the idle sample recorded no layouts or GPU submissions over 1.6 seconds. The divider sample recorded 52 layouts and 211 submissions over 687 ms. The measured frame interval was 4.3 ms at p95 and 8.3 ms maximum. These are browser callbacks on one host. They do not measure GPU time, physical display cadence or sustained performance. Orbit keeps a consistent 12 px initial inset across finishes so changing the material leaves controls in place.
