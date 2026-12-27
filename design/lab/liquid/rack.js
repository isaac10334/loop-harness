(() => {
  const el = id => document.getElementById(id);
  const root = document.documentElement;
  const deck = el('deck');
  const stage = document.querySelector('.stage');
  const ranges = [...document.querySelectorAll('input[type=range]')];
  const presets = [...document.querySelectorAll('[data-level]')];
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const settings = {};
  const transitions = new Set();
  let glass, pointer, drag, audio, phrase, playing;
  let dirty = true;
  const order = () => [...deck.children];
  const invalidate = () => { dirty = true; };

  const original = cues.map(([name, pitch, , duration, hue], id) => {
    const card = el('cue').content.firstElementChild.cloneNode(true);
    card.dataset.id = id;
    card.dataset.hue = hue / 360;
    card.style.setProperty('--cue', `hsl(${hue} 100% 73%)`);
    card.querySelector('strong').textContent = name;
    card.querySelector('.note').textContent = pitch;
    card.querySelector('.duration').textContent = `${duration.toFixed(1)} s`;
    drawCue(card.querySelector('canvas'), id, hue);
    deck.append(card);
    return card;
  });

  function updateSettings(preset = false) {
    if (preset) {
      const t = el('intensity').valueAsNumber / 100;
      el('merge').value = Math.round(2 + 58 * t ** 1.8);
      el('refraction').value = Math.round(2 + 45 * t ** 1.5);
      el('dispersion').value = Math.round(64 * t ** 2);
      el('bloom').value = Math.round(180 * t ** 2);
    }
    for (const input of ranges) {
      const value = settings[input.id] = input.valueAsNumber;
      input.previousElementSibling.textContent = value + input.dataset.unit;
      input.setAttribute('aria-valuetext', value + input.dataset.unit);
      input.style.setProperty('--fill', `${(value - input.min) * 100 / (input.max - input.min)}%`);
    }
    if (preset) for (const button of presets) button.setAttribute('aria-pressed', button.dataset.level === el('intensity').value);
    root.style.setProperty('--gap', `${settings.gap}px`);
    invalidate();
  }
  function motion() {
    root.toggleAttribute('data-reduced', el('reduce').checked);
    if (el('reduce').checked) for (const animation of transitions) animation.cancel();
    invalidate();
  }
  function preferences() {
    el('reduce').checked = systemMotion.matches;
    motion();
  }
  function defaults() {
    el('intensity').value = el('intensity').defaultValue;
    el('gap').value = el('gap').defaultValue;
    preferences();
    updateSettings(true);
  }
  ranges.forEach(input => input.oninput = () => {
    if (input.id !== 'gap') for (const button of presets) button.setAttribute('aria-pressed', 'false');
    updateSettings(input.id === 'intensity');
  });
  presets.forEach(button => button.onclick = () => {
    el('intensity').value = button.dataset.level;
    updateSettings(true);
  });
  el('defaults').onclick = defaults;
  el('reduce').onchange = motion;
  systemMotion.addEventListener('change', preferences);
  defaults();

  function showPlaying(current) {
    if (current === playing) return;
    playing = current;
    for (const card of original) {
      card.setAttribute('aria-pressed', card === current);
      card.querySelector('.audition use').setAttribute('href', card === current ? '#stop' : '#play');
    }
    el('listen').setAttribute('aria-pressed', !!current);
    el('listen').querySelector('span').textContent = current ? 'Stop' : 'Play all';
    el('listen').querySelector('use').setAttribute('href', current ? '#stop' : '#play');
    invalidate();
  }
  function stop() {
    phrase?.stop();
    phrase = null;
    showPlaying(null);
  }
  function audition(card) {
    const toggleOff = phrase && (!card || playing === card);
    stop();
    if (toggleOff) return;
    try {
      audio ??= new AudioContext();
      audio.resume().catch(() => { stop(); el('audio-error').hidden = false; });
      phrase = playChimes(audio, card ? [card] : order());
      el('audio-error').hidden = true;
      showPlaying(phrase.current());
    } catch {
      el('audio-error').hidden = false;
    }
  }
  el('listen').onclick = () => audition();
  deck.onclick = event => {
    const card = event.target.closest('.cue');
    if (card && !drag) audition(card);
  };

  // Rebase transforms at their current visual positions, even if a second
  // reorder interrupts the first. Real DOM order stays equal to play order.
  function arrange(next, animate = false) {
    const before = next.map(card => card.getBoundingClientRect());
    const focused = document.activeElement;
    for (const animation of transitions) animation.cancel();
    for (const card of next) card.style.transform = '';
    deck.append(...next);
    if (next.includes(focused)) focused.focus({ preventScroll: true });
    const after = next.map(card => card.getBoundingClientRect());
    next.forEach((card, i) => {
      card.querySelector('.position').textContent = String(i + 1).padStart(2, '0');
      if (!animate || el('reduce').checked || drag?.card === card) return;
      const x = before[i].x - after[i].x, y = before[i].y - after[i].y;
      if (!x && !y) return;
      const transition = card.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], {
        duration: 285, easing: 'cubic-bezier(.28,.78,.15,1)',
      });
      transitions.add(transition);
      transition.onfinish = transition.oncancel = () => {
        transitions.delete(transition);
        invalidate();
      };
    });
    el('restore').disabled = next.every((card, i) => original[i] === card);
    invalidate();
  }
  const announce = message => { el('announcement').textContent = message; };
  function move(card, to, animate) {
    const next = order().filter(item => item !== card);
    next.splice(to, 0, card);
    arrange(next, animate);
    announce(`${cues[card.dataset.id][0]} moved to position ${to + 1} of ${next.length}.`);
  }
  el('mix').onclick = event => {
    stop();
    const next = order();
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * i);
      [next[i], next[j]] = [next[j], next[i]];
    }
    arrange(next, !!event.detail);
    announce('Cue order shuffled.');
  };
  el('restore').onclick = event => {
    stop();
    arrange(original, !!event.detail);
    announce('Original order restored.');
  };
  deck.onkeydown = event => {
    const columns = getComputedStyle(deck).gridTemplateColumns.split(' ').length;
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
    if (!delta || drag) return;
    event.preventDefault();
    const to = order().indexOf(event.target) + delta;
    if (to >= 0 && to < original.length) {
      stop();
      move(event.target, to, false);
      event.target.scrollIntoView({ block: 'nearest' });
    }
  };
  arrange(original);

  deck.onpointerdown = event => {
    const card = event.target.closest('.cue');
    if (!card || drag || !event.isPrimary || event.button !== 0) return;
    if (event.pointerType === 'touch' && !event.target.closest('.cue-top svg') && matchMedia('(max-width: 665px)').matches) return;
    const { left, top } = card.getBoundingClientRect();
    drag = { card, id: event.pointerId, x: event.clientX, y: event.clientY, left, top, saved: order() };
    card.setPointerCapture(drag.id);
  };
  deck.onpointermove = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const { card, x, y, left, top } = drag;
    const dx = event.clientX - x, dy = event.clientY - y;
    if (!drag.moving) {
      if (Math.hypot(dx, dy) < 6) return;
      stop();
      drag.moving = true;
      deck.setPointerCapture(drag.id);
      card.classList.add('held');
      deck.classList.add('dragging');
      arrange(order());
      drag.slots = order().map(item => item.getBoundingClientRect());
    }
    const slots = drag.slots;
    const distances = slots.map(slot => Math.hypot(left + dx - slot.left, top + dy - slot.top));
    const to = distances.indexOf(Math.min(...distances));
    if (order()[to] !== card) move(card, to, true);
    const box = stage.getBoundingClientRect();
    const tx = Math.max(box.left + 5, Math.min(box.right - slots[to].width - 5, left + dx));
    const ty = Math.max(box.top + 5, Math.min(box.bottom - slots[to].height - 5, top + dy));
    card.style.transform = `translate(${tx - slots[to].left}px,${ty - slots[to].top}px)`;
    invalidate();
  };
  function drop(cancel = false) {
    if (!drag) return;
    const { card, moving, saved } = drag;
    drag = null;
    if (!moving) return;
    card.classList.remove('held');
    deck.classList.remove('dragging');
    arrange(cancel ? saved : order(), !cancel);
    if (cancel) announce('Reorder canceled.');
  }
  deck.onpointerup = event => { if (drag?.id === event.pointerId) drop(); };
  deck.onpointercancel = event => { if (drag?.id === event.pointerId) drop(true); };
  deck.onlostpointercapture = event => { if (event.target === deck && drag?.id === event.pointerId) drop(true); };
  window.addEventListener('blur', () => drop(true));
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') { drop(true); stop(); }
  });
  stage.onpointermove = event => {
    if (el('reduce').checked) return;
    pointer = { x: event.clientX, y: event.clientY };
    invalidate();
  };
  stage.onpointerleave = () => { pointer = null; invalidate(); };
  new ResizeObserver(() => { drop(true); invalidate(); }).observe(stage);

  function fallback(reason, error) {
    if (error) console.warn('Liquid Layout:', error);
    glass = null;
    root.dataset.renderer = 'fallback';
    el('engine').textContent = 'CSS fallback';
    el('notice').hidden = false;
    el('shader').disabled = true;
    el('notice').textContent = reason;
  }
  if (!window.makeGlass) {
    fallback('Shader bundle missing. Run in design/lab/liquid, then reload:');
    const code = document.createElement('code');
    code.textContent = 'npm ci --ignore-scripts && npm run build';
    el('notice').append(code);
  } else if (!navigator.gpu) fallback('WebGPU unavailable. Open in Edge with graphics acceleration enabled.');
  else {
    const fail = error => fallback('WebGPU stopped or could not start. Check graphics acceleration and reload.', error);
    window.makeGlass(el('glass'), fail).then(renderer => {
      if (!renderer) return;
      glass = renderer;
      el('engine').textContent = 'vgpu / WebGPU';
      el('shader').disabled = false;
      root.dataset.renderer = 'gpu';
      invalidate();
    }).catch(fail);
  }

  // Sample browser cadence, not GPU execution time. Static cards submit no
  // frames while idle; short-lived layout transitions get one final redraw.
  let last, sample, count = 0;
  function tick(now) {
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (!sample || !root.dataset.renderer) sample = now;
    else count++;
    if (count && now - sample >= 750) {
      const interval = (now - sample) / count;
      el('timing').textContent = `${interval.toFixed(1)} ms　${Math.round(1000 / interval)} fps`;
      sample = now;
      count = 0;
    }
    if (phrase) {
      const cue = phrase.current();
      if (cue) showPlaying(cue); else stop();
    }
    if (glass && (dirty || transitions.size || drag?.moving)) {
      glass.draw(original, pointer, settings, Math.min(dt, .05), el('reduce').checked);
      dirty = false;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    count = sample = last = 0;
    invalidate();
  });
  window.addEventListener('pagehide', event => {
    stop();
    if (!event.persisted) { glass?.dispose(); audio?.close(); }
  });
})();
