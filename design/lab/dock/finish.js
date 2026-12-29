(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('alloy'), root = document.documentElement, viewport = document.querySelector('main');
  const menu = $('finish-shelf'), picker = $('finish'), depth = $('depth');
  let themes = structuredClone(window.dockThemes);
  const looks = Object.entries(themes).map(([id, theme]) => {
    const button = document.createElement('button');
    button.dataset.material = id;
    button.innerHTML = `<i class="swatch" data-look="${id}"></i>${theme.name}<small>${theme.description}</small>`;
    return button;
  });
  $('surfaces').replaceChildren(...looks);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const levels = [...$('liquid-levels').children];
  // Per-material controls are independent of intensity and layout history.
  const contour = $('contour'), sliders = [...contour.querySelectorAll('input')];
  const theme = () => themes[root.dataset.finish];
  let frame = 0, pointer, gpu, disposed = false, previous=0, splash=-Infinity;
  function tune() {
    const {rim}=theme();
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
    theme().rim[input.id]=input.valueAsNumber;
    tune();request();
  };
  const hardware = () => theme().mode===undefined;
  window.rigidDock = () => !!theme().rigid;

  function bounds(el) {
    const r = el.getBoundingClientRect();
    return [r.left,r.top,r.width,r.height];
  }
  // Four samples along the bezel. Read only the instrument's public controls,
  // never its pixels, text, or ticking playback meters.
  function signal(panel) {
    const section=panel.querySelector(':scope > section');
    if (!section) return;
    if (section.id==='seq') {
      const beats=[0,0,0,0];
      section.querySelectorAll('.pad').forEach((pad,i)=>{
        if (pad.ariaPressed==='true' && !pad.classList.contains('muted')) beats[(i%16)>>2]+=1/16;
      });
      return beats;
    }
    if (section.querySelector('#mute[aria-pressed=true]')) return [0,0,0,0];
    const values=[...section.querySelectorAll('input[type=range]')].slice(0,4)
      .map(input=>(input.valueAsNumber-input.min)/((input.max || 100)-input.min || 1));
    const choices=[...section.querySelectorAll('.load,[data-shape]')];
    const selected=choices.findIndex(button=>button.ariaPressed==='true');
    if (selected>=0) values.push(selected/Math.max(1,choices.length-1));
    if (values.length) return [0,1,2,3].map(i=>values[i%values.length]);
  }
  // One GPU field sits behind every DOM panel. Cut the lifted footprint out
  // of lower controls instead of hiding its glass behind an opaque CSS card.
  let masking=false;
  function occlude(panels,boxes,moving) {
    const carry=moving && !moving.hasAttribute('data-finish') ? moving : null;
    if (!carry && !masking) return;
    masking=!!carry;
    const [x,y,w,h]=carry ? boxes.get(carry) : [];
    for (const panel of panels) {
      panel.toggleAttribute('data-glass-carry',panel===carry);
      const [left,top,width,height]=boxes.get(panel);
      const a=x-left,b=y-top;
      if (!carry || panel===carry || a>=width || b>=height || a+w<=0 || b+h<=0) {
        if (panel.style.clipPath) panel.style.clipPath='';
        continue;
      }
      const dx=w-40,dy=h-40;
      const hole=`M${a+20} ${b}h${dx}q20 0 20 20v${dy}q0 20 -20 20h${-dx}q-20 0 -20 -20v${-dy}q0 -20 20 -20Z`;
      panel.style.clipPath=`path(evenodd, "M0 0H${width}V${height}H0Z${hole}")`;
    }
  }
  function draw(driving=false) {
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
    const boxes=new Map(panels.map(el=>[el,bounds(el)]));
    occlude(panels,boxes,moving);
    const style=root.dataset.finish;
    const {rim, mode, wakeMs}=theme();
    const glass=mode<=2;
    const motion=reduced.matches ? null : flow;
    const pressure=flow?.pressure ?? 0;
    const now=performance.now();
    const rigid=window.rigidDock();
    const dt=motion && !rigid ? Math.min(.04,(now-previous)/1000) : 0;
    previous=now;
    const age=wakeMs && rim?.ripples!==0 && !reduced.matches && (motion || pointer)
      ? (motion ? 0 : Math.min(1,(now-splash)/wakeMs)) : 1;
    if (pointer && age<1) request();
    const ringing=gpu.draw({style,dt,rigid,pressure,rim,age,intensity:depth.valueAsNumber/100,
      key:reduced.matches ? null : flow || pointer, vx:motion?.vx || 0,vy:motion?.vy || 0,
      panels:panels.map(el=>({
        box:boxes.get(el),voice:el.dataset.voice,signal:glass ? signal(el) : null,
        bank:!z(el),contact:Number(el.classList.contains('contact')),
        lift:el!==moving ? 0 : el.classList.contains('arriving') ? pressure : 1,
      })),
    });
    // While the gesture schedules the next pose it also flushes that pose.
    // Only run the field's own idle ripple loop once the spring is at rest.
    if (!driving && dt && held && (ringing || style==='liquid' || style==='pool')) request();
    // The gesture driver owns its own spring. Only follow independent layout animations here.
    if (!flow && !reduced.matches && panels.some(el => el.getAnimations().some(a => a.playState==='running'))) request();
  }
  function request() {
    if (!frame && !disposed && !document.hidden && gpu && depth.valueAsNumber) frame = requestAnimationFrame(()=>draw());
  }
  window.dockPaint = request;
  window.dockFlush = (driving=false) => {
    cancelAnimationFrame(frame);
    draw(driving);
  };
  // Relative dials and preset loads update ARIA without native input events.
  // Ignore playhead/style mutations so a stationary rack stays idle.
  const controls=new MutationObserver(request);
  controls.observe(viewport,{subtree:true,attributeFilter:['aria-pressed','aria-valuetext']});
  viewport.addEventListener('input',request);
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
    if (theme().wakeMs) splash=performance.now();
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
    const solid=hardware();
    if (solid) depth.value=0;
    const active = !!gpu && depth.valueAsNumber>0;
    root.dataset.renderer = gpu ? 'gpu' : gpu===null ? 'fallback' : 'loading';
    $('renderer').value = $('gpu-status').textContent = solid ? 'CSS hardware' : gpu ? 'vgpu / WebGPU' : gpu===null ? 'CSS fallback' : 'Starting…';
    depth.disabled = solid || gpu===null;
    tune();
    for (const button of levels) {
      button.disabled=depth.disabled;
      button.setAttribute('aria-pressed',button.dataset.level===depth.value);
    }
    $('intensity-value').value=depth.value+'%';
    depth.setAttribute('aria-valuetext',depth.value+' percent');
    if (!active) for (const el of viewport.querySelectorAll('.panel')) {
      el.removeAttribute('data-glass-carry');el.style.clipPath='';
    }
    root.toggleAttribute('data-flat',!active);
    canvas.toggleAttribute('data-ready',active);
    request();
  }
  // The shelf, URL and embedding workspace all use the same selection path.
  function setDockFinish(material) {
    const button=looks.find(b=>b.dataset.material===material);
    if (!button) return false;
    const changed=root.dataset.finish!==material;
    const {name}=themes[material];
    root.dataset.finish=material;
    depth.value=themes[material].depth;
    picker.querySelector('i').dataset.look=material;
    picker.querySelector('span').textContent=name;
    picker.title=`Panel material: ${name}`;
    looks.forEach(b => b.setAttribute('aria-pressed', b === button));
    if (changed) {pointer=null;splash=-Infinity;}
    status();
    if (changed) window.dispatchEvent(new CustomEvent('dockfinishchange',{detail:{material}}));
    return true;
  }
  window.setDockFinish=setDockFinish;
  // The registry holds defaults. Slider edits belong to the current desk.
  window.dockAppearance={
    save:()=>({finish:root.dataset.finish,themes}),
    load({finish,themes:saved}) {
      themes=structuredClone(saved ?? window.dockThemes);
      setDockFinish(finish);
    },
  };
  looks.forEach(button => button.onclick = () => setDockFinish(button.dataset.material));
  if (!setDockFinish(location.hash.slice(1))) setDockFinish(looks[0].dataset.material);
  depth.oninput = () => {
    if (!hardware()) theme().depth=depth.valueAsNumber;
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
    controls.disconnect();
    cancelAnimationFrame(frame);
    gpu?.dispose();
  });
})();
