import { clock, frame } from 'vgpu';
import { createPipeline, type LiquidPipeline } from '../liquid/vgpu/liquid-pipeline';
import { createRenderer, type RendererHooks } from './renderer';

export function createLiquidRenderer<Scene extends { dt: number }, Result>(
  canvas: HTMLCanvasElement,
  hooks: RendererHooks,
  scene: (pipeline: LiquidPipeline) => (state: Scene) => Result,
) {
  return createRenderer(canvas, hooks, async (gpu, output) => {
    const pipeline = createPipeline(gpu, output.size, output.dpr);
    const update = scene(pipeline);
    output.onResize(({ width, height, dpr }) => pipeline.resize([width, height], dpr));
    await pipeline.prewarm(output);
    return (state: Scene) => {
      clock(gpu).advance(state.dt);
      const result = update(state);
      frame(gpu, (current) => pipeline.encode(current, output));
      return result;
    };
  });
}
