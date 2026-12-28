(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const field = $('field');
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const palettes = {
    opal: ['#ff7798','#ffc775','#44fbec','#9355ff'],
    fire: ['#ffaf35','#ffedac','#fe4a16','#f53083'],
    ice: ['#20e0f9','#208aff','#bb9cff','#edfafa'],
    acid: ['#c0ff4a','#fdf95f','#fe7c32','#3efeb1'],
  };
  const shapes = ['bloom','moth','orbit','star'];
  const hands = { attract: 'attract', repel: 'repel', vortex: 'twist' };
  const settings = Array.from(document.querySelectorAll('input[type=range]'));
  const data = Array.from({length:16}, () => [0,0,0,0]);
  const point = { x:.5, y:.5 };
  let weights = [1,0,0,0];
  let calm = reduced.matches;
  let playing = !calm, pinned = false, pointer = null;
  let time = 0, frame = 0, last = 0, pull = 0;
  let engine, fallback;

  // Silhouette knots and bend are shared by both renderers. The WGSL pass
  // resolves positions, trails, illumination and lens displacement per pixel.
  function uniforms() {
    const w = field.clientWidth, h = field.clientHeight;
    const scale = Math.min(w,h)*.433;
    data[0] = [w,h,scale,time];
    const intensity = pull * $('strength').valueAsNumber / 100;
    const radius = $('radius').valueAsNumber / 100;
    const force = field.dataset.force;
    const signed = force === 'vortex' ? 0 : intensity*(force === 'attract' ? 1.25 : -1.85);
    data[1] = [(point.x-.5)*w/scale,(point.y-.5)*h/scale,signed,radius];
    const [bloom,moth,orbit,star] = weights;
    data[2] = [force === 'vortex' ? 3.7*intensity : 0, $('trails').valueAsNumber/100,
      .165*bloom+.037*orbit, (bloom*.011+orbit*.021+star*.004)*time];
    data[3] = [.023*bloom+.008*moth+.24*orbit+.1*star, .68*bloom+.73*moth+.98*orbit+.54*star,0,0];
    for (let i=0;i<32;i++) {
      const a = i*tau/32;
      const petal = .545 + .243*Math.cos(5*a+1.57) + .04*Math.sin(time*1.2+a*3);
      const wing = .104 + (.62-.23*Math.sin(a))*Math.pow(Math.sin(2*a),2) + .09*Math.cos(a*2);
      const ring = .41 / Math.hypot(.53*Math.cos(a),Math.sin(a));
      const spike = .846 / (1+.98*Math.abs(Math.sin(2.5*(a+Math.PI/2))));
      data[8+(i>>2)][i%4] = bloom*petal + moth*wing + orbit*ring + star*spike;
    }
    $('lens').style.width = `${radius*scale*2}px`;
    $('lens').style.left = `${point.x*100}%`;
    $('lens').style.top = `${point.y*100}%`;
    const stamp = `${time.toFixed(1)} s`;
    if ($('clock').textContent !== stamp) $('clock').textContent = stamp;
  }

  function draw(now) {
    frame = 0;
    if (document.hidden) return;
    const dt = last ? Math.min((now-last)/1000,.1) : 0;
    last = now;
    if (playing) time += dt*$('speed').valueAsNumber/100;
    const target = shapes.indexOf(field.dataset.shape);
    const blend = !playing || calm ? 1 : 1-Math.exp(-dt*10);
    weights = weights.map((x,i)=>x + (Number(i===target)-x)*blend);
    pull = pinned || pointer !== null ? 1 : pull*(1-blend);
    uniforms();
    if (engine) engine.draw(data);
    else if (fallback) fallback(data);
    if (playing) requestDraw();
  }
  function requestDraw() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function playback(next) {
    playing = next;
    last = 0;
    root.dataset.playing = playing;
    $('play').ariaLabel = playing ? 'Pause' : 'Play';
    $('play').title = `${$('play').ariaLabel} (Space)`;
    requestDraw();
  }
  $('play').onclick = () => playback(!playing);
  $('step').onclick = () => { playback(false); time+=.1; };
  reduced.addEventListener('change', event => {
    calm = event.matches;
    if (calm) playback(false);
  });
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    frame = last = 0;
    pointer = null;
    lens();
  });

  function lens() {
    const active = pointer !== null || pinned;
    field.toggleAttribute('data-active',active);
    field.toggleAttribute('data-pinned',pinned);
    $('pin').ariaPressed = pinned;
    $('hint').textContent = pinned ? 'Drag to move pin' : `Drag to ${hands[field.dataset.force]}`;
    requestDraw();
  }
  $('pin').onclick = () => { pinned = !pinned; lens(); };
  function move(event) {
    if (pointer !== event.pointerId) return;
    const box = field.getBoundingClientRect();
    point.x = clamp((event.clientX-box.left)/box.width);
    point.y = clamp((event.clientY-box.top)/box.height);
    requestDraw();
  }
  function clamp(v) { return Math.max(0,Math.min(1,v)); }
  field.onpointerdown = event => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    field.setPointerCapture(pointer);
    move(event);
    lens();
  };
  field.onpointermove = move;
  field.onlostpointercapture = event => {
    if (pointer !== event.pointerId) return;
    pointer = null;
    lens();
  };
  field.onkeydown = event => {
    const {key} = event;
    if (key.startsWith('Arrow')) {
      const step = event.shiftKey ? .1 : .025;
      point.x = clamp(point.x + step*((key==='ArrowRight')-(key==='ArrowLeft')));
      point.y = clamp(point.y + step*((key==='ArrowDown')-(key==='ArrowUp')));
      pinned = true;
    } else if (key==='Enter') pinned = !pinned;
    else if (key==='Escape') { pinned = false; pointer = null; }
    else if (key===' ') { if (!event.repeat) playback(!playing); }
    else return;
    event.preventDefault();
    lens();
  };

  function select(group,key,snap=false) {
    field.dataset[group] = key;
    document.querySelectorAll(`button[data-${group}]`).forEach(b=>b.ariaPressed=b.dataset[group]===key);
    if (group==='shape' && snap) weights = shapes.map(s=>Number(s===key));
    if (group==='palette') {
      palettes[key].forEach((hex,i)=>{
        data[i+4] = [...hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255),1];
      });
    }
    lens();
  }
  for (const group of ['palette','shape','force']) {
    document.querySelectorAll(`button[data-${group}]`).forEach(button=>{
      const key = button.dataset[group];
      if (group==='palette') button.style.setProperty('--swatch',`linear-gradient(135deg,${palettes[key]})`);
      button.onclick = event=>select(group,key,event.detail===0);
    });
  }
  for (const slider of settings) {
    slider.oninput = () => {
      const value = slider.valueAsNumber;
      const text = slider.id==='speed' ? `${(value/100).toFixed(2)}×` : `${value}%`;
      slider.ariaValueText = text;
      slider.previousElementSibling.value = text;
      slider.style.setProperty('--value',`${(value-slider.min)/(slider.max-slider.min)*100}%`);
      requestDraw();
    };
  }
  function reset() {
    time = pull = 0;
    pinned = false;
    pointer = null;
    point.x = point.y = .5;
    select('shape','bloom',true);
    select('force','attract');
    select('palette','opal');
    for (const slider of settings) { slider.value=slider.defaultValue; slider.oninput(); }
    playback(playing);
  }
  $('reset').onclick = reset;
  reset();

  function useFallback(reason) {
    engine = null;
    fallback = canvasSwarm($('cpu'));
    root.dataset.renderer = 'fallback';
    $('renderer').textContent = 'Canvas fallback';
    $('renderer').title = reason?.message || 'WebGPU or local VGPU build unavailable';
    requestDraw();
  }
  new ResizeObserver(requestDraw).observe(field);
  if (window.createFinish && navigator.gpu) {
    window.createFinish($('gpu'),swarmShader,{onError:useFallback,onResize:requestDraw}).then(pass=>{
      engine=pass;
      root.dataset.renderer='gpu';
      $('renderer').textContent='VGPU / WebGPU';
      requestDraw();
    }).catch(useFallback);
  } else useFallback();
})();
