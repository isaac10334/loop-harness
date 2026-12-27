// Original still artwork: one family of phase-offset strands per stereo channel.
// Paint on track or size changes only; playback moves a separate playhead.
function drawSpectrum(track) {
  const palettes = [
    ['#2675ff', '#33d8ff', '#7074ff', '#c87aff', '#fa59d0', '#ff7761', '#ffca87'],
    ['#349ea6', '#5afbad', '#56dcd5', '#99b1ff', '#8291ff', '#b764ff', '#ff9cd9'],
    ['#ec5082', '#ff8162', '#f490ce', '#cb61fa', '#9452ef', '#5b75ff', '#6febff'],
  ];
  const colors = palettes[track];
  let seed = 21056 + track;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const wave = (x) => Math.sin(x * 2 * Math.PI);
  const bell = (x) => Math.exp(-x * x);

  function surface(id) {
    const canvas = document.getElementById(id);
    const ctx = canvas.getContext('2d');
    const {width, height} = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);
    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    ctx.fillStyle = ctx.strokeStyle = gradient;
    return {ctx, width, height};
  }

  const {ctx, width, height} = surface('spectrum');
  const narrow = Math.max(0, Math.min(1, (840 - width) / 440));
  ctx.translate(0, height / 2);
  ctx.globalCompositeOperation = 'lighter';
  const amplitude = height * (.295 + .045 * narrow);
  for (const sign of [-1, 1]) {
    const phase = (sign < 0 ? .06 : .52) + track * .065;
    const crest = .56 + .1 * narrow;
    const step = Math.max(1, width / 1100);
    const nodes = [];
    for (let x = 0; x <= width / 2 + step; x += step) {
      const t = x * 2 / width;
      const a = amplitude * (bell((t - crest) * 4.5) + .3 * bell((t - .84) * 8));
      nodes.push({
        x: width / 2 + sign * x,
        a,
        body: t * (1.45 - .26 * narrow) + phase,
        fold: t * 3.2 + phase,
      });
    }
    const strand = ({a,body,fold}, z) => a * (
      .79 * wave(body + z * .62) + .27 * wave(fold - z * .48) + .17 * wave(body * 2 - z * 1.2)
    );

    // A translucent bed, then luminous contour lines and loose grains.
    for (let i = 0; i < 104; i++) {
      const z = i / 103;
      ctx.globalAlpha = i % 5 === 0 ? .23 : .09;
      ctx.lineWidth = i % 5 === 0 ? 1 : .65;
      ctx.beginPath();
      for (const node of nodes) ctx.lineTo(node.x, strand(node, z));
      ctx.stroke();
    }
    for (const node of nodes) {
      for (let j = 0; j < 46; j++) {
        const d = random() - .5;
        const y = strand(node, random()) + node.a * d * d * d * 5;
        const size = .5 + random() * 1.15;
        ctx.globalAlpha = .08 + random() * .54;
        ctx.fillRect(node.x + random() * step, y, size, size);
      }
    }
  }

  const mini = surface('peaks');
  mini.ctx.lineWidth = 2.4;
  mini.ctx.lineCap = 'round';
  mini.ctx.beginPath();
  for (let i = 0; i < mini.width; i += 4.5) {
    const t = i / mini.width;
    const h = 2 + (3 + 10 * Math.abs(wave(2.3 * t + .2 * track)) + 3 * wave(6 * t)) * (.12 + .88 * random());
    mini.ctx.moveTo(i, 19 - h);
    mini.ctx.lineTo(i, 19 + h);
  }
  mini.ctx.stroke();
}
