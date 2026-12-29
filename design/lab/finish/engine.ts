import { clock, effect, frame } from 'vgpu';
import { prepareShader } from '@vgpu/wgsl/prepare';
import { createRenderer, type RendererHooks } from './renderer';

async function createFinish(canvas: HTMLCanvasElement, source: string, hooks: RendererHooks = {}) {
  const shader = prepareShader(source);
  return createRenderer(
    canvas,
    hooks,
    async (gpu, output) => {
      const data = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
      const pass = effect(gpu, shader, { set: { params: { data } } });
      await pass.compile({ colors: [output.format] });
      return (data: number[][]) => {
        clock(gpu).advance(0);
        pass.set({ params: { data } });
        frame(gpu, (f) => f.pass({ target: output, clear: [0, 0, 0, 0] }, (p) => p.draw(pass)));
      };
    },
    { alphaMode: 'premultiplied' },
  );
}

Object.assign(window, { createFinish });
