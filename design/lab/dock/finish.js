(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('alloy'), root = document.documentElement, viewport = document.querySelector('main');
  const menu = $('finish-shelf'), picker = $('finish'), depth = $('depth');
  const looks = [...$('surfaces').children];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const uniforms = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  const style = { liquid:-1, ember:0, lattice:1, opal:2, ink:3 };
  const cue = { stack:[.27,1,.79], float:[.36,.86,1], restore:[.38,1,.78], swap:[1,.77,.39] };
  let frame = 0, pointer, gpu, disposed = false;

  function bounds(el) {
    const r = el.getBoundingClientRect();
    return [r.left,r.top,r.width,r.height];
  }
  function draw() {
    frame = 0;
    if (disposed || document.hidden || !gpu || !depth.valueAsNumber) return;
    // All coordinates, including the motion sample, are viewport CSS pixels.
    // Keep the lifted panel last even when its stacking order comes from CSS.
    const panels = [...viewport.querySelectorAll('.panel:not([hidden])')];
    const flow = window.dockFlow;
    if (flow) pointer = null;
    const held = panels.find(el => el.classList.contains('held'));
    const moving = held || (flow && panels.find(el => el.matches('.arriving,.drifting')));
    const z = el => el===moving ? 12 : +el.style.zIndex || 0;
    panels.sort((a,b) => z(a)-z(b));
    const contact = panels.findIndex(el => el.classList.contains('contact'));
    const key = flow || pointer;
    const motion = reduced.matches ? null : flow;
    const preview = $('preview');
    const clip = bounds(viewport);
    uniforms[0] = [innerWidth,innerHeight,style[root.dataset.finish],depth.valueAsNumber/70];
    uniforms[1] = [key?.x ?? innerWidth*.62,key?.y ?? 165,motion?.vx ?? 0,motion?.vy ?? 0];
    uniforms[2] = [clip[0],clip[1],viewport.clientWidth,viewport.clientHeight];
    uniforms[3] = preview && !preview.hidden ? bounds(preview) : [0,0,0,0];
    uniforms[4] = [panels.length,panels.indexOf(moving),panels[0]?.querySelector('.bar')?.offsetHeight || 40,contact];
    panels.forEach((el,i) => { uniforms[i+5] = bounds(el); });
    const pressure = flow?.pressure ?? 0;
    uniforms[11] = [pressure,Number(!!key),held ? 1 : pressure,held ? 19 : 14];
    uniforms[15] = [...(cue[preview?.dataset.zone] || (root.dataset.finish==='ember' ? [1,.54,.21] : [.47,.79,1])),0];
    gpu.draw(uniforms);
    // The gesture driver owns its own spring. Only follow independent layout animations here.
    if (!flow && !reduced.matches && panels.some(el => el.getAnimations().some(a => a.playState==='running'))) request();
  }
  function request() {
    if (!frame && !disposed && !document.hidden && gpu && depth.valueAsNumber) frame = requestAnimationFrame(draw);
  }
  window.dockPaint = request;
  window.dockFlush = () => {
    cancelAnimationFrame(frame);
    draw();
  };
  viewport.addEventListener('focusin', request);
  viewport.addEventListener('scroll', request, {passive:true});
  document.addEventListener('visibilitychange', request);
  function clear() {
    if (!pointer) return;
    pointer = null;
    request();
  }
  window.addEventListener('blur',clear);
  document.addEventListener('pointerleave',clear);
  document.addEventListener('pointercancel',clear);
  reduced.addEventListener('change',() => { pointer = null; request(); });
  document.addEventListener('pointermove', e => {
    if (reduced.matches || !depth.valueAsNumber || !gpu || e.buttons || window.dockFlow) return;
    if (!viewport.contains(e.target)) return clear();
    pointer = {x:e.clientX,y:e.clientY};
    request();
  },{passive:true});

  function placeMenu() {
    const r = picker.getBoundingClientRect();
    menu.style.top = `${r.bottom+7}px`;
    menu.style.left = `${Math.max(8,Math.min(innerWidth-320,r.left-68))}px`;
  }
  menu.addEventListener('beforetoggle', placeMenu);
  window.addEventListener('resize', placeMenu);
  function status() {
    const active = !!gpu && depth.valueAsNumber>0;
    root.dataset.renderer = gpu ? 'gpu' : gpu===null ? 'fallback' : 'loading';
    $('renderer').value = $('gpu-status').textContent = gpu ? 'vgpu / WebGPU' : gpu===null ? 'CSS fallback' : 'Starting…';
    depth.disabled = gpu===null;
    root.toggleAttribute('data-flat',!active);
    canvas.toggleAttribute('data-ready',active);
    request();
  }
  function choose(button) {
    const name = button.textContent.trim();
    root.dataset.finish = button.dataset.material;
    canvas.style.mixBlendMode = root.dataset.finish==='liquid' ? 'normal' : 'screen';
    picker.querySelector('i').dataset.look = root.dataset.finish;
    picker.querySelector('span').textContent = name;
    picker.title = `Panel material: ${name}`;
    looks.forEach(b => b.setAttribute('aria-pressed', b === button));
    status();
  }
  looks.forEach(button => button.onclick = () => choose(button));
  choose(looks.find(button => button.dataset.material===location.hash.slice(1)) || looks[0]);
  depth.oninput = () => { $('intensity-value').value = depth.value+'%'; status(); };

  function fail(error) {
    if (disposed) return;
    if (error) console.warn('Dock material unavailable:',error);
    gpu = null;
    status();
  }
  async function start() {
    if (!navigator.gpu || !window.createFinish) return fail();
    try {
      const renderer = await window.createFinish(canvas,dockCoating,{onError:fail,onResize:request});
      if (disposed || gpu===null) return renderer.dispose();
      gpu = renderer;
      status();
    } catch(error) { fail(error); }
  }
  start();
  window.addEventListener('pagehide',event=>{
    if (event.persisted) return;
    disposed=true;
    cancelAnimationFrame(frame);
    gpu?.dispose();
  });
})();
