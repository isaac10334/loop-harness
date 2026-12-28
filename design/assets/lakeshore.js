// Original Lakeshore fixture. One still at 900 × 600; scale the canvas with CSS.
function lakeshorePoint(lane, step) {
  return { x: 450 + (lane - step) * 24, y: 357 + (lane + step) * 12 };
}
function paintLakeshore(
  canvas,
  {
    look = 0,
    seed = 37,
    water = 3,
    forest = 44,
    step = 9,
    lane = 0,
    unsealed = false,
    height = 8,
  } = {},
) {
  const c = canvas.getContext("2d", { willReadFrequently: true });
  function sequence(state) {
    return () => (state = (state * 16807) % 2147483647) / 2147483647;
  }
  // New surface details have their own stream and cannot displace a single tile.
  const terrain = sequence(seed), detail = sequence(Number(seed) + 171);
  const pick = (n) => Math.floor(detail() * n);
  function rect(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function poly(color, ...points) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.fill();
  }
  function wash(y, end, ...colors) {
    const paint = c.createLinearGradient(0, y, 0, end);
    colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
    return paint;
  }
  function light(x, y, radius, color) {
    const paint = c.createRadialGradient(x, y, 0, x, y, radius);
    paint.addColorStop(0, color);
    paint.addColorStop(1, color.slice(0, 7) + "00");
    rect(paint, x - radius, y - radius, radius * 2, radius * 2);
  }
  function sparkle(x, y, size, color) {
    rect(color, x - size, y, 2 * size + 2, 2);
    rect(color, x, y - size, 2, 2 * size + 2);
    rect("#fffde2", x, y, 2, 2);
  }
  function diamond(color, x, y, w) {
    poly(color, x - w, y, x, y - w / 2, x + w, y, x, y + w / 2);
  }
  function block(x, y, w, h, top, left, right) {
    poly(left, x - w, y, x, y + w / 2, x, y + w / 2 + h, x - w, y + h);
    poly(right, x, y + w / 2, x + w, y, x + w, y + h, x, y + w / 2 + h);
    diamond(top, x, y, w);
  }

  // Evening cloud shelves: a broken coral underside and a long windward tail.
  function ribbon(x, y, width, tint, rim) {
    rect(rim, x, y, width, 3);
    rect(rim, x + width * 0.25, y + 6, width * 0.5, 2);
    for (let i = 0; i < 12; i++) {
      const h = 2 + 2 * pick(2 + Math.min(i, 11 - i));
      rect(tint, x + i * width / 12, y - h, width / 12 + 1, h);
    }
  }
  // Step between art-directed peaks, with small broken ledges and a forest line.
  function ridge(points, paint, rim, pines = false) {
    for (let i = 2; i < points.length; i += 2) {
      const [x0, y0, x1, y1] = points.slice(i - 2, i + 2);
      for (let x = x0; x < x1; x += 4) {
        const h = y0 + (y1 - y0) * (x - x0) / (x1 - x0);
        const y = Math.round(h / 3) * 3 + 3 * pick(2);
        rect(paint, x, y, 4, 266 - y);
        if (pines) {
          const size = 2 + pick(10);
          rect(paint, x + 1, y - size, 2, size + 2);
          rect(paint, x, y - size / 2, 4, size);
        } else if ((x < 660) === (y1 > y0)) {
          rect(rim, x, y, 4, 3 + 3 * pick(3));
        }
      }
    }
  }
  function dusk() {
    rect(wash(0, 245, "#282559", "#8052a0", "#e57497", "#ffad7d", "#ffdf9d"), 0, 0, 900, 266);
    light(660, 160, 282, "#ff9c50ee");
    for (let i = 0; i < 86; i++) {
      const x = pick(450) * 2, y = pick(66) * 2;
      if (i % 17 === 0) sparkle(x, y, 3, "#ffe4d6cc");
      else rect(i % 4 ? "#e3dcff80" : "#fff9df", x, y, 2, 2);
    }
    ribbon(-48, 60, 252, "#af67aa", "#fc8fa8");
    ribbon(134, 82, 120, "#d774a2", "#ffaa9b");
    ribbon(736, 62, 204, "#c5679b", "#ff9999");
    ribbon(504, 118, 168, "#ff9784", "#ffd197");
    light(660, 156, 124, "#fff88c");
    const sun = wash(92, 220, "#fffdeb", "#fff5ae", "#ffb76c");
    for (let y = -64; y < 64; y += 2) {
      const w = 2 * Math.round(Math.sqrt(4096 - (y + 1) ** 2) / 2);
      rect(sun, 660 - w, 156 + y, 2 * w, 2);
    }
    ribbon(696, 142, 180, "#ff9d83", "#ffd38e");
    rect("#ffb16c", 548, 170, 100, 3);
    rect("#ffbf74", 580, 176, 39, 2);
    ridge([0,135, 52,153, 112,124, 136,129, 196,94, 220,116, 240,111, 312,158, 392,133, 504,166, 540,149, 628,196, 660,185, 692,193, 772,144, 836,163, 900,119],
      wash(94, 255, "#97539b", "#f99090"), "#ffb59a85");
    ridge([0,144, 68,178, 124,162, 160,167, 224,143, 260,164, 296,158, 384,204, 496,183, 564,210, 620,199, 676,222, 736,179, 768,183, 824,152, 844,154, 900,131],
      wash(130, 265, "#70488e", "#cc7096"), "#ffad9c55");
    ridge([0,177, 36,186, 92,214, 140,200, 204,203, 280,172, 364,219, 536,211, 640,243, 720,217, 764,213, 848,176, 900,194],
      wash(170, 265, "#513d81", "#935994"), "#ee88a23a");
    ridge([0,226, 72,237, 124,231, 208,249, 316,224, 520,232, 636,263, 712,254, 792,222, 840,230, 900,204],
      wash(202, 265, "#302e66", "#53437d"), null, true);
    light(660, 228, 188, "#ffac7180");
    for (const [x, y] of [[261,94], [282,85], [299,92], [314,81]]) {
      rect("#503064", x, y, 4, 2);
      rect("#503064", x + 4, y + 2, 3, 2);
      rect("#503064", x + 7, y - 1, 4, 3);
    }
  }

  function lake() {
    rect(wash(265, 600, "#a56fa0", "#524a91", "#315294", "#216393", "#152e61"), 0, 265, 900, 335);
    light(660, 276, 235, "#ff9869d8");
    rect("#ffd9a74a", 0, 265, 900, 2);
    for (let i = 0; i < 680; i++) {
      const x = pick(450) * 2, y = 266 + pick(167) * 2;
      rect(["#8ad9fc45", "#13295355", "#ceaffc45"][i % 3], x, y, 4 + 2 * pick(22), 2);
    }
    // Narrow near the horizon, breaking into longer bands in the foreground.
    for (let y = 266; y < 600; y += 4) {
      const spread = 36 + (y - 266) / 3;
      for (let i = 0; i < 5; i++) {
        const x = 660 + Math.round((detail() - detail()) * spread);
        const w = 4 + pick(18);
        const gleam = Math.abs(x - 660) < spread / 4;
        if (y > 450 && i > 2) continue;
        rect(gleam ? "#ff877ca1" : "#ff89a353", x - w, y, w * 2, 3);
        if (gleam || i === 0) {
          rect(y < 340 ? "#fffcb7" : "#ffca8ad0", x - Math.floor(w / 2), y, w, 2);
        }
      }
    }
    for (const [x,y] of [[653,308], [687,353], [648,410], [708,472], [620,511], [667,556], [109,305], [490,541]]) {
      sparkle(x, y, 4, "#fffad6");
    }
    poly("#18184588", 138, 513, 402, 381, 474, 417, 210, 549);
  }

  function pine(x, y, h) {
    diamond("#17264490", x - 4, y + 1, 16);
    rect("#261c40", x - 3, y - h, 6, h);
    rect("#ae655e", x + 1, y - h, 2, h);
    for (let i = 0; i < 3; i++) {
      const w = 18 - i * 4, v = y - h - i * 12;
      block(x, v, w, 14, ["#27607a", "#2b8181", "#60ae8e"][i], "#182f53", "#145468");
      rect("#72d1a866", x + w - 2, v, 2, 7);
      if (i === 2) poly("#f7be77", x, v - 5, x + w, v, x + w - 4, v + 2, x - 4, v - 3);
    }
  }
  function cliff(x, y, high, dist) {
    const h = 38 + high;
    const grass = ["#449080", "#529b76", "#6ca87c", "#559977"][pick(4)];
    block(x, y, 24, h, grass, "#343356", "#1d3455");
    block(x, y, 24, 9, grass, "#31575d", "#22635f");
    for (let i = 0; i < 3; i++) {
      const u = x - 22 + i * 16;
      rect("#a99ad82e", u, y + 17 + pick(8), 3 + pick(5), pick(15));
    }
    if (dist < 4) diamond("#1724444a", x, y, 24);
    if (dist > 3.5) {
      poly("#bee58071", x - 24, y, x, y - 12, x + 24, y, x, y - 9);
      const tufts = pick(5);
      for (let i = 0; i < tufts; i++) {
        const u = x + pick(26) - 13, v = y + pick(8) - 4;
        rect("#286957", u, v, 3, 4);
        rect(i === 0 && high ? "#ffbd6a" : "#b0d773", u, v - 2, 3, 3);
      }
    }
  }

  function island() {
    // Advance past the original sky, ridge and water draws to preserve terrain.
    for (let i = 0; i < 150 * 2 + 3 * 180 + 940 * 4; i++) terrain();
    const tiles = [];
    for (let sum = -25; sum <= 28; sum++) {
      for (let a = -20; a <= 20; a++) {
        const b = sum - a, x = 450 + (a - b) * 24, y = 357 + sum * 12;
        if (Math.abs(b) > 18 || y < 229 || x < -30 || x > 930) continue;
        const dist = Math.hypot(a + 2, b + 2);
        const bridge = Math.abs(a) <= 1 && b >= 0 && b <= 11;
        const fringe = Math.abs(x - 450) > 305 && y > 365;
        const ground = dist < 6 - water * 0.34 + terrain() * 1.3 || (fringe && terrain() > 0.12);
        const tree = terrain() * 100 < forest;
        if (!ground || bridge) continue;
        const high = dist > 4 ? Math.floor(terrain() * 3) * 10 : 0;
        const wooded = tree && dist > 4 && Math.abs(x - 450) > 142;
        tiles.push({ x, y, high, dist, trunk: wooded ? Math.floor(16 + terrain() * 28) : 0 });
        // Reflections follow the seeded waterline, not a fixed island outline.
        diamond("#181e4e55", x - 4, y + 58, 24);
        diamond("#2d4074ac", x, y + 46, 25);
        rect("#91ded670", x - 12, y + 51, 8 + pick(19), 2);
      }
    }
    for (const { x, y, high, dist, trunk } of tiles) {
      cliff(x, y - high, high, dist);
      if (trunk) pine(x, y - high, trunk);
    }
  }

  function windowLight(x, y) {
    rect("#33234e", x - 7, y - 10, 14, 23);
    rect("#39254e", x - 4, y - 13, 8, 3);
    rect("#ffae4a", x - 4, y - 8, 8, 17);
    rect("#ffcb6a", x - 2, y - 10, 4, 2);
    rect("#fff0a5", x - 3, y - 6, 5, 12);
    rect("#9c4852", x - 5, y - 2, 10, 2);
    rect("#ed9775", x - 9, y + 11, 18, 3);
    light(x, y, 21, "#ff992d68");
  }
  function tower() {
    const x = 450, base = 309, eave = base - height * 18;
    block(x, eave, 94, height * 18 + 18, "#c67e79", wash(eave, 355, "#58385f", "#99647a", "#664565"),
      wash(eave, 355, "#91485e", "#e99674", "#a45b6e"));
    for (let j = 0; j < height; j++) {
      for (const side of [-1, 1]) {
        for (let k = j % 2 ? 6 : 24; k < 88; k += 32) {
          const u = x + side * k, v = base - j * 18 + 47 - k / 2;
          poly(j % 2 ? "#48295035" : "#ffd59928", u, v, u + 10 * side, v - 5, u + 10 * side, v + 1, u, v + 6);
        }
      }
    }
    for (let j = 0; j < height; j += 3) {
      const y = base - j * 18;
      for (const side of [-1, 1]) {
        const u = x + side * 94;
        poly("#482b54", x, y + 47, u, y, u, y + 7, x, y + 54);
        poly(side > 0 ? "#ffc28a" : "#c1848b", x, y + 46, u, y - 1, u, y + 2, x, y + 49);
        if (j + 3 < height) {
          for (const k of [j ? 30 : 38, 68]) windowLight(x + k * side, y + 24 - k / 2);
        }
      }
    }
    // Seven stepped courses, with a gold return on the sun-facing eaves.
    for (let i = 0; i < 7; i++) {
      const y = eave - i * 14, w = 115 - i * 16;
      block(x, y, w, 16, "#8279e0", "#302866", "#58419c");
      diamond("#5b52b1", x, y, w - 5);
      poly("#ffa75d", x, y + w / 2, x + w, y, x + w, y + 3, x, y + w / 2 + 3);
      poly("#b3a2ff", x, y + w / 2, x - w, y, x - w, y + 2, x, y + w / 2 + 2);
      for (let k = 14; k < w - 6; k += 19) {
        rect("#1e1e504d", x - k, y + (w - k) / 2 + 3, 2, 9);
        rect("#ffc99945", x + k, y + (w - k) / 2 + 4, 2, 8);
      }
      rect("#ffd575", x + w - 4, y, 4, 7);
      if (i % 2 === 0) diamond("#ffdb84", x, y + w / 2 + 2, 5);
    }
    const tip = eave - 94;
    rect("#32204d", x - 2, tip - 40, 4, 44);
    rect("#ffc06a", x + 1, tip - 39, 2, 42);
    block(x, tip, 7, 5, "#ffe7a0", "#bd6256", "#ffae57");
    sparkle(x - 1, tip - 41, 4, "#ffdf80");
    poly("#fa4a55", x + 3, tip - 36, x + 22, tip - 32, x + 48, tip - 34, x + 38, tip - 24, x + 49, tip - 17, x + 25, tip - 14, x + 3, tip - 17);
    poly("#b92c62", x + 22, tip - 32, x + 31, tip - 27, x + 25, tip - 14);
    diamond("#fff1a0", x + 13, tip - 25, 6);
  }

  function seal() {
    rect("#30204b", 429, 302, 42, 43);
    rect("#372454", 435, 295, 30, 9);
    // The lintel stays visible even when the traveler is standing in the door.
    const gem = unsealed ? "#ffcf60" : "#51deff";
    rect("#ffc478", 432, 296, 36, 3);
    poly("#382452", 450, 280, 462, 293, 450, 306, 438, 293);
    poly(gem, 450, 284, 457, 293, 450, 302, 443, 293);
    sparkle(449, 292, 2, "#fffbe4");
    light(450, 293, 23, unsealed ? "#ffcd5477" : "#48aeff66");
    for (const x of [432, 465]) rect(gem, x, 308, 3, 30);
    rect(unsealed ? "#ffad4e" : "#256bfc", 437, 309, 26, 34);
    rect(unsealed ? "#fff7c9" : "#243078", 440, 312, 20, 31);
    light(450, 325, 32, unsealed ? "#fff5b6ee" : "#369dffce");
    poly("#ffffdf", 450, 313, 457, 323, 450, 333, 443, 323);
    rect(unsealed ? "#ffdf75" : "#6eedff", 448, 320, 4, 6);
    if (unsealed) poly("#ffdb8877", 437, 343, 463, 343, 384, 421, 284, 391);
  }

  // Only these markings depend on the comparison. All fit inside the top diamond.
  function inlay(x, y, a, b) {
    if (look === 1 && a === 0) {
      diamond("#ff803e", x, y, 23);
      diamond("#ffb937", x, y, 18);
      diamond("#fff9b0", x, y, 11);
      if (b % 2 === 0) diamond("#fffef2", x, y, 6);
    } else if (look === 2 && a !== 0) {
      const u = x + a * 4, v = y + a * 2;
      // Inset both ends by a pixel so antialiasing stays inside the crossing.
      const start = b === 0 ? 11 : 12, end = b === 11 ? 11 : 12;
      for (const [w, color] of [[7, "#107697"], [6, "#20f3fa"], [3, "#ccffff"]]) {
        poly(color, u - end - w, v + (end - w) / 2, u + start - w, v - (start + w) / 2,
          u + start + w, v - (start - w) / 2, u - end + w, v + (end + w) / 2);
      }
    }
  }
  function causeway() {
    for (let b = 0; b < 12; b++) {
      for (let a = -1; a <= 1; a++) {
        const x = 450 + (a - b) * 24, y = 357 + (a + b) * 12;
        block(x, y, 24, 21, "#443b60", "#624760", "#423355");
        block(x, y, 24, 5, "#c19791", "#9a666f", "#7c566b");
        diamond((a + b) % 2 ? "#857391" : "#967f95", x, y, 22);
        inlay(x, y, a, b);
      }
    }
    for (let b = 0; b < 12; b += 3) {
      for (const a of [-1, 1]) {
        const x = 450 + (a - b) * 24, y = 357 + (a + b) * 12;
        block(x, y - 5, 9, 6, "#d79b7f", "#986065", "#55405b");
        block(x, y - 20, 6, 15, "#ffce8d", "#59415a", "#342d50");
        block(x, y - 23, 8, 4, "#ffd084", "#b75e49", "#88404f");
        block(x, y - 31, 6, 8, "#fff7ac", "#ffad42", "#ffdc60");
        block(x, y - 33, 8, 3, "#72537a", "#442f54", "#4b375c");
        light(x, y - 24, 17, "#ff9a3e88");
      }
    }
  }

  function traveler(x, y) {
    diamond("#241c46", x, y, 16);
    rect("#23173e", x - 9, y - 6, 7, 9);
    rect("#23173e", x + 3, y - 6, 7, 9);
    block(x, y - 19, 12, 16, "#ff955a", "#c02754", "#ff5545");
    rect("#ffb245", x - 11, y - 7, 22, 2);
    rect("#f12e51", x - 20, y - 18, 18, 6);
    rect("#ff7e50", x - 25, y - 16, 9, 5);
    rect("#ffb94e", x - 11, y - 18, 22, 5);
    rect("#26183d", x - 10, y - 31, 21, 14);
    rect("#fff5ae", x - 3, y - 24, 3, 5);
    rect("#fff5ae", x + 5, y - 24, 3, 5);
    block(x, y - 36, 17, 4, "#837df1", "#392a84", "#523eb6");
    block(x, y - 39, 11, 6, "#aa98ff", "#5137aa", "#8564ef");
    block(x, y - 40, 11, 3, "#ffdf7d", "#f38852", "#ffcb4f");
    block(x - 2, y - 46, 8, 6, "#b99dff", "#5945c0", "#9174ff");
    block(x - 6, y - 51, 5, 5, "#dacaff", "#694ace", "#b19aff");
    rect("#512940", x + 14, y - 22, 4, 24);
    rect("#ffc078", x + 14, y - 21, 2, 22);
    sparkle(x + 15, y - 24, 4, "#fff09d");
  }

  // Keep just the most recent background (~2 MiB), shared by comparison canvases.
  // Scrubbing, stepping and opening the seal only repaint the foreground.
  const key = [seed, water, forest, height].join(":");
  if (paintLakeshore.backdrop?.key === key) {
    c.putImageData(paintLakeshore.backdrop.pixels, 0, 0);
  } else {
    dusk();
    lake();
    island();
    tower();
    paintLakeshore.backdrop = { key, pixels: c.getImageData(0, 0, 900, 600) };
  }
  causeway();
  seal();
  const player = lakeshorePoint(lane, step);
  traveler(player.x, player.y);
}
