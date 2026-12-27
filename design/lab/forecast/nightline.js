// Nightline: an original, seeded cut-paper panorama. Draw the still once per
// scene change; the only continuous paint is a separate precipitation layer.
function nightline(canvas, weatherCanvas, stage) {
  const c = canvas.getContext('2d', { alpha: false });
  const fx = weatherCanvas.getContext('2d');
  const skies = {
    rain:  ['#142547', '#394876', '#656b96', '#d9868c', '#ffbd8c', '#ef9281'],
    snow:  ['#14253e', '#334f72', '#6285a4', '#9fb9cd', '#efd8d0', '#9a9fb9'],
    clear: ['#2b2355', '#63518d', '#b06693', '#ff9771', '#ffdf8e', '#f59268']
  };
  let width, height, track, scale, space, seed, drops, raf, last = 0;
  let weather = 'rain', view = 'original', paused = false;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const between = (low, high) => low + (high - low) * random();

  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function gradient(top, bottom, ...colors) {
    const g = c.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function disc(x, y, radius, color) {
    c.beginPath();
    c.arc(x, y, radius, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
  }
  function glow(x, y, radius, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    rect(x - radius, y - radius, radius * 2, radius * 2, g);
  }
  function line(x, y, a, b, weight, color) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.lineWidth = weight;
    c.strokeStyle = color;
    c.stroke();
  }
  function polygon(points, color) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.fillStyle = color;
    c.fill();
  }
  function sky() {
    const colors = skies[weather];
    const horizon = track - space * .23;
    const upper = horizon - space * .3;
    rect(0, 0, width, height, gradient(0, upper, ...colors.slice(0, 3)));
    rect(0, upper, width, height - upper, gradient(upper, horizon + .1 * space, ...colors.slice(2)));
    const x = width * .235, y = horizon - space * .075;
    const radius = Math.min(space * .135, width * .052);
    glow(x, y, radius * 5.5, weather === 'snow' ? '#e3f9ff55' : '#ff994599');
    disc(x, y, radius, weather === 'snow' ? '#fffcf1c9' : '#ffe0ad');
    glow(x, y, radius * 2.5, '#fff4aa5c');
    seed = 152;
    // Parallel torn edges let a little of the low sun through the cloud banks.
    c.globalAlpha = weather === 'clear' ? .34 : .8;
    for (let i = 0; i < 75; i++) {
      const cx = random() * width;
      const cy = horizon - between(.015, .99) * space;
      const w = between(32, 420) * scale, h = between(1, 20) * scale;
      const cloud = [cx - w / 2, cy];
      for (let j = 1; j < 30; j++) {
        const t = j / 30;
        cloud.push(cx + w * (t - .5), cy - Math.sin(t * Math.PI) * h * between(.45, 1));
      }
      cloud.push(cx + w / 2, cy);
      const nearSun = cy > horizon - space * .21;
      polygon(cloud, nearSun ? '#713f7655' : '#222e593d');
      rect(cx - w * .37, cy, w * .72, h * .08, nearSun ? '#ffdfb57f' : '#f2c9e315');
    }
    c.globalAlpha = 1;
    for (let layer = 0; layer < 3; layer++) {
      let noise = 0;
      const ridge = [0, track];
      for (let i = 0; i <= width + 3; i += 3) {
        noise = noise * .95 + between(-2, 2);
        const slope = .5 + Math.sin(i / width * 8 + layer) * .19 + Math.sin(i / width * 21 - layer * 2) * .15;
        ridge.push(i, horizon + space * (.05 * layer - slope * .16) + noise * scale);
      }
      ridge.push(width, track);
      polygon(ridge, ['#6d598271', '#49487c88', '#423e68b2'][layer]);
    }
  }

  function city() {
    seed = 9857;
    for (let depth = 0; depth < 3; depth++) {
      let x = -10;
      while (x < width) {
        const breadth = between(9, 33) * (1 + depth * .66) * scale;
        const edge = Math.abs(2 * x / width - 1);
        const top = track - between(.05, .25) * space + depth * 20 * scale - edge ** 4 * between(12, 122) * scale;
        const dark = ['#595580', '#403d67', '#282948'][depth];
        rect(x, top, breadth + .5, track - top + 120, dark);
        rect(x, top, breadth * .21, track - top, '#ef93a537');
        rect(x + 3, top - 5 * scale, breadth * .42, 6 * scale, dark);
        if (random() < .38) {
          const a = x + breadth * .25;
          const m = top - between(12, 37) * scale;
          line(a, m, a, top, 1, dark);
          line(a - 4, m + 4, a + 5, m + 4, 1, dark);
          if (random() < .4) disc(a, m, 1.2, '#ff9983');
        }
        for (let row = top + 5; row < track; row += (depth + 5) * scale) {
          for (let col = x + 2; col < x + breadth - 5; col += 6 * scale) {
            if (random() < .27) rect(col, row, 3.6 * scale, 1.9 * scale, random() < .52 ? '#ffd7a7d7' : '#d1e8ff92');
          }
        }
        x += breadth;
      }
      rect(0, track - space * .49, width, space * .49, gradient(track - space * .48, track, '#f3ab9600', '#f3ab9645'));
    }
  }

  function river() {
    seed = 127;
    const y = track + 60 * scale;
    rect(0, y, width, height - y, gradient(y, height, '#5b557d', '#292b52', '#15182d'));
    for (let i = 0; i < width / 20; i++) {
      const x = random() * width, length = between(50, 310);
      const color = ['#ffbd83', '#efe1bc', '#9abade', '#ef7e83'][i % 4];
      for (let j = 0; j < 28; j++) {
        const f = random();
        c.globalAlpha = between(.1, .65) * (1 - f);
        rect(x + between(-6, 6), y + f * length, between(3, 14), between(1, 3), color);
      }
    }
    c.globalAlpha = 1;
    for (let i = 0; i < width; i++) rect(random() * width, between(y, height), between(2, 60), random() * 2, '#17183250');
  }

  function bridge() {
    c.save();
    c.translate(width / 2, track);
    c.scale(scale, scale);
    const half = width / (2 * scale), ink = '#13172f';
    for (let x = -half; x < half; x += 42) {
      rect(x, -14, 1.8, 16, ink);
      line(x, 4, x + 22, 33, 5, ink);
      line(x + 22, 33, x + 42, 4, 5, ink);
    }
    for (const y of [-14, -8, -3]) rect(-half, y, half * 2, 1, '#23233f');
    for (let x = -half + 158; x < half; x += 338) {
      polygon([x-47, 32, x+47, 32, x+18, 65, x+17, 510, x-18, 510, x-18, 63], ink);
      rect(x - 20, 61, 5, 350, '#262749');
      rect(x - 35, 45, 66, 7, '#292743');
    }
    rect(-half, 0, half * 2, 12, ink);
    rect(-half, 12, half * 2, 2, '#393550');
    rect(-half, 31, half * 2, 13, ink);
    rect(-half, 31, half * 2, 2, '#4e4161');
    rect(-half, 0, half * 2, 2, weather === 'snow' ? '#edfaff' : '#b77878');
    c.restore();
  }

  function wire(x1, y1, x2, y2, sag, weight, color) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2);
    c.lineWidth = weight;
    c.strokeStyle = color;
    c.stroke();
  }
  function catenary() {
    const ink = '#23223eee', y = track - 99 * scale;
    const left = width * .115, right = width * .868;
    for (const x of [left, right]) {
      rect(x, y - 69 * scale, 5 * scale, track - y + 69 * scale, ink);
      rect(x - 6 * scale, y - 45 * scale, 64 * scale, 3 * scale, ink);
      line(x, y - 4 * scale, x + 54 * scale, y - 45 * scale, 2, ink);
      line(x, y - 67 * scale, x + 52 * scale, y - 44 * scale, 1.5, ink);
      rect(x + 38 * scale, y - 45 * scale, 2, 46 * scale, ink);
      for (let i = 0; i < 4; i++) rect(x + 35 * scale, y - (42 - i * 4) * scale, 8 * scale, 2, ink);
    }
    const a = left + 39 * scale, b = right + 39 * scale;
    wire(-8, y - 13, a, y - 33 * scale, 9, 1.2, ink);
    wire(a, y - 33 * scale, b, y - 33 * scale, 45 * scale, 1.3, ink);
    wire(b, y - 33 * scale, width + 8, y - 18, 12, 1.3, ink);
    for (let i = 1; i < 9; i++) {
      const t = i / 9, x = a + (b - a) * t;
      line(x, y, x, y + (-33 + 90 * t * (1 - t)) * scale, .8, ink);
    }
    rect(0, y, width, 1.4, ink);
  }

  function car(index, count) {
    const gold = view === 'mira', neon = view === 'ren';
    const ink = '#151932', light = neon ? '#aaffff' : '#ffeaac';
    const front = index === count - 1, rear = !index;
    // Bogies, couplers, rooftop vents and overhead pickup.
    rect(-5, -24, 269, 9, ink);
    rect(53, -14, 146, 9, '#20203a');
    for (const x of [19, 42, 207, 231]) disc(x, -7, 7, '#0d132a');
    for (const x of [29, 164]) {
      rect(x, -77, 61, 9, '#313047');
      rect(x, -77, 61, 1.5, '#c29490');
      for (let i = 4; i < 58; i += 4) rect(x + i, -75, 2, 4, ink);
    }
    if (index === 1) {
      line(118, -70, 146, -85, 3, ink);
      line(146, -85, 120, -99, 2, ink);
      rect(105, -100, 29, 2, ink);
    }
    c.beginPath();
    c.roundRect(0, -70, 254, 58, [rear ? 10 : 4, front ? 11 : 4, 4, 4]);
    c.fillStyle = gradient(-70, -12, ...(gold ? ['#fff0b1', '#f79437', '#ffb638'] : ['#6f6581', '#293050', '#363957']));
    c.fill();
    rect(4, -67, 246, 2.5, gold ? '#ffd07a' : '#ac8393');
    rect(1, -60, 252, 29, '#1d243d');
    rect(1, -29, 252, 4, gold ? '#c4502b' : '#da644e');
    rect(1, -16, 252, 3, gold ? '#934a38' : '#22253d');
    for (const door of [21, 111, 201]) {
      rect(door, -61, 28, 47, gold ? '#c7752f' : '#48435f');
      rect(door + 13, -61, 1.5, 47, ink);
      rect(door + 2, -55, 9, 20, '#ffcd85');
      rect(door + 16, -55, 9, 20, '#ffcf94');
      rect(door + 1, -29, 26, 4, gold ? '#b0412e' : '#ad564c');
      rect(door + 9, -65, 11, 2, '#ffce91');
    }
    for (const x of [5, 54, 82, 144, 172, 235]) {
      const w = x === 5 || x > 200 ? 11 : 23;
      rect(x, -55, w, 20, gradient(-55, -35, '#fff1c0', '#ffbd70', '#e59771'));
      rect(x, -52, w, 1.5, '#98555988');
      if (random() < .87) {
        const a = x + w * between(.35, .65);
        disc(a, -41, 3.4, '#573d50');
        rect(a - 4, -39, 8, 4, '#573d50');
      }
      if (w > 12) rect(x + 16, -55, 1.5, 20, '#493c51');
      glow(x + w / 2, -45, 27, '#ffc54935');
    }
    if (front || rear) {
      const x = front ? 251 : 2;
      disc(x, -23, 3, front ? light : '#ff6452');
      glow(x, -23, 43, front ? '#ffb659ac' : '#ff33286b');
      if (front) {
        polygon([x,-26,x+120,-12,x+120,3,x,-20], '#ffe39628');
        glow(x, -23, 18, '#fff7b6fa');
      }
    }
    if (weather === 'snow') rect(7, -71, 239, 3, '#f7f2ff');
    if (neon) {
      for (const y of [-65, -22]) {
        rect(0, y - 13, 254, 28, gradient(y - 13, y + 15, '#23eaff00', '#00f2ffa6', '#23eaff00'));
        rect(1, y, 252, 3, light);
      }
      rect(0, -12, 254, 17, gradient(-12, 5, '#006bad00', '#48f7ffaf'));
      rect(0, 3, 254, 22, gradient(3, 25, '#00e6ff52', '#60ecff00'));
    }
    if (!front) rect(254, -63, 6, 44, ink);
  }

  function utilityPole(ink) {
    const x = width * .063, y = Math.max(80, track - space * 1.18);
    rect(x - 5 * scale, y, 12 * scale, height, ink);
    for (const offset of [18, 51]) {
      rect(x - 41 * scale, y + offset * scale, 90 * scale, 5 * scale, ink);
      line(x, y + (offset + 29) * scale, x + 37 * scale, y + offset * scale, 3, ink);
      for (let i = -1; i < 2; i++) {
        const px = x + i * 31 * scale;
        rect(px, y + (offset - 12) * scale, 4 * scale, 13 * scale, ink);
        for (let j = 0; j < 3; j++) rect(px - 2 * scale, y + (offset - 11 + j * 3) * scale, 8 * scale, 1.8 * scale, ink);
        wire(-10, y + offset * scale - 57, px, y + (offset - 9) * scale, 20 + i * 15, 1.7, ink);
      }
    }
    for (let i = 0; i < 3; i++) {
      wire(x, y + (10 + i * 18) * scale, width * .45, -100, 80 + i * 36, i ? 1.2 : 2.2, '#131830bb');
    }
  }
  function foreground() {
    const ink = '#11152b';
    seed = 3;
    if (width >= 740) utilityPole(ink);
    const signal = width * .944;
    rect(signal - 4 * scale, track - 116 * scale, 8 * scale, height, ink);
    rect(signal - 17 * scale, track - 148 * scale, 34 * scale, 84 * scale, ink);
    for (let i = 0; i < 3; i++) {
      const lamp = track - (133 - i * 26) * scale;
      disc(signal, lamp, 8 * scale, i ? '#362940' : '#ff806b');
      if (!i) glow(signal, lamp, 35 * scale, '#ff42289f');
    }
    // Reeds and the near bank frame the reflections.
    rect(0, track + 64 * scale, width, height, gradient(track + 64 * scale, height, '#0e122900', '#0e1229a3'));
    for (let i = 0; i < width * .7; i++) {
      const bx = width * random();
      const edge = Math.abs(bx * 2 / width - 1);
      const by = height - (height - track) * (.04 + .37 * edge ** 5);
      const top = by - between(5, 140) * scale;
      const tip = bx + between(-49, 49);
      polygon([bx-3,height,bx,by,tip,top,bx+7,by,bx+12,height], ink);
      if (random() < .2) line(tip, top, tip + (tip - bx) * .25, top - 13 * scale, 3, '#282239');
    }
  }

  function paint() {
    sky();
    city();
    river();
    bridge();
    catenary();
    seed = 599;
    const count = width < 660 ? 2 : 3;
    c.save();
    c.translate(width / 2 - (count * 260 - 6) * scale / 2, track);
    c.scale(scale, scale);
    for (let i = 0; i < count; i++) {
      car(i, count);
      c.translate(260, 0);
    }
    c.restore();
    foreground();
  }

  function precipitation(seconds) {
    fx.clearRect(0, 0, width, height);
    if (weather === 'clear') return;
    const snow = weather === 'snow';
    for (const drop of drops) {
      const speed = snow ? 12 + drop.size * 21 : 290 + drop.size * 250;
      drop.y += seconds * speed;
      drop.x += seconds * (snow ? Math.sin(drop.y / 40 + drop.size * 5) * 17 - 8 : -speed * .19);
      if (drop.y > height + 15) drop.y = -10;
      if (drop.x < -4) drop.x = width + 3;
      if (drop.x > width + 4) drop.x = -3;
      if (snow) {
        fx.fillStyle = '#fff9ea';
        fx.globalAlpha = .32 + drop.size * .36;
        fx.beginPath();
        fx.arc(drop.x, drop.y, drop.size, 0, 2 * Math.PI);
        fx.fill();
      } else {
        const length = 7 + drop.size * 8;
        fx.lineWidth = .42 + drop.size * .29;
        fx.strokeStyle = '#daf0ff';
        fx.globalAlpha = .05 + drop.size * .095;
        fx.beginPath();
        fx.moveTo(drop.x, drop.y);
        fx.lineTo(drop.x - length * .19, drop.y + length);
        fx.stroke();
      }
    }
  }
  function animate(time) {
    if (time - last >= 32) {
      precipitation(Math.min((time - last) / 1000, .067));
      last = time;
    }
    raf = requestAnimationFrame(animate);
  }
  function schedule() {
    cancelAnimationFrame(raf);
    // A frame can run before ResizeObserver has populated the first batch.
    if (drops?.length && !paused && weather !== 'clear' && !document.hidden) raf = requestAnimationFrame(animate);
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    space = stage.clientHeight;
    if (!width || !height || !space) {
      drops = [];
      schedule();
      return;
    }
    track = stage.offsetTop + space * .62;
    scale = Math.min(height / 735, width / (width < 660 ? 640 : 1130), space / 235);
    for (const layer of [canvas, weatherCanvas]) {
      const dpr = layer === canvas ? Math.min(devicePixelRatio, 1.5) : 1;
      layer.width = Math.round(width * dpr);
      layer.height = Math.round(height * dpr);
      layer.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    seed = 112;
    drops = Array.from({ length: Math.min(990, width * height / 1650) }, () => ({
      x: width * random(), y: height * random(), size: between(.4, 1.85)
    }));
    paint();
    precipitation(0);
    schedule();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(stage);
  document.addEventListener('visibilitychange', schedule);
  return {
    setWeather(mode, still) {
      const changed = weather !== mode;
      weather = mode;
      if (drops?.length && changed) {
        paint();
        precipitation(0);
      }
      paused = still;
      schedule();
    },
    preview(agent) {
      view = agent;
      if (drops?.length) paint();
    }
  };
}
