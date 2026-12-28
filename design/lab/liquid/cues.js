// Original Lakeshore chimes and their static line sculptures. The glass behind
// these canvases is the separate VGPU pass, not a canvas filter.
const cues = [
  // Name, pitch, frequency, length, hue, harmonic ratio
  ['Swell',  'D4', 293.66, 1.8, 173, 2],
  ['Halo',   'A4', 440.00, 1.4, 265, 3],
  ['Ember',  'E4', 329.63, 1.2,  15, 2.5],
  ['Ripple', 'G4', 392.00, 1.6, 207, 4],
  ['Pulse',  'B4', 493.88, 1.0, 325, 3.5],
  ['Drift',  'D5', 587.33, 2.0,  44, 2],
];

function drawCue(canvas, index, hue) {
  const g = canvas.getContext('2d');
  const { sin, cos, PI, exp } = Math;
  const tau = PI * 2;
  g.scale(2, 2);
  g.translate(210, 92);
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, 178);
  halo.addColorStop(0, `hsl(${hue} 100% 58% / .18)`);
  halo.addColorStop(1, `hsl(${hue} 100% 48% / 0)`);
  g.save();
  g.scale(1.2, .52);
  g.fillStyle = halo;
  g.fillRect(-180, -180, 360, 360);
  g.restore();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i <= 56; i++) {
    const t = i / 56, offset = t - .5;
    const gradient = g.createLinearGradient(-195, 0, 195, 0);
    for (const p of [0, .3, .6, 1]) {
      const alpha = .32 + .34 * (1 - t) + (i % 7 === 0 ? .2 : 0);
      gradient.addColorStop(p, `hsl(${hue + 40 * (p - t)} 100% ${50 + 14 * sin(p * PI)}% / ${alpha})`);
    }
    g.strokeStyle = gradient;
    g.lineWidth = i % 7 === 0 ? 1.18 : .7;
    g.beginPath();
    for (let j = 0; j <= 240; j++) {
      const u = j / 240, a = u * tau, x = 2 * u - 1;
      const edge = sin(u * PI) ** .86;
      let px = x * 192, py;
      switch (index) {
        case 0: // A twisting sheet, pinched at the edges.
          py = edge * (67 * sin(6.2 * x + 3.4 * offset) + 11 * sin(12 * x - t * 3));
          break;
        case 1: { // A ring with a pleat winding twice around the opening.
          const b = 2 * a + tau * t, r = 112 + 52 * cos(b);
          px = r * cos(a) + 10 * sin(b);
          py = r * .34 * sin(a) + 33 * sin(b) - px * .09;
          break;
        }
        case 2: // Offset peaks, like rows of an equalizer seen from above.
          px = x * 164 + 50 * offset;
          py = 34 + 62 * offset - edge * (60 * exp(-((x - offset * .6) ** 2) * 5) + 24 * cos(22 * x + 5 * t) + 11 * sin(39 * x - 9 * t));
          break;
        case 3: { // A wave spreading across concentric contours.
          const radius = 10 + 168 * t;
          px = radius * cos(a);
          py = .34 * radius * sin(a) - 30 * cos(14 * t - 1) * (1 - t) + 12 * sin(4 * a + 7 * t) * t;
          break;
        }
        case 4:
          px = x * 172 + 28 * cos(a * 3 + tau * t) * edge;
          py = 60 * sin(a * 3 + tau * t) * edge + 20 * sin(9 * x + 2 * t);
          break;
        case 5:
          py = edge * (47 * sin(5.8 * x - 4 * t) + 33 * cos(4.5 * x + 5 * t) - 10 * x);
          break;
      }
      g.lineTo(px, py);
    }
    g.stroke();
  }
}

// Schedule the whole phrase against one audio clock. Stopping fades the
// shared output quickly, including notes that haven't started yet.
function playChimes(audio, cards) {
  const master = audio.createGain();
  master.connect(audio.destination);
  let start = audio.currentTime + .02;
  const sequence = cards.map(card => {
    const [, , hz, length, , overtone] = cues[card.dataset.id];
    const end = start + length;
    for (const [ratio, gain] of [[1, .115], [overtone, .028], [2.005, .016]]) {
      const osc = audio.createOscillator();
      const envelope = audio.createGain();
      osc.frequency.value = hz * ratio;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(gain, start + .035);
      envelope.gain.exponentialRampToValueAtTime(.0001, end);
      osc.connect(envelope).connect(master);
      osc.start(start);
      osc.stop(end);
    }
    start = end;
    return { card, end };
  });
  return {
    current: () => sequence.find(note => note.end > audio.currentTime)?.card,
    stop() {
      master.gain.setTargetAtTime(0, audio.currentTime, .007);
      setTimeout(() => master.disconnect(), 60);
    },
  };
}
