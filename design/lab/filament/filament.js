(() => {
  const $ = id => document.getElementById(id);
  const stage = $('stage'), gpu = $('gpu'), flat = $('flat');
  const modes = [...$('materials').children];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const tau = Math.PI*2;
  const colors = [
    [[.16,.077,1.8,0], [.035,1.88,.82,0], [1.55,2.9,2.,0],[.29,.12,0,0]],
    [[.46,.066,.013,0], [2.32,1.29,.28,0], [3.3,2.3,.9,0],[.17,.28,.051,0]],
    [[.39,.17,1.58,0], [2.65,.34,.78,0], [3.7,2.4,2.9,0],[.205,2.48,-.032,0]]
  ];
  const pins = [.083,.57,.917,.43];
  const settings = [0,0,.44,.72];
  const hit = [0,.5,0,0], wave = [0,0,0,0];
  const params = [pins,settings,hit,wave,...Array.from({length:12},()=>[0,0,0,0])];
  let engine, drag, release, raf;
  document.body.classList.toggle('embedded', self !== top);

  function material(mode) {
    hit[0] = mode;
    document.body.dataset.style = modes[mode].dataset.style;
    modes.forEach((button,i) => button.setAttribute('aria-pressed',i === mode));
    colors[mode].forEach((color,i) => params[10+i] = color);
    for (let i=0; i<6; i++) {
      const phase = i*tau/6;
      params[4+i] = [
        [phase, .78+.23*(i%3), .073+.018*(i%2), .228-.021*i],
        [phase, 1.92, .074, .153],
        [phase, .57+.19*(i%2), .18, .196]
      ][mode];
    }
    invalidate();
  }

  // A lower-detail line plot keeps the same physical controls without WebGPU.
  function fallback() {
    const ctx = flat.getContext('2d'), w = flat.width, h = flat.height;
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation = 'lighter';
    const [a,y,b,z] = pins, [mode,at,pull,power] = hit;
    const loose = 1-.81*settings[2];
    const styles = [['#395cff','#2ffff0','#74ffae'],['#eb9233','#ffdd77','#ffa655'],['#8b62f1','#ef6eb5','#ffabb2']];
    for (let i=0; i<6; i++) {
      const [angle,turns,width,offset] = params[4+i];
      const gradient = ctx.createLinearGradient(a*w,0,b*w,0);
      for(let k=0;k<=5;k++) gradient.addColorStop(k/5,styles[mode][(i+k)%3]);
      ctx.strokeStyle = gradient;
      for(let j=-9;j<=9;j++) {
        ctx.globalAlpha = (.05+.42*settings[3])*(.78+.22*Math.cos(i*42+j*79));
        ctx.lineWidth = (mode===2 ? 1.7 : .88)*Math.max(1,h/560);
        ctx.beginPath();
        for(let k=0;k<=96;k++) {
          const t=k/96, arc=Math.sqrt(4*t*(1-t));
          const phase=angle+t*turns*tau+.16*Math.sin(t*11+angle)+pull*2;
          const fan=offset*Math.sin(phase)+j/9*width*(.17+.83*Math.abs(Math.cos(phase)));
          const bow=params[13];
          const center=y+(z-y)*t+arc*loose*(bow[2]-bow[0]*Math.sin(t*tau+bow[1]))+pull*Math.min(t/at,(1-t)/(1-at));
          ctx.lineTo(w*(a+(b-a)*t),h*(center+arc*(.16+.84*loose)*fan));
        }
        ctx.stroke();
      }
    }
    if (power) {
      ctx.globalAlpha = power*.55;
      const x=(a+(b-a)*at)*w, cy=(y+(z-y)*at+pull)*h;
      const glow=ctx.createRadialGradient(x,cy,0,x,cy,h*.27);
      glow.addColorStop(0,styles[mode][1]); glow.addColorStop(1,'transparent');
      ctx.fillStyle=glow;
      ctx.fillRect(0,0,w,h);
    }
  }

  function invalidate() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
  }
  function draw(now) {
    raf = 0;
    if (release) {
      // Avoid redundant full-screen passes on high-refresh displays.
      if (now-release.last < (engine && !reduced.matches ? 10 : 22)) return invalidate();
      release.last = now;
      const t = Math.max(0,now-release.time)*.001;
      const fade = reduced.matches ? 1-t*5 : Math.exp(-t*3.65);
      if (fade < .005) stop();
      else {
        hit[2] = reduced.matches ? 0 : release.amp*fade*Math.cos(t*(16+27*settings[2]));
        hit[3] = fade;
        wave[0] = reduced.matches ? 0 : t*1.6;
        invalidate();
      }
    }
    const state = release ? 'Ringing' : drag ? (drag.pin<0 ? 'Pulled' : 'Moving') : 'At rest';
    if ($('state').textContent !== state) $('state').textContent = state;
    const points = Array.from({length:31},(_,i)=>`${i*2},${8+Math.sin(i*(.45+settings[2]) + hit[2]*9)*Math.sin(Math.PI*i/30)*(1.8+hit[3]*5.4)}`);
    $('pulse').setAttribute('d','M'+points.join(' '));
    if (engine) engine.draw(params);
    else fallback();
  }
  function resize() {
    const dpr = Math.min(devicePixelRatio,1.5);
    settings[0] = Math.round(stage.clientWidth*dpr);
    settings[1] = Math.round(stage.clientHeight*dpr);
    if (!engine) [flat.width,flat.height] = settings;
    invalidate();
  }
  function renderer(next) {
    engine = next;
    flat.hidden = !!engine;
    document.documentElement.dataset.renderer = engine ? 'gpu' : 'fallback';
    $('renderer').textContent = engine ? 'VGPU / WebGPU' : 'Canvas 2D fallback';
    resize();
  }
  const fail = error => { console.warn('Filament: Canvas 2D fallback',error); renderer(null); };
  new ResizeObserver(resize).observe(stage);
  document.addEventListener('visibilitychange', invalidate);

  function stop() {
    release = null;
    hit[2] = hit[3] = wave[0] = 0;
  }
  function pluck(at=.5,amp=-.23) {
    if (drag) return;
    hit[1] = at;
    release = { amp, time:performance.now(), last:-Infinity };
    invalidate();
  }
  function place() {
    for (const k of [0,2]) {
      const pin = k===0 ? $('a') : $('b');
      pin.style.cssText = `left:${pins[k]*100}%;top:${pins[k+1]*100}%`;
      pin.setAttribute('aria-description',`X ${Math.round(pins[k]*100)}%, Y ${Math.round(pins[k+1]*100)}%. Move with arrows.`);
    }
    invalidate();
  }
  function move(pin,x,y) {
    const inset = Math.min(.14,24/stage.clientWidth);
    pins[pin] = pin===0 ? clamp(x,inset,pins[2]-.26) : clamp(x,pins[0]+.26,1-inset);
    pins[pin+1] = clamp(y,.16,.81);
    place();
  }
  function point(e) {
    const box = stage.getBoundingClientRect();
    return [(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height];
  }
  stage.onpointerdown = e => {
    if (e.button || drag || !e.isPrimary) return;
    stop();
    const [x,y] = point(e);
    const pin = e.target === $('a') ? 0 : e.target === $('b') ? 2 : -1;
    drag = { pin,x,y,id:e.pointerId,original:pins.slice() };
    stage.setPointerCapture(e.pointerId);
    if (pin<0) { hit[1] = clamp((x-pins[0])/(pins[2]-pins[0]),.06,.94); hit[3] = .85; }
    invalidate();
  };
  stage.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const [x,y] = point(e), { pin,original } = drag;
    if (pin>=0) move(pin,original[pin]+x-drag.x,original[pin+1]+y-drag.y);
    else {
      hit[1] = clamp((x-pins[0])/(pins[2]-pins[0]),.06,.94);
      hit[2] = clamp(y-drag.y,-.36,.36);
      invalidate();
    }
  };
  function finish(cancel) {
    if (!drag) return;
    const { pin,id,original } = drag;
    drag = null;
    stage.releasePointerCapture(id);
    if (cancel) { pins.splice(0,4,...original); stop(); place(); }
    else if (pin<0) pluck(hit[1],Math.abs(hit[2])>.02 ? hit[2] : -.2);
    invalidate();
  }
  stage.onpointerup = e => { if (drag?.id===e.pointerId) finish(false); };
  stage.onlostpointercapture = e => { if (drag?.id===e.pointerId) finish(true); };
  document.onkeydown = e => {
    if (e.key==='Escape') { finish(true); stop(); invalidate(); }
    if (e.code==='Space' && !e.target.closest('button,a')) { e.preventDefault(); if (!e.repeat) pluck(); }
    if (!e.target.matches('.pin') || !e.key.startsWith('Arrow') || drag) return;
    e.preventDefault();
    const k = e.target === $('a') ? 0 : 2, step = e.shiftKey ? .05 : .01;
    move(k,pins[k]+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),
      pins[k+1]+step*((e.key==='ArrowDown')-(e.key==='ArrowUp')));
  };
  function adjust(input,k) {
    settings[k] = input.value/100;
    input.previousElementSibling.value = input.value+'%';
    input.style.setProperty('--at', input.value+'%');
    invalidate();
  }
  const sliders = [$('tension'),$('charge')];
  sliders.forEach((input,i)=>input.oninput = () => adjust(input,i+2));
  modes.forEach((button,i)=>button.onclick = () => material(i));
  $('pluck').onclick = () => pluck();
  $('a').onclick = e => { if (!e.detail) pluck(.15); };
  $('b').onclick = e => { if (!e.detail) pluck(.85); };
  $('reset').onclick = () => {
    finish(true); stop(); material(0);
    pins.splice(0,4,.083,.57,.917,.43);
    place();
    sliders.forEach(input=>{input.value=input.defaultValue;input.oninput();});
  };
  $('reset').click();
  renderer(null);
  if (window.createFinish) window.createFinish(gpu,weave,{ onError:fail, onResize:resize }).then(renderer,fail);
})();
