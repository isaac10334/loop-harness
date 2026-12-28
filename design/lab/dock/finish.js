(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('alloy'), root = document.documentElement, viewport = document.querySelector('main');
  const menu = $('finish-shelf'), picker = $('finish'), depth = $('depth');
  const looks = [...$('surfaces').children];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const levels = [...$('liquid-levels').children];
  // Per-material controls are independent of intensity and layout history.
  const contour = $('contour'), sliders = [...contour.querySelectorAll('input')];
  const rims = {
    liquid:{smooth:100,radius:26,soften:28}, pool:{smooth:100,radius:38,soften:70,ripples:75},
    jello:{smooth:100,radius:17,soften:58,stretch:48}, gel:{smooth:90,radius:42,soften:36},
    metal:{smooth:100,radius:28,soften:24}, resin:{smooth:95,radius:24,soften:20},
    ooze:{smooth:84,radius:30,soften:15}, wax:{smooth:90,radius:24,soften:24},
  };
  let frame = 0, pointer, gpu, disposed = false, previous=0, splash=-Infinity;
  function tune() {
    const rim=rims[root.dataset.finish];
    contour.hidden=!rim;
    if (!rim) return;
    for (const input of sliders) {
      const value=rim[input.id];
      input.parentElement.hidden=value===undefined;
      if (value===undefined) continue;
      input.value=value;
      input.disabled=depth.disabled || !depth.valueAsNumber;
      input.style.setProperty('--fill',100*(value-input.min)/(input.max-input.min)+'%');
      input.nextElementSibling.value=value+(input.id==='radius'?' px':'%');
      input.setAttribute('aria-valuetext',input.nextElementSibling.value);
    }
  }
  for (const input of sliders) input.oninput=()=>{
    rims[root.dataset.finish][input.id]=input.valueAsNumber;
    tune();request();
  };
  window.rigidDock = () => ['prism','celadon','frost','mica','alloy'].includes(root.dataset.finish);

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
    const z = el => el===moving ? 12 : el.classList.contains('floating') ? +el.style.zIndex || 5 : 0;
    panels.sort((a,b) => z(a)-z(b));
    const style=root.dataset.finish;
    const motion=reduced.matches ? null : flow;
    const pressure=flow?.pressure ?? 0;
    const now=performance.now();
    const rigid=window.rigidDock();
    const dt=motion && !rigid ? Math.min(.04,(now-previous)/1000) : 0;
    previous=now;
    const rim=rims[style];
    const age=rim?.ripples && !reduced.matches && (motion || pointer) ? (motion ? 0 : Math.min(1,(now-splash)/850)) : 1;
    if (pointer && age<1) request();
    const ringing=gpu.draw({style,dt,rigid,pressure,rim,age,intensity:depth.valueAsNumber/100,
      key:reduced.matches ? null : flow || pointer, vx:motion?.vx || 0,vy:motion?.vy || 0,
      panels:panels.map(el=>({
        box:bounds(el),voice:el.dataset.voice,bank:!z(el),contact:Number(el.classList.contains('contact')),
        lift:el!==moving ? 0 : el.classList.contains('arriving') ? pressure : 1,
      })),
    });
    if (dt && held && (ringing || ['liquid','pool','gel','resin','metal','ferro'].includes(style))) request();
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
    if (root.dataset.finish==='pool') splash=performance.now();
    request();
  },{passive:true});

  function placeMenu() {
    const r = picker.getBoundingClientRect();
    menu.style.top = `${r.bottom+7}px`;
    const width=innerWidth<550 ? 380 : 534;
    menu.style.left = `${Math.max(8,Math.min(innerWidth-width-8,r.left-width*.5+52))}px`;
  }
  menu.addEventListener('beforetoggle', placeMenu);
  window.addEventListener('resize', placeMenu);
  function status() {
    const active = !!gpu && depth.valueAsNumber>0;
    root.dataset.renderer = gpu ? 'gpu' : gpu===null ? 'fallback' : 'loading';
    $('renderer').value = $('gpu-status').textContent = gpu ? 'vgpu / WebGPU' : gpu===null ? 'CSS fallback' : 'Starting…';
    depth.disabled = gpu===null;
    tune();
    for (const button of levels) {
      button.disabled=depth.disabled;
      button.setAttribute('aria-pressed',button.dataset.level===depth.value);
    }
    $('intensity-value').value=depth.value+'%';
    depth.setAttribute('aria-valuetext',depth.value+' percent');
    root.toggleAttribute('data-flat',!active);
    canvas.toggleAttribute('data-ready',active);
    request();
  }
  function choose(button) {
    const material=button.dataset.material;
    const name = {metal:'Metal',ooze:'Ooze',frost:'Frost',celadon:'Glaze',aerogel:'Aero'}[material] || material[0].toUpperCase()+material.slice(1);
    root.dataset.finish = button.dataset.material;
    depth.value=button.dataset.depth;
    picker.querySelector('i').dataset.look = root.dataset.finish;
    picker.querySelector('span').textContent = name;
    picker.title = `Panel material: ${button.querySelector('i').nextSibling.textContent}`;
    looks.forEach(b => b.setAttribute('aria-pressed', b === button));
    status();
  }
  looks.forEach(button => button.onclick = () => choose(button));
  choose(looks.find(button => button.dataset.material===location.hash.slice(1)) || looks[0]);
  depth.oninput = () => {
    looks.find(b=>b.dataset.material===root.dataset.finish).dataset.depth=depth.value;
    status();
  };
  for (const button of levels) button.onclick=()=>{depth.value=button.dataset.level;depth.oninput();};

  function fail(error) {
    if (disposed) return;
    if (error) console.warn('Dock material unavailable:',error);
    gpu = null;
    status();
  }
  async function start() {
    if (!navigator.gpu || !window.createDockFinish) return fail();
    try {
      const renderer = await window.createDockFinish(canvas,{onError:fail,onResize:request});
      if (disposed || gpu===null) return renderer.dispose();
      gpu = renderer;
      status();
    } catch(error) { fail(error); }
  }
  // Measure the real instruments before revealing anything. A stalled GPU
  // must neither block the desk forever nor replace a usable fallback later.
  const ready=start();
  document.addEventListener('DOMContentLoaded',async()=>{
    let timer;
    await Promise.race([ready,new Promise(resolve=>{ timer=setTimeout(resolve,1600); })]);
    clearTimeout(timer);
    if (gpu===undefined) fail();
    requestAnimationFrame(()=>{
      window.dockFlush();
      requestAnimationFrame(()=>root.removeAttribute('data-boot'));
    });
  },{once:true});
  window.addEventListener('pagehide',event=>{
    if (event.persisted) return;
    disposed=true;
    cancelAnimationFrame(frame);
    gpu?.dispose();
  });
})();
