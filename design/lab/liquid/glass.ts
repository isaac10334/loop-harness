// Adapter for Vercel's Liquid Layout (MIT, see vgpu/LICENSE).
import { createLiquidRenderer } from '../finish/liquid';
import { MAX_PRIMS, type LiquidPipeline } from './vgpu/liquid-pipeline';

interface CueScene {
  cards: HTMLElement[];
  pointer?: { x: number; y: number } | null;
  settings: {
    intensity: number;
    merge: number;
    refraction: number;
    dispersion: number;
    bloom: number;
  };
  dt: number;
  reduced: boolean;
}

function cueScene(canvas: HTMLCanvasElement, pipeline: LiquidPipeline) {
  const data = new Float32Array(MAX_PRIMS * 16);
  let flow = 0;
  return ({ cards, pointer, settings, dt, reduced }: CueScene) => {
    const bounds = canvas.getBoundingClientRect();
    const t = settings.intensity / 100;
    if (!reduced) flow += dt * 4;
    let index = 0;
    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      const held = card.classList.contains('held');
      const active = held || card.getAttribute('aria-pressed') === 'true';
      const energy = t * (active ? 1.8 : 0.65);
      const wobble = reduced || !held ? 0 : 7 * t;
      // Four vec4f per DOM button; see field.wgsl for the packing.
      data.set(
        [
          rect.left + rect.width / 2 - bounds.left,
          rect.top + rect.height / 2 - bounds.top,
          rect.width / 2,
          rect.height / 2,
          24,
          settings.merge * (held ? 1.7 : 1),
          0,
          Number(card.dataset.hue),
          1,
          0,
          0,
          1,
          0,
          energy,
          1,
          index * 16 + wobble,
        ],
        index++ * 16,
      );
    }
    const light: [number, number, number] =
      pointer && !reduced
        ? [pointer.x - bounds.left, pointer.y - bounds.top, 380]
        : [bounds.width * 0.24, 0, 380];
    pipeline.setLook({
      refraction: settings.refraction,
      dispersion: settings.dispersion / 100,
      bloom: settings.bloom / 100,
      lens: 12 + 11 * t,
    });
    pipeline.update({
      liquid: {
        count: index,
        data,
        flow,
        minCorner: 24,
        panelHue: 0,
        panelEnergy: 0,
        panelLift: 0,
      },
      light,
      dim: 0,
    });
  };
}

async function makeGlass(canvas: HTMLCanvasElement, onError: (error: unknown) => void) {
  const renderer = await createLiquidRenderer(canvas, { onError }, (pipeline) =>
    cueScene(canvas, pipeline),
  );
  return {
    dispose: renderer.dispose,
    draw(
      cards: HTMLElement[],
      pointer: CueScene['pointer'],
      settings: CueScene['settings'],
      dt: number,
      reduced: boolean,
    ) {
      renderer.draw({ cards, pointer, settings, dt, reduced });
    },
  };
}

Object.assign(window, { makeGlass });
