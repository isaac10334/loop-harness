(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const pool = $('#pool');
  const poles = [...pool.querySelectorAll('.pole')];
  const materials = [...document.querySelectorAll('[data-material]')];
  const sliders = [...document.querySelectorAll('input')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fluid = poles.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  const params = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const tau = 2 * Math.PI;
  let gpu, width, height, sizeX, sizeY, mode, drag, tick, lastTime, material = 0;
  let burst = 0, energy = 0;

  function onResize() {
    width = pool.clientWidth;
    height = pool.clientHeight;
    if (!width || !height) return;
    sizeX = clamp(width / height, 1, 1.94);
    sizeY = clamp(height / width, 1, 1.7);
    arrange(mode, false);
  }

  function place(i, x, y) {
    const f = fluid[i];
    f.tx = clamp(x, .075, .925);
    f.ty = clamp(y, .10, .86);
    poles[i].style.left = `${100 * f.tx}%`;
    poles[i].style.top = `${100 * f.ty}%`;
    poles[i].setAttribute('aria-label', `Magnet ${i ? 'B' : 'A'}, ${Math.round(100*f.tx)} percent across, ${Math.round(100*f.ty)} percent down`);
  }

  function arrange(name, animate) {
    mode = name;
    const vertical = height > width;
    const extent = vertical ? sizeY : sizeX;
    const radius = name === 'split' ? Math.min(.45, extent * .28) : name === 'join' ? .09 : name === 'bloom' ? .136 : .201;
    fluid.forEach(({tx, ty}, i) => {
      const side = i ? 1 : -1;
      if (name === 'custom') place(i, tx, ty);
      else if (vertical) place(i, .5 + .082 * side, .48 + side * radius / sizeY);
      else place(i, .5 + side * radius / sizeX, .48 - side * .056);
    });
    burst = name === 'bloom' ? 1 : 0;
    invalidate(animate);
  }

  // Attached lobes trail the magnets; smaller, detached beads keep their own radii.
  const beads = [
    [[-.191,-.105,.154],[-.108,.166,.144],[.117,.139,.117],[-.382,.071,.041],[-.249,.248,.024],[-.352,-.175,.015]],
    [[.187,.102,.152],[.077,-.185,.115],[-.127,-.093,.122],[.343,-.137,.047],[.315,-.227,.019],[.425,.035,.012]]
  ];
  function draw(moving) {
    if (!width || !height) return;
    const force = Number($('#field').value) / 100;
    const ridges = Number($('#spikes').value) / 100;
    const vertical = height > width;
    const phase = fluid[0].vx - fluid[1].vy;
    const scale = (.76 + force * .39) * (Math.max(sizeX, sizeY) < 1.3 ? .80 : vertical ? .89 : 1);
    params[0] = [sizeX, sizeY, force, ridges ** 3 * 1.45];
    params[1] = [material, Number($('#light').value) * tau / 360, phase * .09, 0];
    fluid.forEach(({ x, y, vx, vy }, i) => {
      const cx = (x-.5) * sizeX, cy = (y-.5) * sizeY;
      const lagX = clamp(vx * .036 * sizeX, -.127, .127);
      const lagY = clamp(vy * .036 * sizeY, -.127, .127);
      params[2+i] = [cx, cy, (i ? .232 : .252) * scale, 0];
      beads[i].forEach(([dx,dy,r], j) => {
        const spread = scale * (1 + .26*energy + .23*(1-force) + .18*ridges);
        const bx = vertical ? dy : dx, by = vertical ? dx : dy;
        const delay = .6 + .23*j;
        params[4+i*6+j] = [cx+bx*spread-lagX*delay, cy+by*spread-lagY*delay,
          r * scale * (1-.14*energy), j < 3 ? .017 + .021*force : .001];
      });
    });
    if (gpu) gpu.draw(params);
    else paintFallback($('#preview'), params, width, height, moving);
  }

  function rest() {
    fluid.forEach(f => { f.x = f.tx; f.y = f.ty; f.vx = f.vy = 0; });
    energy = burst;
    draw(false);
  }
  function frame(time) {
    tick = 0;
    const dt = clamp((time - lastTime) * .001, .001, .036);
    lastTime = time;
    let moving = false;
    for (const f of fluid) {
      // Substep the damped spring so a slow frame cannot destabilize a drag.
      const n = Math.ceil(dt * 120), step = dt / n;
      for (let j = 0; j < n; j++) {
        f.vx += (370*(f.tx-f.x) - 24*f.vx) * step;
        f.vy += (370*(f.ty-f.y) - 24*f.vy) * step;
        f.x += f.vx * step; f.y += f.vy * step;
      }
      moving ||= Math.abs(f.vx) + Math.abs(f.vy) > .004 || Math.abs(f.x-f.tx) + Math.abs(f.y-f.ty) > .0006;
    }
    energy += (burst - energy) * (1 - Math.exp(-14*dt));
    if (moving || Math.abs(energy-burst) > .001) {
      draw(true);
      tick = requestAnimationFrame(frame);
    } else rest();
  }
  function invalidate(animate) {
    if (reduced.matches || !animate || document.hidden) {
      cancelAnimationFrame(tick);
      tick = 0;
      rest();
    } else if (!tick) {
      lastTime = performance.now();
      tick = requestAnimationFrame(frame);
    }
  }

  function setMaterial(value) {
    material = value;
    materials.forEach((button,i) => button.setAttribute('aria-pressed', i === value));
  }
  function readSliders() {
    for (const slider of sliders) {
      const suffix = slider.id === 'light' ? '°' : '%';
      slider.parentElement.querySelector('output').value = slider.value + suffix;
      slider.setAttribute('aria-valuetext', slider.value + suffix);
      slider.style.setProperty('--value', `${100 * slider.value / slider.max}%`);
    }
  }
  function reset() {
    setMaterial(0);
    sliders.forEach(slider => slider.value = slider.defaultValue);
    readSliders();
    arrange('default', false);
  }
  for (const name of ['split','join','bloom']) {
    $('#' + name).addEventListener('click', e => {
      $('#spikes').value = name === 'bloom' ? 88 : name === 'join' ? 4 : 16;
      readSliders();
      arrange(name, e.detail !== 0);
      $('#announce').textContent = `Magnets arranged: ${e.currentTarget.textContent}.`;
    });
  }
  $('#reset').addEventListener('click', reset);
  materials.forEach((button, i) => button.addEventListener('click', () => { setMaterial(i); draw(!!tick); }));
  sliders.forEach(slider => slider.addEventListener('input', () => { readSliders(); draw(!!tick); }));
  function move(e) {
    const rect = pool.getBoundingClientRect();
    const x = (e.clientX-rect.left) / width, y = (e.clientY-rect.top) / height;
    mode = 'custom';
    place(drag.i, x+drag.dx, y+drag.dy);
    invalidate(true);
  }
  pool.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0 || e.target.closest('.deck')) return;
    const rect = pool.getBoundingClientRect();
    const x = (e.clientX-rect.left) / width, y = (e.clientY-rect.top) / height;
    const dist = fluid.map(f => Math.hypot((x-f.tx)*width, (y-f.ty)*height));
    const hit = poles.indexOf(e.target);
    const i = hit >= 0 ? hit : dist[0] < dist[1] ? 0 : 1;
    const f = fluid[i];
    drag = { i, id: e.pointerId, dx: hit >= 0 ? f.tx-x : 0, dy: hit >= 0 ? f.ty-y : 0, start: [f.tx, f.ty] };
    pool.setPointerCapture(e.pointerId);
    poles[i].focus({preventScroll:true});
    poles[i].classList.add('held');
    move(e);
  });
  pool.addEventListener('pointermove', e => { if (drag?.id === e.pointerId) move(e); });
  function release(undo) {
    if (!drag) return;
    if (undo) { place(drag.i, ...drag.start); invalidate(false); }
    poles[drag.i].classList.remove('held');
    const id = drag.id;
    drag = null;
    if (pool.hasPointerCapture(id)) pool.releasePointerCapture(id);
  }
  pool.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId) release(false); });
  pool.addEventListener('pointercancel', () => release(true));
  pool.addEventListener('pointerup', e => { if (drag?.id === e.pointerId) { move(e); release(false); } });
  poles.forEach((pole,i) => pole.addEventListener('keydown', e => {
    if (e.key === 'Escape') { release(true); return; }
    const delta = {ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0]}[e.key];
    if (!delta) return;
    e.preventDefault();
    const d = e.shiftKey ? 42 : 10;
    mode = 'custom';
    place(i,fluid[i].tx+delta[0]*d/width,fluid[i].ty+delta[1]*d/height);
    invalidate(false);
  }));

  function fallback() {
    gpu = null;
    document.documentElement.dataset.renderer = 'fallback';
    $('#renderer').textContent = '2D fallback';
    draw(false);
  }
  async function start() {
    if (!window.createFinish || !navigator.gpu) return;
    try {
      gpu = await window.createFinish($('#gpu'), fluxShader, { onError: fallback, onResize });
      document.documentElement.dataset.renderer = 'gpu';
      $('#renderer').textContent = 'vgpu / WebGPU';
      draw(false);
    } catch (error) {
      console.warn('Flux is using the 2D renderer:', error.message);
      fallback();
    }
  }
  reduced.addEventListener('change', () => invalidate(false));
  document.addEventListener('visibilitychange', () => invalidate(false));
  const observer = new ResizeObserver(onResize);
  observer.observe(pool);
  window.addEventListener('pagehide', e => {
    cancelAnimationFrame(tick);
    tick = 0;
    if (!e.persisted) { observer.disconnect(); gpu?.dispose(); }
  });
  mode = 'default';
  readSliders();
  onResize();
  start();
})();
