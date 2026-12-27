'use strict';

// A bundle of closed parametric filaments. One parameter walks the curve;
// a second offsets each strand's phase and winding across the bundle.
const Filaments = (() => {
  const palettes = {
    Solar: ['#ff4e22', '#ff952c', '#ffcb72', '#ff6c35', '#fb3446'],
    Arctic: ['#414dff', '#3089ff', '#8af8ff', '#2dbbef', '#3460ff'],
    Orchid: ['#663bff', '#ba4bff', '#ffabdf', '#fc4196', '#ae4bff'],
    Jade: ['#0098ae', '#2de7a4', '#e9ff9a', '#5aff83', '#0acab6']
  };
  const tau = 2 * Math.PI;
  const { sin, cos } = Math;
  const samples = Array.from({ length: 280 }, (_, i) => {
    const a = i / 280 * tau;
    return { x: cos(a), y: sin(a), u: cos(a * 2), v: sin(a * 2), z: sin(a * 3), w: cos(a * 3) };
  });
  let seed = 8732;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const dust = Array.from({ length: 1500 }, () => [random(), random(), random(), random()]);

  function render(ctx, width, height, { weave, light }) {
    const { shape, scale, tilt, twist, strands } = weave;
    const colors = palettes[light.palette];
    const stretch = Math.max(1, Math.min(1.62, width / height * 0.91));
    const r = Math.min(width * 0.42 / stretch, height * 0.47) * scale / 100;
    const glow = light.glow / 100;
    ctx.fillStyle = '#090a0d';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(stretch, 1);
    const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.68 * r);
    haze.addColorStop(0, colors[3] + '36');
    haze.addColorStop(0.58, colors[0] + '1e');
    haze.addColorStop(1, colors[4] + '00');
    ctx.globalAlpha = glow;
    ctx.fillStyle = haze;
    ctx.fillRect(-width, -height, 2 * width, 2 * height);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = colors[2];
    for (let i = 0; i < 15 * light.dust; i++) {
      const [a, b, radius, intensity] = dust[i];
      const size = 0.35 + 1.4 * radius ** 6;
      ctx.globalAlpha = 0.14 + intensity ** 3 * 0.62;
      ctx.fillRect(width * 0.5 + (a - 0.5) * r * 5, height * 0.5 + (b - 0.5) * r * 2.7, size, size);
    }
    ctx.translate(width / 2, height / 2);
    ctx.scale(stretch, 1);
    ctx.rotate(tilt * tau / 360);
    ctx.globalCompositeOperation = 'lighter';
    const gradient = ctx.createLinearGradient(-r, -r / 2, r, r / 3);
    colors.forEach((hex, i) => gradient.addColorStop(i / 4, hex));
    ctx.strokeStyle = gradient;
    ctx.lineJoin = 'round';
    const line = Math.max(0.48, Math.min(1.1, r / 320));
    const power = light.intensity / 100 * Math.min(1.25, 0.8 * Math.sqrt(84 / strands));
    for (let i = 0; i < strands; i++) {
      const k = i / (strands - 1) * 2 - 1;
      const b = weave.width / 100 * k;
      const p = b * twist * tau / 360;
      const s = sin(p), c = cos(p);
      const t = cos(b * 2.6), h = sin(b * 2.6);
      ctx.beginPath();
      for (const { x, y, u, v, w, z } of samples) {
        let px, py;
        if (shape === 'Knot') {
          const a = 0.38 + 0.18 * b;
          const d = 0.62 - 0.1 * b + 0.085 * (w * h - z * t);
          px = a * (x * c - y * s) - d * (u * t + v * h * 0.42);
          py = a * (y * c + x * s) + d * (v * t - u * h * 0.42);
        } else if (shape === 'Halo') {
          px = (0.82 + b * 0.22) * x + 0.16 * (w * c + z * s);
          py = (0.48 + b * 0.16) * y + 0.32 * (z * c - w * s) + b * 0.19 * x;
        } else if (shape === 'Wave') {
          px = (0.83 + b * 0.18) * x + 0.09 * (u * t + v * h);
          py = 0.61 * (v * c + u * s) + b * (0.3 * y + 0.17);
        } else {
          px = 0.65 * (x * c - y * s) + (0.35 + b * 0.1) * (w * t + z * h);
          py = 0.65 * (y * c + x * s) - (0.35 + b * 0.1) * (z * t - w * h);
        }
        ctx.lineTo(px * r, py * r);
      }
      ctx.closePath();
      if (glow && i % 4 === 0) {
        ctx.globalAlpha = 0.12 * power * glow;
        ctx.lineWidth = 16 * line;
        ctx.stroke();
      }
      ctx.globalAlpha = power * (0.42 + 0.37 * (0.5 + 0.5 * cos(i * 0.49)) + 0.16 * t);
      ctx.lineWidth = line;
      ctx.stroke();
    }
    ctx.restore();
  }
  return { palettes, render };
})();
