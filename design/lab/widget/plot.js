// Each strand is the sum of three rotating arms. The outer two turn at
// opposite offsets from the carrier so changing the ratio keeps a closed loop.
const loomPlot = (() => {
  const tau = Math.PI * 2;
  const palettes = {
    Flare: ['#5753ff', '#b550ff', '#ff2474', '#ff582b', '#ffc044', '#fff7bd'],
    Pool: ['#5925e8', '#3040fd', '#0094ff', '#00ffec', '#59ffba', '#f2ffee'],
    Lime: ['#078c7b', '#33d776', '#adff3c', '#f0ff80', '#ffbe39', '#ffa64a'],
    Iris: ['#fe4161', '#ff5dbe', '#f082ff', '#c49fff', '#7fb1ff', '#adfdff']
  };
  const plot = document.querySelector('#plot');
  const field = plot.parentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const dials = Array.from(document.querySelectorAll('.dial input'));
  const [twist, spread, rate] = dials;
  const play = document.querySelector('#play');
  const signal = document.querySelector('#signal');
  let pattern, frame, time = 0, last = 0, live = !motion.matches;

  function draw(canvas, { petals, threads, palette }) {
    const ctx = canvas.getContext('2d');
    const { width: w, height: h } = canvas;
    const size = Math.min(h, w);
    const sx = Math.min(w * 0.425, h * 0.7), sy = size * 0.42;
    const bend = twist.value / 100, width = spread.value / 100;
    const drift = time * 0.22 + 0.16 * Math.sin(time);
    const steps = petals * (canvas === plot ? 48 : 20);
    const colors = ctx.createLinearGradient(-sx * 0.8, sy * 0.7, sx * 0.8, -sy * 0.7);
    palettes[palette].forEach((color, i, list) => colors.addColorStop(i / (list.length - 1), color));
    ctx.setTransform(1, 0, 0, 1, w / 2, h / 2);
    ctx.clearRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = colors;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = Math.max(0.75, size / 490);
    for (let i = 0; i < threads; i++) {
      const u = i / (threads - 1) * 2 - 1;
      const phase = time * 0.6 + u * (0.3 + width * 2.5);
      const weight = 0.35 + 0.13 * Math.cos(phase);
      const shear = u * (bend * 1.2 - 0.32) + drift;
      ctx.globalAlpha = (canvas === plot ? 0.64 : 0.33) * (0.75 + 0.25 * Math.cos(phase * 2));
      ctx.beginPath();
      for (let k = 0; k < steps; k++) {
        const a = k * tau / steps + shear;
        const b = a + k * tau * petals / steps + phase;
        const c = a - k * tau * petals / steps + phase * 0.7;
        const x = 0.5 * Math.cos(a) + weight * Math.cos(b) + 0.11 * Math.cos(c);
        const y = 0.5 * Math.sin(a) + weight * Math.sin(b) + 0.11 * Math.sin(c);
        ctx.lineTo(sx * x, sy * y);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  function paint() {
    draw(plot, pattern);
    const points = Array.from({length: 73}, (_, x) => `${x},${10 + (3 + spread.value * 0.05) * Math.sin(x * pattern.petals / 20 + time)}`);
    signal.setAttribute('d', 'M' + points.join(' '));
  }
  function tick(now) {
    if (now - last >= 1000 / 32) {
      time += Math.min(now - last, 64) * rate.value / 68000;
      last = now;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }
  function transport(on) {
    live = on;
    play.title = live ? 'Pause' : 'Play';
    play.setAttribute('aria-label', play.title);
    play.querySelector('path').setAttribute('d', live ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 3v18l15-9z');
    document.querySelector('#state').textContent = live ? 'Live' : 'Still';
    field.classList.toggle('still', !live);
    cancelAnimationFrame(frame);
    if (live && !document.hidden) frame = requestAnimationFrame(tick);
  }
  play.onclick = () => transport(!live);
  document.addEventListener('visibilitychange', () => transport(live));
  motion.onchange = () => transport(!motion.matches);
  transport(live);

  function update() {
    for (const dial of dials) {
      dial.parentElement.style.setProperty('--turn', `${dial.value * 2.7}deg`);
      const text = dial === rate ? `${(dial.value / 32).toFixed(2)}×` : `${dial.value}%`;
      dial.setAttribute('aria-valuetext', text);
      dial.parentElement.querySelector('output').value = text;
    }
    if (pattern) paint();
  }
  for (const surface of [plot, ...dials]) {
    surface.oninput = update;
    surface.onpointerdown = start => {
      if (start.button || !start.isPrimary) return;
      start.preventDefault();
      surface.focus({ preventScroll: true });
      surface.setPointerCapture(start.pointerId);
      const initial = +surface.value, x = +twist.value, y = +spread.value;
      surface.onpointermove = e => {
        if (!surface.hasPointerCapture(e.pointerId)) return;
        const dx = e.clientX - start.clientX, dy = start.clientY - e.clientY;
        if (surface === plot) {
          twist.value = x + dx * 180 / plot.clientWidth;
          spread.value = y + dy * 180 / plot.clientHeight;
        } else surface.value = initial + (dx + dy) / (e.shiftKey ? 6 : 1.5);
        update();
      };
    };
  }
  document.querySelector('#save').onclick = () => {
    const out = document.createElement('canvas');
    out.width = plot.width;
    out.height = plot.height;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#090910';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(plot, 0, 0);
    const link = document.createElement('a');
    link.download = `loom-${pattern.id}.png`;
    link.href = out.toDataURL();
    link.click();
  };
  new ResizeObserver(() => {
    const ratio = Math.min(2, devicePixelRatio);
    plot.width = Math.round(plot.clientWidth * ratio);
    plot.height = Math.round(plot.clientHeight * ratio);
    if (pattern) paint();
  }).observe(field);
  return {
    palettes, draw,
    show(next) {
      pattern = next;
      document.querySelector('#pattern').textContent = `${pattern.petals} petals · ${pattern.threads} threads`;
      update();
    }
  };
})();
