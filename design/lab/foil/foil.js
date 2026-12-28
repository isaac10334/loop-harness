(() => {
  const root = document.documentElement;
  const el = id => document.getElementById(id);
  const platter = el('platter');
  const angle = el('angle'), cut = el('cut'), light = el('light');
  const finishes = { prism: [0.86, 0.91, 1, 0], bronze: [1, 0.62, 0.32, 1], cobalt: [0.34, 0.58, 1, 2] };
  const params = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rad = Math.PI / 180;
  let turn = angle.valueAsNumber, drag, spin, engine, pending;

  // A fixed, engraved protractor. The orange witness line moves with the rim.
  let marks = '';
  for (let i = 0; i < 360; i++) {
    const major = i % 30 === 0, length = major ? 17 : i % 5 ? 5 : 11;
    marks += `<path transform="rotate(${i})" d="M0-438v-${length}" stroke="${major ? '#c2c4ca' : '#777b82'}" stroke-width="${major ? 2 : 1}"/>`;
    if (major) marks += `<text x="${472*Math.sin(i*rad)}" y="${5-472*Math.cos(i*rad)}">${i}°</text>`;
  }
  el('scale').innerHTML = marks;

  function fallback() {
    engine?.dispose();
    engine = null;
    root.dataset.renderer = 'fallback';
    el('renderer').textContent = 'CSS fallback';
    el('fallback').hidden = false;
    el('fallback').textContent = window.createFinish ? 'WebGPU unavailable. Showing a flat preview.' : 'Shared shader bundle missing. Showing a flat preview.';
  }
  function schedule() {
    if (!engine || pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      if (!engine) return;
      const metal = params[1] = finishes[root.dataset.alloy];
      params[0] = [turn * rad, cut.valueAsNumber, light.valueAsNumber / 100, metal[3]];
      try { engine.draw(params); } catch { fallback(); }
    });
  }
  function update(input, text) {
    input.previousElementSibling.textContent = text;
    input.setAttribute('aria-valuetext', text);
    input.style.setProperty('--fill', `${100 * (input.valueAsNumber - input.min) / (input.max - input.min)}%`);
  }
  function rotate(degrees) {
    turn = ((degrees % 360) + 360) % 360;
    angle.value = Math.round(turn) % 360;
    platter.setAttribute('aria-valuenow', angle.value);
    platter.setAttribute('aria-valuetext', `${angle.value} degrees`);
    platter.style.setProperty('--rotation', `${turn}deg`);
    update(angle, `${angle.value}°`);
    schedule();
  }
  function finish(name) {
    root.dataset.alloy = name;
    for (const button of document.querySelectorAll('button[data-material]')) button.setAttribute('aria-pressed', button.dataset.material === name);
    el('engraving').textContent = name.toUpperCase();
    schedule();
  }
  function surface() {
    update(light, `${light.value}%`);
    update(cut, cut.value);
    platter.style.setProperty('--space', `${64.7 / cut.valueAsNumber}%`);
    platter.style.setProperty('--saturation', light.valueAsNumber / 82);
    schedule();
  }
  function halt() { cancelAnimationFrame(spin); }
  function reset() {
    halt();
    cut.value = cut.defaultValue;
    light.value = light.defaultValue;
    rotate(Number(angle.defaultValue));
    surface();
    finish('prism');
  }
  document.querySelector('.materials').onclick = event => {
    const button = event.target.closest('button');
    if (button) finish(button.dataset.material);
  };
  angle.oninput = () => { halt(); rotate(angle.valueAsNumber); };
  light.oninput = cut.oninput = surface;
  el('reset').onclick = reset;
  reduced.onchange = halt;
  reset();

  // Starting on the spindle scrubs horizontally instead of jumping through 180°.
  function bearing(event) {
    if (drag.scrub) return event.clientX * drag.scrub;
    return Math.atan2(event.clientX - drag.x, drag.y - event.clientY) / rad;
  }
  platter.onpointerdown = event => {
    if (event.button || !event.isPrimary || drag) return;
    halt();
    const box = platter.getBoundingClientRect();
    drag = { start: turn, id: event.pointerId, x: box.x + box.width / 2, y: box.y + box.height / 2, time: event.timeStamp, speed: 0 };
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < box.width * .1) drag.scrub = 360 / box.width;
    drag.last = bearing(event);
    platter.setPointerCapture(drag.id);
  };
  platter.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    const current = bearing(event);
    const delta = (current - drag.last + 540) % 360 - 180;
    const dt = Math.max(event.timeStamp - drag.time, 4);
    drag.speed = Math.min(.52, Math.max(-.52, delta / dt));
    drag.last = current;
    drag.time = event.timeStamp;
    rotate(turn + delta);
  };
  platter.onpointerup = event => {
    if (drag?.id !== event.pointerId) return;
    const { speed, time } = drag;
    drag = null;
    if (reduced.matches || event.timeStamp - time > 64 || Math.abs(speed) < .08) return;
    // A flick spends its last angular momentum in a single damped coast.
    const started = performance.now(), initial = turn;
    function coast(now) {
      const t = Math.max(0, now - started);
      rotate(initial + speed * 88 * (1 - Math.exp(-t / 88)));
      if (t < 350) spin = requestAnimationFrame(coast);
    }
    spin = requestAnimationFrame(coast);
  };
  function cancel() {
    halt();
    if (!drag) return;
    rotate(drag.start);
    drag = null;
  }
  platter.onlostpointercapture = platter.onpointercancel = event => { if (event.pointerId === drag?.id) cancel(); };
  window.addEventListener('blur', cancel);
  platter.onkeydown = event => {
    if (event.key === 'Escape') return cancel();
    if (drag) return;
    const step = event.shiftKey ? 15 : 1;
    const next = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, Home: -turn, End: 359-turn }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    halt();
    rotate(turn + next);
  };
  if (!window.createFinish || !navigator.gpu) fallback();
  else window.createFinish(platter.querySelector('canvas'), alloy, { onError: fallback, onResize: schedule }).then(value => {
    if (root.dataset.renderer === 'fallback') return value.dispose();
    engine = value;
    root.dataset.renderer = 'gpu';
    el('renderer').textContent = 'vgpu / WebGPU';
    schedule();
  }).catch(fallback);
  window.addEventListener('pagehide', event => { cancel(); if (!event.persisted) engine?.dispose(); });
})();
