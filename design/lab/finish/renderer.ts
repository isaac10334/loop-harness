import { init, surface, type Gpu, type Surface, type SurfaceOptions } from 'vgpu';

export interface RendererHooks {
  onError?: (error: unknown) => void;
  onResize?: () => void;
}

// Only the study requests frames. A renderer owns one device for the canvas's lifetime.
export async function createRenderer<Args extends unknown[], Result>(
  canvas: HTMLCanvasElement,
  hooks: RendererHooks,
  prepare: (gpu: Gpu, output: Surface) => Promise<(...args: Args) => Result>,
  options: SurfaceOptions = {},
) {
  let gpu: Gpu | undefined;
  let observer: ResizeObserver | undefined;
  let ready = false;
  let stopped = false;
  let failure: unknown;

  function dispose() {
    stopped = true;
    window.removeEventListener('pagehide', leave);
    observer?.disconnect();
    if (gpu && !gpu.disposed) gpu.dispose();
  }

  function leave(event: PageTransitionEvent) {
    if (!event.persisted) dispose();
  }

  function fail(error: unknown) {
    if (stopped) return;
    failure = error;
    dispose();
    // Startup failures reject the factory promise. Report each runtime failure once.
    if (ready) hooks.onError?.(error);
  }

  function checkActive() {
    if (stopped) throw failure ?? new DOMException('Canvas closed', 'AbortError');
  }

  window.addEventListener('pagehide', leave);
  try {
    gpu = await init();
    checkActive();
    gpu.onError(fail);
    gpu.lost.then(fail, fail);
    const output = surface(gpu, canvas, { dpr: [1, 1.5], ...options });
    const draw = await prepare(gpu, output);
    checkActive();
    // VGPU updates output dimensions at frame boundaries. Wake idle studies on layout changes.
    if (hooks.onResize) {
      observer = new ResizeObserver(() => {
        if (!stopped) hooks.onResize?.();
      });
      observer.observe(canvas);
    }
    ready = true;
    return {
      dispose,
      draw(...args: Args) {
        if (stopped) return;
        try {
          return draw(...args);
        } catch (error) {
          fail(error);
        }
      },
    };
  } catch (error) {
    dispose();
    throw failure ?? error;
  }
}
