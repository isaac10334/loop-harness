// Orbit Studio · tide gauge. One occupied lattice site per mineral grain.
(() => {
  'use strict';
  const minerals = [0x8d492c, 0xbd6937, 0xd38c49, 0xe6a55c, 0xf7c780, 0xffe1a4, 0x72b9ac];
  const clamp = (n, limit) => Math.max(-limit, Math.min(limit, n));

  window.OrbitSand = host => {
    const panel = host.parentElement;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;
      border-radius:18px;image-rendering:pixelated;box-shadow:inset 0 1px 1px #ffdfaa80,inset 0 -1px 2px #150d0a;
      background:linear-gradient(#2c2626,#50352b 40px,#3c2720 80%,#271d1b)`;
    host.append(canvas);
    const ctx = canvas.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let level = .7, frame = 0, last = 0, disposed = false;
    let cell, cols, rows, occupied, image;
    const grains = [];

    function paint() {
      const pixels = image.data;
      pixels.fill(0);
      for (const g of grains) {
        const i = g.site, p = i * 4;
        const light = !occupied[i - cols] ? 1.22 : occupied[i + cols] === 2 ? .67 : 1;
        pixels[p] = (g.color >> 16) * light;
        pixels[p + 1] = ((g.color >> 8) & 255) * light;
        pixels[p + 2] = (g.color & 255) * light;
        // Keep backlit lettering above the high-water mark readable during throws.
        pixels[p + 3] = Math.min(255, 68 + Math.max(0, g.y * cell - 25) * 15);
      }
      ctx.putImageData(image, 0, 0);
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = last = 0;
    }

    function fill() {
      stop();
      grains.length = 0;
      if (!ctx || disposed || !host.clientWidth || !host.clientHeight) return;
      const w = host.clientWidth, h = host.clientHeight;
      cell = Math.max(1.55, w / 1400, h / 1000);
      cols = canvas.width = Math.ceil(w / cell);
      rows = canvas.height = Math.ceil(h / cell);
      occupied = new Uint8Array(cols * rows).fill(2); // solid exterior and content
      image = ctx.createImageData(cols, rows);
      // Stratified amber, quartz and occasional sea glass. Seed a resting profile,
      // not an animated wave. Only gestures can change it after layout.
      let seed = 726;
      const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
      for (let x = 1; x < cols - 1; x++) {
        const edge = Math.min(x, cols - 1 - x) * cell;
        const corner = 18 - Math.sqrt(324 - Math.max(0, 18 - edge) ** 2);
        const bank = Math.max(0, 1 - edge / 9);
        const depth = 9 + 5 * Math.cos(x * .046) + 3 * Math.sin(x * .11);
        for (let y = rows - 2; y > 0; y--) {
          const top = y * cell, bottom = (rows - 1 - y) * cell;
          if (Math.min(top, bottom) < corner) continue;
          if (edge >= 10 && top >= 40 && bottom >= 10) {
            y = Math.ceil(40 / cell);
            continue;
          }
          const site = y * cols + x;
          occupied[site] = 0;
          const inBed = bottom < 7 + bank * Math.min(90, h * .28);
          if (!inBed && !(edge >= 12 && top < 40 && top >= 40 - depth)) continue;
          const band = Math.sin((top + depth * .6) * .94);
          const tone = Math.floor(1.2 + band + random() * 3.8);
          const color = minerals[random() < .035 ? 6 : tone];
          occupied[site] = 1;
          grains.push({site, y, color, vx:0, vy:0, mass:.6 + random() * .65});
        }
      }
      paint();
    }

    function step() {
      let moving = false;
      // Random traversal removes directional bias. Resolve each cell crossing
      // immediately so two grains cannot merge or tunnel through the window.
      for (let n = grains.length - 1; n >= 0; n--) {
        const j = Math.floor(Math.random() * (n + 1));
        const g = grains[j];
        grains[j] = grains[n];
        grains[n] = g;
        let i = g.site;
        g.vy = Math.min(5, g.vy + .23);
        g.vx *= .94;
        const steps = Math.ceil(Math.max(Math.abs(g.vx), Math.abs(g.vy)));
        for (let s = 0; s < steps; s++) {
          const dx = Math.sign(g.vx);
          if (Math.random() * steps < Math.abs(g.vx)) {
            if (!occupied[i + dx]) i += dx;
            else g.vx *= -.24;
          }
          const dy = Math.sign(g.vy) * cols;
          if (occupied[i + dy]) {
            g.vx *= .66;
            if (dy < 0) { g.vy = 0; break; }
            // A free diagonal over an open shoulder exceeds the repose angle.
            const d = Math.abs(g.vx) > .3 ? dx : Math.random() < .5 ? -1 : 1;
            if (!occupied[i+d] && !occupied[i+cols+d]) i += cols + d;
            else if (!occupied[i-d] && !occupied[i+cols-d]) i += cols - d;
            g.vy = 0;
            break;
          }
          if (Math.random() * steps < Math.abs(g.vy)) i += dy;
        }
        if (Math.abs(g.vx) < .1) g.vx = 0;
        if (i !== g.site) {
          occupied[g.site] = 0;
          occupied[i] = 1;
          g.site = i;
          g.y = Math.floor(i / cols);
          moving = true;
        }
        if (g.vx || g.vy || !occupied[i + cols]) moving = true;
      }
      return moving;
    }

    function tick(now) {
      frame = 0;
      const interval = 1000 / 60;
      if (!last) last = now - interval;
      last = Math.max(last, now - 3 * interval);
      let dirty = false;
      while (now - last >= interval - .01) {
        last += interval;
        dirty = true;
        if (!step()) { paint(); last = 0; return; }
      }
      if (dirty) paint();
      frame = requestAnimationFrame(tick);
    }

    function stir(dx, dy, x, y, radius) {
      if (disposed || reduced.matches || !level || document.hidden) return;
      let touched = false;
      for (const g of grains) {
        const offset = (g.site % cols) * cell - x;
        const reach = radius ? 1 - Math.hypot(offset, g.y * cell - y) / radius : 1;
        if (reach <= 0) continue;
        const force = level * reach / g.mass;
        const spread = radius ? offset * .24 : 0;
        g.vx = clamp(g.vx + (dx + spread) * force, 6);
        g.vy = clamp(g.vy + (dy - Math.abs(dx) * Math.random() * .45) * force, 6);
        touched = true;
      }
      if (touched && !frame) frame = requestAnimationFrame(tick);
    }

    function pointer(e) {
      if (reduced.matches || !level || !grains.length) return;
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * host.clientWidth / rect.width;
      const y = (e.clientY - rect.top) * host.clientHeight / rect.height;
      const radius = e.buttons ? 58 : 35;
      if (x > radius + 10 && x < host.clientWidth - radius - 10 &&
          y > radius + 40 && y < host.clientHeight - radius - 10) return;
      stir(clamp(e.movementX * .19, 4), e.buttons ? -6 : -2.6, x, y, radius);
    }

    let resizeTimer;
    const resize = new ResizeObserver(()=>{
      clearTimeout(resizeTimer);
      if (!image) fill();
      else resizeTimer=setTimeout(fill,70);
    });
    canvas.addEventListener('contextrestored',fill);
    resize.observe(host);
    reduced.addEventListener('change', fill);
    panel.addEventListener('pointerdown', pointer, true);
    panel.addEventListener('pointermove', pointer, true);
    fill();
    return {
      set(intensity) {
        level = Math.max(0, Math.min(1, intensity));
        canvas.style.opacity = .5 + .5 * level;
        if (!level && frame) fill();
      },
      kick(dx, dy) {
        if (dx || dy) stir(-dx * .32, -dy * .32, 0, 0, 0);
      },
      destroy() {
        disposed = true;
        stop();
        clearTimeout(resizeTimer);
        canvas.removeEventListener('contextrestored',fill);
        resize.disconnect();
        reduced.removeEventListener('change', fill);
        panel.removeEventListener('pointerdown', pointer, true);
        panel.removeEventListener('pointermove', pointer, true);
        grains.length = 0;
        image = occupied = null;
        canvas.remove();
      }
    };
  };
})();
