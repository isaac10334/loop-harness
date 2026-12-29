# Proof camera

Open [Materials](../index.html#materials) directly. Drag the selected agent along the rail or activate Original, Amber or Glacier. Split view puts the original on the left. The count is a simulated preview until evidence arrives at step 9. The agent picker updates the shared selection; inspecting a route never changes the recorded preference or assigns work.

## Editable recipes

The original WebGL 2 shaders and parameters live in [index.js](index.js). `recipes` sets the three default values; `shade()` contains the surface recipes in the same order. Coordinates are CSS pixels so detail retains its scale as the camera adapts. No downloaded textures or compiled shader bundle. The image in the viewfinder is Orbit’s shared Lakeshore illustration, and the puck uses the shared agent renderer.

| Finish | How it is made | Try |
| --- | --- | --- |
| Fire enamel · `enamel` | Warped cells roughly 26 px across. The difference between nearest and second-nearest distances darkens the cracks. Gold specks sit below a continuous glossy coat. | Raise Crackle from 0 to 100 and turn the light across a fissure. The reflected strip stays intact. |
| Sailcloth · `sail` | Two-over-two weave on a bias, 3.1 px threads, 28 px reinforcing cords, a sewn hem. Alternating normals respond to the warp and weft. | Lower Tension and pull the agent sideways to gather the weave. Raise it to draw the threads taut. |
| Verdigris · `copper` | Inward normals on small hammer strikes, with three scales of oxidation noise and polished ridges. Bare copper has a stronger, warmer highlight. | Move Oxidation through the midpoint, then rotate the dial to separate the dents from the matte oxide. |

The chassis, dial, key, rail and agent ring share one pass. DOM measurements place signed distance fields behind native controls; a directional lamp and a pointer light illuminate the relief. The screen is not sampled. The intended chassis width is roughly 300–720 px. Backing resolution is capped at 2× and 1.1 MP. Rendering is invalidation-driven, not a playback loop. Unmount releases observers, pending frames, listeners and the GL context.

## Check the interaction

- Tab to the light dial and use arrows or Home/End. Change the recipe independently for each finish. Reopen Materials to check retention; reset the studio to discard edits.
- Cancel a touch drag before release; the original stop must remain selected. With reduced motion, pointer lighting, lift, and drag-induced extra gathering are off. The rail still directly follows the hand and arrow keys still adjust the lamp.
- Switch **WebGL 2** to **CSS finish** to compare the simplified [CSS recipes](style.css). No WebGL, a shader link failure or a lost context also selects the CSS path. The textures simplify but the controls, proof, selection, split view and keyboard paths remain usable.
