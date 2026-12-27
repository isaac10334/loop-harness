'use strict';

(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const title = s => s[0].toUpperCase() + s.slice(1);
  const label = path => path.split('.').map(title).join(' · ');
  const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const swatch = name => `linear-gradient(100deg,${Filaments.palettes[name].join(',')})`;
  const color = id => `var(--${id})`;
  const specs = Graph.schema;
  const roles = { pulse: 'Oscillator', drift: 'Oscillator', weave: 'Geometry', light: 'Renderer' };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const board = $('#board'), cards = $('#cards'), parameters = $('#parameters');
  const binding = $('#binding'), codec = $('#codec'), source = $('#source');
  // Prefer a reproducible software raster for still frames; keep the animated
  // path GPU-eligible for smooth scrubbing and high-DPI playback.
  const canvas = $('#output');
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: motion.matches });
  let patch = Graph.initial, evaluate = Graph.compile(patch), selected = 'weave';
  let seconds = 0, playing = !motion.matches, onScreen = true, frame = 0, previous = 0;
  let editing = null, target, noticeTimer;
  const past = [], future = [], positions = {};
  const serialize = () => JSON.stringify(patch, null, 2);
  function notice(text) {
    $('#notice').textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { $('#notice').textContent = ''; }, 2600);
  }
  function updateBar() {
    $('#undo').disabled = !past.length;
    $('#redo').disabled = !future.length;
    $('#preset').value = Object.keys(Graph.presets).find(name =>
      JSON.stringify(Graph.presets[name]) === JSON.stringify(patch)) || '';
  }
  function commit(candidate, input = null) {
    const next = Graph.compile(candidate);
    if (JSON.stringify(candidate) === JSON.stringify(patch)) return;
    if (!input || editing !== input) {
      past.push(patch);
      if (past.length > 80) past.shift();
      future.length = 0;
    }
    editing = input;
    patch = candidate;
    evaluate = next;
    updateBar();
    if (input) paint();
    else rebuild();
  }
  function travel(from, to) {
    if (!from.length) return;
    const focusId = document.activeElement.id;
    editing = null;
    to.push(patch);
    patch = from.pop();
    evaluate = Graph.compile(patch);
    updateBar();
    rebuild();
    document.getElementById(focusId)?.focus({ preventScroll: true });
    notice(from === past ? 'Change undone' : 'Change restored');
  }
  $('#undo').onclick = () => travel(past, future);
  $('#redo').onclick = () => travel(future, past);
  $('#preset').add(new Option('Custom patch', ''));
  $('#preset').options[0].disabled = true;
  for (const name in Graph.presets) $('#preset').add(new Option(name, name));
  $('#preset').onchange = e => commit(Graph.presets[e.target.value]);
  $('#reset').onclick = () => {
    const candidate = structuredClone(patch);
    candidate.nodes[selected] = Graph.initial.nodes[selected];
    for (const key in specs[selected]) {
      const path = selected + '.' + key;
      delete candidate.bindings[path];
      if (Graph.initial.bindings[path]) candidate.bindings[path] = Graph.initial.bindings[path];
    }
    try { commit(candidate); notice(`${title(selected)} reset`); }
    catch (err) { notice(err.message); }
  };

  // HTML fragments below use only the fixed schema and values from compile().
  function options(key, spec, value) {
    return `<fieldset><legend>${title(key)}</legend><div class="options">${spec.choices.map(choice => `
      <button data-key="${key}" data-choice="${choice}" aria-pressed="${choice === value}">
      ${key === 'shape' ? icon(choice.toLowerCase()) : key === 'palette' ? `<i style="background:${swatch(choice)}"></i>` : ''}
      ${choice}</button>`).join('')}</div></fieldset>`;
  }
  function numeric(key, spec, value) {
    const path = `${selected}.${key}`, link = patch.bindings[path];
    const attrs = `min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${value}" data-key="${key}"`;
    const style = link ? `style="--ink:${color(link.ref.split('.')[0])}"` : '';
    return `<div class="property ${link ? 'bound' : ''}" data-property="${key}" ${style}>
      <div class="field-line">
        <label for="value-${key}">${title(key)}</label>
        ${link ? `<output id="value-${key}" data-meter="${path}"></output>` : `
          <button id="bind-${key}" class="bind" data-target="${path}" title="Bind ${key}" aria-label="Bind ${key}">${icon('bind')}</button>
          <div class="scalar"><input type="number" required id="value-${key}" ${attrs}><span>${spec.unit}</span></div>`}
      </div>
      ${link ? `<button id="bind-${key}" class="link" data-target="${path}" aria-label="Edit ${key} binding to ${label(link.ref)}">
        ${icon('bind')} ${label(link.ref)} <span>${link.from} → ${link.to}${spec.unit}</span></button>` : `
        <input type="range" id="range-${key}" aria-label="${title(key)} slider" ${attrs}>`}
    </div>`;
  }
  function inspector() {
    const node = patch.nodes[selected];
    parameters.style.setProperty('--ink', color(selected));
    const outgoing = Object.entries(patch.bindings).filter(([, edge]) => edge.ref.startsWith(selected + '.'));
    parameters.innerHTML = `
      <div class="subject"><span class="emblem">${icon(selected)}</span><h3>${title(selected)}</h3><span>${roles[selected]}</span></div>
      ${specs[selected].wave ? `<svg class="scope" viewBox="0 0 220 62" data-wave="${selected}" aria-hidden="true"></svg>` : ''}
      ${Object.entries(specs[selected]).map(([key, spec]) => spec.choices ? options(key, spec, node[key]) : numeric(key, spec, node[key])).join('')}
      <div class="tip">${icon('bind')}<span>Use the link beside a value to bind a signal.</span></div>
      ${outgoing.length ? `<div class="routes"><h4>Feeds</h4>${outgoing.map(([path, edge]) => `
        <button data-target="${path}">${title(edge.ref.split('.')[1])} <span>→</span> ${label(path)}</button>`).join('')}</div>` : ''}`;
    all('input[type=range]').forEach(fill);
  }
  function fill(input) {
    const percent = (input.valueAsNumber - input.min) / (input.max - input.min) * 100;
    input.style.setProperty('--fill', `${percent}%`);
  }
  parameters.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.target) return openBinding(button.dataset.target);
    const { key, choice } = button.dataset;
    const candidate = structuredClone(patch);
    candidate.nodes[selected][key] = choice;
    commit(candidate);
    $(`[data-choice="${choice}"]`).focus({ preventScroll: true });
  };
  parameters.oninput = e => {
    const input = e.target, key = input.dataset.key;
    if (!input.validity.valid) return;
    const value = input.valueAsNumber;
    const candidate = structuredClone(patch);
    candidate.nodes[selected][key] = value;
    commit(candidate, input);
    const range = $(`#range-${key}`);
    if (input.type === 'number') range.value = value;
    else $(`#value-${key}`).value = value;
    fill(range);
  };
  parameters.onchange = () => { editing = null; };
  parameters.addEventListener('focusout', e => {
    editing = null;
    if (e.target.type === 'number' && !e.target.validity.valid) {
      e.target.value = patch.nodes[selected][e.target.dataset.key];
      notice(`Enter ${e.target.min} to ${e.target.max} in steps of ${e.target.step}.`);
    }
  });
  parameters.onkeydown = e => {
    if (e.key === 'Enter' && e.target.type === 'number') e.target.blur();
  };

  function openBinding(path) {
    target = path;
    const spec = Graph.inputs.get(path), link = patch.bindings[path];
    $('#binding-title').textContent = `Bind ${label(path)}`;
    $('#bind-error').textContent = '';
    $('#unlink').hidden = !link;
    $('#apply-binding').textContent = link ? 'Apply binding' : 'Bind';
    source.replaceChildren();
    for (const ref of Graph.sources.keys()) {
      if (path.split('.')[0] !== ref.split('.')[0]) source.add(new Option(label(ref), ref));
    }
    if (link) source.value = link.ref;
    for (const end of ['from', 'to']) {
      Object.assign($('#' + end), { min: spec.min, max: spec.max, step: spec.step,
        value: link ? link[end] : end === 'from' ? spec.min : spec.max });
    }
    source.onchange();
    binding.showModal();
    source.focus();
  }
  source.onchange = () => {
    const domain = Graph.sources.get(source.value), range = Graph.inputs.get(target);
    $('#explain').textContent = `Map ${domain.min}–${domain.max}${domain.unit} to ${range.min}–${range.max}${range.unit} or a smaller range. Reverse the endpoints to invert.`;
    $('#bind-error').textContent = '';
  };
  function changeLink(link) {
    const candidate = structuredClone(patch);
    if (link) candidate.bindings[target] = link;
    else delete candidate.bindings[target];
    try {
      commit(candidate);
      binding.close();
      if (target.startsWith(selected + '.')) $(`#bind-${target.split('.')[1]}`).focus({ preventScroll: true });
    } catch (err) { $('#bind-error').textContent = err.message; }
  }
  $('#unlink').onclick = () => changeLink(null);
  $('#binding-form').onsubmit = e => {
    e.preventDefault();
    changeLink({ ref: source.value, from: $('#from').valueAsNumber, to: $('#to').valueAsNumber });
  };

  function rebuild() {
    const count = Object.keys(patch.bindings).length;
    $('#counts').textContent = `4 nodes · ${count} binding${count === 1 ? '' : 's'}`;
    cards.innerHTML = Graph.names.map(id => {
      const node = patch.nodes[id];
      const detail = node.wave ? `<svg class="scope" data-wave="${id}" viewBox="0 0 160 24" aria-hidden="true"></svg>`
        : id === 'light' ? `<i class="spectrum" style="background:${swatch(node.palette)}"></i>`
        : `<span class="model">${icon(node.shape.toLowerCase())}${node.shape}</span>`;
      const ports = Object.keys(patch.bindings).filter(path => path.startsWith(id + '.'));
      return `<button data-node="${id}" aria-label="Inspect ${title(id)}" aria-pressed="${id === selected}"
          style="--ink:${color(id)}" title="Inspect ${title(id)} · drag or use arrow keys to move">
          <span class="node-title">${icon(id)}${title(id)}${node.wave ? `<small data-meter="${id}.rate"></small>` : ''}</span>
          ${detail}
          ${ports.map((path, index) => `<span class="port" data-port="${path}" style="--pin:${(index + 1) / (ports.length + 1) * 100}%;--tint:${color(patch.bindings[path].ref.split('.')[0])}">
            ${title(path.split('.')[1])} <small data-meter="${path}"></small></span>`).join('')}
        </button>`;
    }).join('');
    inspector();
    layout();
    paint();
  }
  function layout() {
    const { clientWidth: w, clientHeight: h } = board;
    if (!w || !h) return;
    for (const el of cards.children) {
      const id = el.dataset.node;
      const point = positions[id] || { pulse: [0.17, 0.26], drift: [0.17, 0.74], weave: [0.5, 0.5], light: [0.83, 0.5] }[id];
      const x = Math.max(8, Math.min(w - el.offsetWidth - 8, w * point[0] - el.offsetWidth / 2));
      const y = Math.max(6, Math.min(h - el.offsetHeight - 6, h * point[1] - el.offsetHeight / 2));
      el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    }
    const rect = board.getBoundingClientRect();
    $('#wires').innerHTML = Object.entries(patch.bindings).map(([path, edge]) => {
      const sourceId = edge.ref.split('.')[0];
      const a = $(`[data-node="${sourceId}"]`).getBoundingClientRect();
      const b = $(`[data-port="${path}"]`).getBoundingClientRect();
      const x = a.right - rect.left, y = a.top + a.height / 2 - rect.top;
      const x2 = b.left - rect.left, y2 = b.top + b.height / 2 - rect.top;
      const bend = x2 > x ? Math.max(15, (x2 - x) * 0.52) : Math.max(44, (x - x2) * 0.48);
      const d = `M${x} ${y} C${x + bend} ${y} ${x2 - bend} ${y2} ${x2} ${y2}`;
      return `<g style="color:${color(sourceId)}" data-target="${path}"><title>${label(edge.ref)} → ${label(path)}</title>
        <path class="cable" d="${d}"/><path class="hit" d="${d}"/>
        <circle cx="${x}" cy="${y}" r="4.5"/><circle cx="${x2}" cy="${y2}" r="4.5"/></g>`;
    }).join('');
  }
  $('#wires').onclick = e => {
    const g = e.target.closest('g');
    if (g) openBinding(g.dataset.target);
  };
  $('#layout').onclick = () => {
    Graph.names.forEach(id => delete positions[id]);
    layout();
  };
  cards.onkeydown = e => {
    const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!delta || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const box = e.target.getBoundingClientRect(), rect = board.getBoundingClientRect();
    const step = e.shiftKey ? 24 : 8;
    positions[e.target.dataset.node] = [
      (box.left + box.width / 2 + delta[0] * step - rect.left) / rect.width,
      (box.top + box.height / 2 + delta[1] * step - rect.top) / rect.height
    ];
    layout();
  };
  let drag = null;
  cards.onpointerdown = e => {
    const node = e.target.closest('button');
    if (!node || e.button !== 0 || !e.isPrimary) return;
    const rect = node.getBoundingClientRect();
    node.setPointerCapture(e.pointerId);
    drag = { node, x: e.clientX, y: e.clientY, left: rect.left + rect.width / 2, top: rect.top + rect.height / 2 };
  };
  cards.onpointermove = e => {
    if (!drag || !drag.node.hasPointerCapture(e.pointerId)) return;
    const { node, x, y, left, top } = drag;
    if (!drag.moved && Math.hypot(e.clientX - x, e.clientY - y) < 5) return;
    drag.moved = true;
    const rect = board.getBoundingClientRect();
    positions[node.dataset.node] = [(left + e.clientX - x - rect.left) / rect.width, (top + e.clientY - y - rect.top) / rect.height];
    layout();
  };
  cards.onclick = e => {
    if (e.detail && drag?.moved) return;
    const node = e.target.closest('button');
    if (!node) return;
    selected = node.dataset.node;
    for (const el of cards.children) el.setAttribute('aria-pressed', String(node === el));
    inspector();
    parameters.scrollTop = 0;
    paint();
  };
  new ResizeObserver(layout).observe(board);

  function paint() {
    const live = evaluate(seconds);
    Filaments.render(ctx, canvas.clientWidth, canvas.clientHeight, live);
    for (const meter of all('[data-meter]')) {
      const [id, key] = meter.dataset.meter.split('.');
      const spec = specs[id][key];
      const number = live[id][key].toFixed(spec.step < 1 ? 2 : 0);
      const text = number + spec.unit;
      if (meter.textContent !== text) meter.textContent = text;
    }
    for (const scope of all('[data-wave]')) {
      const node = live[scope.dataset.wave];
      const { width, height } = scope.viewBox.baseVal;
      const points = [];
      for (let i = 0; i <= 80; i++) {
        const y = Graph.signal(node, i / 40 + seconds * node.rate);
        points.push(`${i * width / 80},${(height * (1 - y / 100)).toFixed(1)}`);
      }
      if (!scope.firstChild) scope.innerHTML = '<polyline/>';
      scope.firstChild.setAttribute('points', points.join(' '));
    }
    const pad = n => String(Math.floor(n)).padStart(2, '0');
    $('#clock').textContent = `${pad(seconds / 60)}:${pad(seconds % 60)}.${pad(seconds * 100 % 100)}`;
  }
  function tick(now) {
    if (!previous || now - previous >= 1000 / 30 - 1) {
      if (previous) seconds += Math.min(0.16, (now - previous) / 1000);
      previous = now;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }
  function playback(active) {
    playing = active;
    previous = 0;
    cancelAnimationFrame(frame);
    $('#play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    $('#play').innerHTML = icon(playing ? 'pause-icon' : 'play-icon');
    $('#status').textContent = playing ? 'Live' : 'Paused';
    $('#stage').classList.toggle('paused', !playing);
    if (active && onScreen && !document.hidden) frame = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    if (onScreen === entry.isIntersecting) return;
    onScreen = entry.isIntersecting;
    playback(playing);
  }).observe(canvas);
  $('#play').onclick = () => playback(!playing);
  $('#rewind').onclick = () => { seconds = 0; paint(); };
  motion.onchange = e => { if (e.matches) playback(false); };
  document.onvisibilitychange = () => playback(playing);
  new ResizeObserver(() => {
    const dpr = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    $('#resolution').textContent = `${canvas.width} × ${canvas.height}`;
    paint();
  }).observe(canvas);
  $('#focus').onclick = () => {
    const expand = document.body.classList.toggle('expanded');
    $('#focus').innerHTML = icon(expand ? 'shrink' : 'expand');
    $('#focus').title = expand ? 'Exit expanded view · Esc' : 'Expand output · F';
    $('#focus').setAttribute('aria-label', expand ? 'Exit expanded view' : 'Expand output');
    $('#focus').focus({ preventScroll: true });
  };

  function download(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  $('#photo-save').onclick = () => canvas.toBlob(blob => download(blob, 'patch-frame.png'));
  $('#export').onclick = () => download(new Blob([serialize()], { type: 'application/json' }), 'patch.json');
  const draft = $('#json-text'), jsonError = $('#json-error');
  $('#revert').onclick = () => { draft.value = serialize(); jsonError.textContent = ''; };
  $('#json').onclick = () => { $('#revert').click(); codec.showModal(); draft.focus(); };
  $('#load').onclick = () => $('#file').click();
  $('#file').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    if (file.size > 65536) { jsonError.textContent = 'Choose a JSON file smaller than 64 KB.'; return; }
    try { draft.value = await file.text(); jsonError.textContent = ''; }
    catch { jsonError.textContent = 'Could not read this file. Try pasting JSON.'; }
  };
  $('#apply-json').onclick = () => {
    try {
      if (draft.value.length > 65536) throw Error('Patch exceeds 64 KB.');
      commit(JSON.parse(draft.value));
      codec.close();
      notice('JSON applied');
    } catch (err) {
      const message = err instanceof SyntaxError ? `Invalid JSON: ${err.message}` : err.message;
      jsonError.textContent = `${message.slice(0, 180)} Patch unchanged.`;
    }
  };
  for (const dialog of [binding, codec]) dialog.querySelector('.close').onclick = () => dialog.close();
  document.addEventListener('keydown', e => {
    if (binding.open || codec.open || e.altKey) return;
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        e.preventDefault();
        if (e.shiftKey || key === 'y') travel(future, past);
        else travel(past, future);
      }
      return;
    }
    if (e.target.matches('input, select') || e.repeat) return;
    if (e.code === 'Space' && !e.target.closest('button, a')) { e.preventDefault(); $('#play').click(); }
    if (e.key === 'f' || (e.key === 'Escape' && document.body.classList.contains('expanded'))) $('#focus').click();
  });
  updateBar();
  rebuild();
  playback(playing);
})();
