// Adapter for Vercel's Liquid Layout (MIT, see vgpu/LICENSE). The DOM owns
// layout and input; one post-layout sample supplies all seven passes.
import { clock, frame, init, surface } from 'vgpu';
import { createPipeline, MAX_PRIMS } from './vgpu/liquid-pipeline';

window.makeGlass = async (canvas, onFailure) => {
  const gpu = await init();
  const fail = error => {
    if (gpu.disposed) return;
    gpu.dispose();
    onFailure(error);
  };
  try {
    gpu.onError(fail);
    gpu.lost.then(fail);
    const output = surface(gpu, canvas, { dpr: [1, 1.5] });
    const pipeline = createPipeline(gpu, output.size, output.dpr);
    output.onResize(({ width, height, dpr }) => pipeline.resize([width, height], dpr));
    await pipeline.prewarm(output);
    if (gpu.disposed) return;

    const data = new Float32Array(MAX_PRIMS * 16);
    let flow = 0;
    return {
      dispose: () => gpu.dispose(),
      draw(cards, pointer, settings, dt, reduced) {
        try {
          const bounds = canvas.getBoundingClientRect();
          const t = settings.intensity / 100;
          clock(gpu).advance(dt);
          if (!reduced) flow += dt * 4;
          let index = 0;
          for (const card of cards) {
            const rect = card.getBoundingClientRect();
            const held = card.classList.contains('held');
            const active = held || card.getAttribute('aria-pressed') === 'true';
            const energy = t * (active ? 1.8 : 0.65);
            const wobble = reduced || !held ? 0 : 7 * t;
            // Four vec4f per DOM button; see field.wgsl for the packing.
            data.set([
              rect.left + rect.width / 2 - bounds.left, rect.top + rect.height / 2 - bounds.top,
              rect.width / 2, rect.height / 2,
              24, settings.merge * (held ? 1.7 : 1), 0, Number(card.dataset.hue),
              1, 0, 0, 1,
              0, energy, 1, index * 16 + wobble,
            ], index++ * 16);
          }
          const light = pointer && !reduced
            ? [pointer.x - bounds.left, pointer.y - bounds.top, 380]
            : [bounds.width * 0.24, 0, 380];
          pipeline.setLook({
            refraction: settings.refraction, dispersion: settings.dispersion / 100,
            bloom: settings.bloom / 100, lens: 12 + 11 * t,
          });
          pipeline.update({
            liquid: { count: index, data, flow, minCorner: 24, panelHue: 0, panelEnergy: 0, panelLift: 0 },
            light, dim: 0,
          });
          frame(gpu, current => pipeline.encode(current, output));
        } catch (error) {
          fail(error);
        }
      },
    };
  } catch (error) {
    gpu.dispose();
    throw error;
  }
};
