'use strict';

(() => {
  const $ = selector => document.querySelector(selector);
  const { cols, rows, zero } = Engrave;
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(v, max));
  const plate = $('#plate'), canvas = $('#surface'), flat = $('#flat');
  const dial = $('#azimuth'), root = document.documentElement;
  const undo = [], redo = [];
  const sliders = [...document.querySelectorAll('input[type=range]')];
  const values = { radius: '%', depth: ' mm', cuts: '', azimuth: '°', lift: '°' };
  const tools = {
    raise: 'Drag to raise the surface.', carve: 'Drag to cut into the surface.',
    light: 'Drag to move the lamp. The center is overhead.'
  };
  let state = initial(), tool = 'raise', stroke, turn, editing, engine;
  let cursor = [0.5, 0.5], frame = 0;

  function impression(name) {
    return Array.from({ length: cols * rows }, (_, i) => {
      const x = (i % cols) / (cols - 1), y = Math.floor(i / cols) / (rows - 1);
      const hill = (a, b, w, h, lean = 0) => Math.exp(-0.5 * (((x-a+(y-b)*lean)/w)**2 + ((y-b)/h)**2));
      let z = 0;
      if (name === 'massif') {
        z = hill(0.40, 0.46, 0.123, 0.121, 0.39) + 0.81*hill(0.695, 0.622, 0.095, 0.092, -0.45)
          + 0.63*hill(0.235, 0.68, 0.078, 0.081) + 0.69*hill(0.72, 0.33, 0.09, 0.074, 0.51)
          - 0.24*hill(0.54, 0.45, 0.038, 0.078) + 0.19*hill(0.48, 0.73, 0.066, 0.058, 0.7);
      } else if (name === 'rift') {
        const v = (x - 0.52) + (y - 0.5)*0.42 + 0.055*Math.sin(10*y);
        z = (0.93*Math.exp(-((Math.abs(v)-0.17)**2)/0.024) - 0.52*Math.exp(-v*v/0.008))
          * Math.exp(-((y-0.5)**2)/0.105);
      } else if (name === 'caldera') {
        const r = Math.hypot((x-0.5)*1.39,y-0.5);
        z = 0.87*Math.exp(-((r-0.232)**2)/0.013) - 0.28*Math.exp(-r*r/0.009);
      }
      return clamp(zero + z * (1-zero));
    });
  }
  function initial() {
    return { field: impression('massif'), die: 'massif', style: 'patina', radius: 14, depth: 4.5, cuts: 16, azimuth: 315, lift: 26 };
  }
  function draw() {
    frame = 0;
    if (engine) engine.draw(Engrave.uniforms(state, canvas));
    else if (!flat.hidden) Engrave.proof(flat, state);
  }
  function invalidate() { if (!frame) frame = requestAnimationFrame(draw); }
  function fallback(error) {
    engine = null;
    flat.hidden = false;
    root.dataset.renderer = 'fallback';
    $('#renderer').textContent = '2D fallback';
    $('#renderer').title = String(error?.message || 'VGPU unavailable');
    invalidate();
  }
  async function boot() {
    try {
      if (!window.createFinish) throw Error('Local VGPU engine not installed');
      engine = await window.createFinish(canvas, Engrave.wgsl, { onResize: invalidate, onError: fallback });
      draw();
      if (!engine) return;
      root.dataset.renderer = 'gpu';
      $('#renderer').textContent = 'VGPU / WebGPU';
    } catch (error) { fallback(error); }
  }

  function update() {
    root.dataset.finish = state.style;
    root.dataset.activeTool = tool;
    for (const type of ['tool','style','die']) {
      for (const b of document.querySelectorAll(`button[data-${type}]`)) {
        b.setAttribute('aria-pressed', String(b.dataset[type] === (type === 'tool' ? tool : state[type])));
      }
    }
    $('#undo').disabled = !undo.length;
    $('#redo').disabled = !redo.length;
    $('#help').textContent = tools[tool];
    for (const id in values) {
      const text = (id === 'depth' ? state[id].toFixed(1) : state[id]) + values[id];
      $(`output[for=${id}]`).textContent = text;
      $('#' + id).setAttribute('aria-valuetext', text);
    }
    for (const el of sliders) el.value = state[el.id];
    dial.setAttribute('aria-valuenow', state.azimuth);
    dial.style.setProperty('--angle', `${state.azimuth}deg`);
    positionBrush();
    invalidate();
  }
  function record(before) {
    if (JSON.stringify(state) === JSON.stringify(before)) return;
    if (undo.length === 60) undo.shift();
    undo.push(before);
    redo.length = 0;
  }
  function action(fn) {
    if (stroke || turn) return;
    const before = structuredClone(state);
    fn();
    record(before);
    update();
  }
  function travel(from, to) {
    if (!from.length || stroke || turn) return;
    to.push(state);
    state = from.pop();
    $('#announcement').textContent = from === undo ? 'Change undone' : 'Change restored';
    update();
  }
  $('#undo').onclick = () => travel(undo, redo);
  $('#redo').onclick = () => travel(redo, undo);
  $('#reset').onclick = () => action(() => { state = initial(); tool = 'raise'; });
  for (const el of document.querySelectorAll('button[data-die]')) {
    el.onclick = () => action(() => {
      state.die = el.dataset.die;
      state.field = impression(state.die);
    });
  }
  for (const el of document.querySelectorAll('button[data-style]')) {
    el.onclick = () => action(() => { state.style = el.dataset.style; });
  }
  for (const el of document.querySelectorAll('button[data-tool]')) {
    el.onclick = () => {
      if (stroke || turn) return;
      tool = el.dataset.tool;
      update();
    };
  }
  for (const el of sliders) {
    el.oninput = () => {
      if (stroke || turn) { el.value = state[el.id]; return; }
      if (editing !== el) {
        editing = el;
        undo.push(structuredClone(state));
        if (undo.length > 60) undo.shift();
        redo.length = 0;
      }
      state[el.id] = el.valueAsNumber;
      update();
    };
    el.onchange = el.onblur = () => { editing = null; };
  }

  function positionBrush() {
    const brush = $('#brush');
    brush.style.left = `${cursor[0]*100}%`;
    brush.style.top = `${cursor[1]*100}%`;
    brush.style.width = `${tool === 'light' ? 28 : Math.min(plate.clientWidth, plate.clientHeight)*state.radius/50}px`;
  }
  function aim(e) {
    const box = plate.getBoundingClientRect();
    cursor = [clamp((e.clientX-box.left)/box.width), clamp((e.clientY-box.top)/box.height)];
    positionBrush();
  }
  function angle(x, y) { return (360 + Math.round(Math.atan2(x, -y)*180/Math.PI)) % 360; }
  function apply() {
    const [x, y] = cursor;
    if (tool === 'light') {
      state.azimuth = angle(x-0.5, y-0.5);
      state.lift = Math.round(clamp(80 - Math.hypot(x-0.5,y-0.5)*140, 6, 80));
      update();
      return;
    }
    // Shortest distance to the last segment fills even a very fast sweep.
    // Each stroke has a single maximum pressure envelope, independent of FPS.
    const [ax, ay] = stroke.last;
    const scale = Math.min(plate.clientWidth, plate.clientHeight);
    const sx = plate.clientWidth/scale, sy = plate.clientHeight/scale;
    const vx = (x-ax)*sx, vy = (y-ay)*sy;
    const radius = Math.max(state.radius/100, 0.063);
    for (let i = 0; i < state.field.length; i++) {
      const u = (i % cols / (cols-1) - ax) * sx;
      const v = (Math.floor(i / cols) / (rows-1) - ay) * sy;
      const t = clamp((u*vx + v*vy) / (vx*vx + vy*vy || 1));
      const dist2 = (u-t*vx)**2 + (v-t*vy)**2;
      const force = Math.exp(-1.48*dist2/(radius*radius));
      if (force < 0.002 || force <= stroke.pressure[i]) continue;
      stroke.pressure[i] = force;
      state.field[i] = clamp(stroke.before.field[i] + force*state.depth*(tool === 'raise' ? 0.095 : -0.095));
    }
    stroke.last = cursor;
    state.die = '';
    document.querySelector('button[data-die][aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
    invalidate();
  }
  function begin(id) {
    stroke = { id, before: structuredClone(state), last: cursor, pressure: new Float32Array(cols*rows) };
    apply();
  }
  function finish(cancel) {
    const active = stroke || turn;
    if (!active) return;
    if (cancel) state = active.before;
    else record(active.before);
    stroke = turn = null;
    delete plate.dataset.contact;
    update();
  }
  plate.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary || turn || stroke) return;
    plate.focus({ preventScroll: true });
    plate.setPointerCapture(e.pointerId);
    plate.dataset.contact = '';
    aim(e);
    begin(e.pointerId);
  };
  plate.onpointermove = e => {
    if (!e.isPrimary || (stroke && stroke.id !== e.pointerId)) return;
    aim(e);
    if (stroke) apply();
  };
  plate.onpointerup = e => {
    if (stroke?.id !== e.pointerId) return;
    aim(e);
    apply();
    finish(false);
  };
  plate.onkeydown = e => {
    if (stroke || turn) return;
    const dir = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] }[e.key];
    if (dir) {
      e.preventDefault();
      cursor = cursor.map((q, i) => clamp(q + dir[i]*(e.shiftKey ? 0.1 : 0.025)));
      positionBrush();
    } else if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return;
      begin(null);
      finish(false);
      $('#announcement').textContent = `Applied ${tool} at ${Math.round(cursor[0]*100)}, ${Math.round(cursor[1]*100)} percent`;
    }
  };
  function rotate(e) {
    const box = dial.getBoundingClientRect();
    state.azimuth = angle(e.clientX-box.left-box.width/2, e.clientY-box.top-box.height/2);
    update();
  }
  dial.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary || turn || stroke) return;
    dial.setPointerCapture(e.pointerId);
    turn = { before: structuredClone(state), id: e.pointerId };
    rotate(e);
  };
  dial.onpointermove = e => { if (turn?.id === e.pointerId) rotate(e); };
  dial.onpointerup = e => { if (turn?.id === e.pointerId) { rotate(e); finish(false); } };
  dial.onkeydown = e => {
    const step = e.shiftKey ? 15 : 1;
    const next = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step,
      Home: -state.azimuth, End: 359-state.azimuth }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    action(() => { state.azimuth = (state.azimuth+next+360)%360; });
  };
  for (const el of [plate,dial]) {
    el.onpointercancel = el.onlostpointercapture = e => {
      if ((stroke || turn)?.id === e.pointerId) finish(true);
    };
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') finish(true);
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    e.preventDefault();
    if (key === 'y' || e.shiftKey) travel(redo, undo);
    else travel(undo, redo);
  });
  new ResizeObserver(() => { positionBrush(); invalidate(); }).observe(plate);
  update();
  boot();
})();
