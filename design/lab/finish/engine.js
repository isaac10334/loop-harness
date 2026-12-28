import { init, surface, effect, frame, clock } from 'vgpu';
import { prepareShader } from '@vgpu/wgsl/prepare';

// One canvas, one full-screen triangle. The study owns its clock and invalidation.
window.createFinish = async (canvas, source, { onError, onResize } = {}) => {
  const shader = prepareShader(source);
  const gpu = await init();
  let observer;
  function dispose() {
    observer?.disconnect();
    window.removeEventListener('pagehide', leave);
    if (!gpu.disposed) gpu.dispose();
  }
  function leave(event) { if (!event.persisted) dispose(); }
  function fail(error) {
    if (gpu.disposed) return;
    dispose();
    onError?.(error);
  }
  try {
    const output = surface(gpu, canvas, { dpr: [1, 1.5], alphaMode: 'premultiplied' });
    const data = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
    const pass = effect(gpu, shader, { set: { params: { data } } });
    await pass.compile({ colors: [output.format] });
    gpu.onError(fail);
    gpu.lost.then(fail);
    window.addEventListener('pagehide', leave);
    observer = new ResizeObserver(() => onResize?.());
    observer.observe(canvas);
    return {
      dispose,
      draw(data) {
        if (gpu.disposed) return;
        try {
          clock(gpu).advance(0);
          pass.set({ params: { data } });
          frame(gpu, f => f.pass({ target: output, clear: [0, 0, 0, 0] }, p => p.draw(pass)));
        } catch (error) { fail(error); }
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
};
