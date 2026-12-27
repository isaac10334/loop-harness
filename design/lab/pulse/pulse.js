(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const root = document.documentElement;
  const activity = byId('activity');
  const neighbors = [...document.querySelectorAll('[data-stable]')];
  const tracks = ['Violet Hour', 'Soft Current', 'Solar Echo'];
  const duration = 5000;
  let track = 0;
  let state = 'idle';
  let started = 0;
  let failAt = Infinity;
  let frame = 0;
  let watchUntil = 0;

  // Only one run clock. Interruptions replace the state, never queue callbacks.
  const states = {
    idle:     ['Run render', 'Ready to render'],
    running:  ['Cancel render', 'Rendering · Press to cancel'],
    canceled: ['Run again', 'Render canceled'],
    failed:   ['Retry', 'WAV encoder failed'],
    success:  ['Run again', 'Render complete'],
  };

  function transition(next, tryFailure = false) {
    state = next;
    activity.dataset.state = state;
    const [action, message] = states[state];
    byId('run').ariaLabel = byId('run').title = action;
    byId('run-label').textContent = action;
    byId('status').textContent = message;
    byId('fail').querySelector('span').textContent = state === 'running' ? 'Fail now' : 'Try failure';
    if (state === 'running') {
      started = performance.now();
      failAt = tryFailure ? 1500 : Infinity;
      progress(0);
    } else if (state === 'idle') {
      progress(0);
    }
    watch();
  }

  function progress(elapsed) {
    const ratio = elapsed / duration;
    const percent = Math.floor(ratio * 100);
    activity.style.setProperty('--progress', ratio);
    byId('scan').style.transform = `translateX(${ratio * 100 / .09}%)`;
    if (byId('preview').ariaValueNow !== String(percent)) {
      byId('preview').ariaValueNow = percent;
      if (state === 'running') byId('run-label').textContent = `${percent}%`;
      byId('elapsed').textContent = `${(elapsed / 1000).toFixed(1)} / 5.0 s`;
    } else if (!ratio && state === 'running') {
      byId('run-label').textContent = '0%';
    }
  }

  function expand(open) {
    activity.dataset.open = open;
    byId('expand').ariaExpanded = open;
    byId('expand').ariaLabel = byId('expand').title = open ? 'Collapse activity' : 'Expand activity';
    byId('details').inert = !open;
    watch();
  }

  byId('run').onclick = () => transition(state === 'running' ? 'canceled' : 'running');
  byId('fail').onclick = () => state === 'running' ? transition('failed') : transition('running', true);
  byId('expand').onclick = () => expand(byId('details').inert);
  neighbors.forEach((button, index) => {
    button.onclick = () => {
      track = (track + tracks.length + (index ? 1 : -1)) % tracks.length;
      byId('song').textContent = tracks[track];
      byId('file').textContent = `${tracks[track]}.wav`;
      transition('idle');
      drawSpectrum(track);
    };
  });
  document.addEventListener('keydown', event => {
    root.toggleAttribute('data-keyboard', true);
    if (event.key !== 'Escape' || event.repeat) return;
    if (!byId('details').inert) expand(false);
    else if (state === 'running') transition('canceled');
  });
  document.addEventListener('pointerdown', () => root.removeAttribute('data-keyboard'));
  document.querySelector('.modes').onchange = event => {
    root.dataset.motion = event.target.value;
    watch();
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function syncMotion() {
    byId('mode-title').textContent = reduced.matches ? 'Reduced motion' : 'Motion';
  }
  reduced.onchange = syncMotion;
  syncMotion();

  // Compare the actual four edges of each neighbor to its rest geometry in
  // document coordinates. Count shifts even on frames with recent user input.
  const shift = byId('shift');
  const transport = byId('transport');
  const history = Array(89).fill(0);
  let baseline;
  let peak = 0;
  let faultUntil = 0;
  let nextPoint = 0;
  let bucket = 0;

  function edges() {
    return neighbors.flatMap(button => {
      const {left, right, top, bottom} = button.getBoundingClientRect();
      return [left + scrollX, right + scrollX, top + scrollY, bottom + scrollY];
    });
  }

  function sample(now) {
    const delta = Math.max(...edges().map((v, i) => Math.abs(v - baseline[i])));
    if (delta > peak) {
      peak = delta;
      shift.dataset.peak = peak;
      byId('peak').textContent = peak.toFixed(2);
      if (!shift.hasAttribute('data-detected')) {
        shift.setAttribute('data-detected', '');
        byId('verdict').textContent = 'Shift detected';
      }
    }
    if (Number(shift.dataset.now) !== delta) {
      shift.dataset.now = delta;
      byId('now').textContent = `${delta.toFixed(2)} px now`;
    }
    bucket = Math.max(bucket, delta);
    if (now < nextPoint) return;
    nextPoint = now + 32;
    history.shift();
    history.push(bucket);
    bucket = 0;
    const scale = 32 / Math.max(8, ...history);
    byId('trace').setAttribute('d', 'M' + history.map((v,i) => `${i * 2} ${38 - v * scale}`).join('L'));
    byId('tip').setAttribute('cy', 38 - history.at(-1) * scale);
  }

  function reset() {
    transport.removeAttribute('data-fault');
    baseline = edges();
    faultUntil = peak = bucket = nextPoint = 0;
    history.fill(0);
    shift.removeAttribute('data-detected');
    shift.dataset.peak = 0;
    byId('peak').textContent = '0.00';
    byId('verdict').textContent = 'Stable';
    sample(performance.now());
  }

  byId('reset').onclick = reset;
  byId('glitch').onclick = () => {
    transport.setAttribute('data-fault', '');
    faultUntil = performance.now() + 520;
    watch();
  };

  // Read geometry every frame of each animation, including the settling tail.
  // When at rest, keep the last trace on screen and stop the frame loop.
  function watch() {
    watchUntil = performance.now() + 920;
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    sample(now);
    if (faultUntil && now >= faultUntil) {
      transport.removeAttribute('data-fault');
      faultUntil = 0;
      watch();
    }
    if (state === 'running') {
      const elapsed = Math.max(0, Math.min(now - started, duration, failAt));
      progress(elapsed);
      if (elapsed >= failAt) transition('failed');
      else if (elapsed >= duration) transition('success');
    }
    frame = state === 'running' || now < watchUntil ? requestAnimationFrame(tick) : 0;
  }

  function layout() {
    reset();
    drawSpectrum(track);
  }
  layout();
  window.addEventListener('resize', layout);
})();
