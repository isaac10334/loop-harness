// Original travel-print fixtures. Coordinates in poster space (600 by 400).
const prints = [
  ["#6163ba", "#ffae83", "#ffe2a2", "#b46b91", "#734988", "#3e3375", "#171b4c"],
  ["#ff8057", "#ffdf95", "#fff3bd", "#e67d43", "#b53224", "#712537", "#242037"],
  ["#1387a1", "#ffe3b0", "#fff2ce", "#78aba7", "#317880", "#0e4b62", "#09283b"],
  ["#152454", "#eb8f89", "#fdbabd", "#916187", "#404479", "#25264c", "#101632"],
  ["#629dc5", "#fff2d0", "#fff8cd", "#86a4ab", "#557795", "#305072", "#152c45"],
  ["#df5273", "#ffd097", "#ffeeaa", "#e66962", "#b64358", "#663062", "#2c2049"],
];
function paint(
  canvas,
  {
    scene = 0,
    seed = 1,
    portrait,
    coat = "#ed552e",
    skin = "#ba6243",
    hair = "#222037",
    sky = "#f5b949",
    style = 0,
  },
) {
  const c = canvas.getContext("2d");
  canvas.width = 1200;
  canvas.height = 800;
  c.scale(2, 2);
  let n = seed + 38;
  const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const p = prints[scene],
    ink = p[6];
  function rect(color, ...args) {
    c.fillStyle = color;
    c.fillRect(...args);
  }
  function disc(color, x, y, r) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function path(color, d) {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  }
  let g = c.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, p[0]);
  g.addColorStop(1, p[1]);
  rect(g, 0, 0, 600, 400);
  if (portrait) {
    rect(sky, 0, 0, 600, 400);
    disc("#ffffff50", 307, 194, 170);
    path(hair, "M197 277Q121 33 294 30Q401 23 408 146L369 307Z");
    if (style) disc(hair, 209, 80, 73);
    path(
      skin,
      "M232 166L232 302L342 351L331 267Q397 289 390 220L407 214L387 174L385 124L319 81L252 125Z",
    );
    path("#430e294f", "M253 180Q281 260 331 267L336 303L264 245Z");
    path(
      hair,
      style
        ? "M194 216Q146 69 300 48L383 98L284 147L262 205L237 160Z"
        : "M190 281Q114 35 302 24Q381 22 410 132L355 120L332 86L341 126L283 143L266 245L297 274Z",
    );
    disc(skin, 274, 178, 20);
    disc("#ffd47e", 277, 196, 6);
    rect("#ffe293", 275, 198, 4, 37);
    path(
      hair,
      "M337 154Q345 139 377 147L379 152ZM345 166L374 162Q369 182 357 167Z",
    );
    path("#762232", "M365 229L392 224L384 234Z");
    path(
      coat,
      "M88 400Q117 333 192 310L177 255L337 285L370 322Q444 327 482 400Z",
    );
    path(
      "#170d3560",
      "M192 310L337 322L415 400L357 400L316 346ZM150 400L202 335L230 340L181 400Z",
    );
    path("#fff2cb", "M203 277L318 297L335 312L211 290Z");
    rect("#fff3d8", 239, 359, 48, 16);
    rect(hair, 244, 363, 22, 8);
  } else {
    const x = [384, 185, 435, 245, 177, 354][scene];
    disc(p[2], x, 143, scene === 3 ? 109 : 68);
    for (let i = 0; i < 130; i++)
      disc("#ffffff99", rand() * 600, rand() * 220, rand() * 1.6);
    for (let i = 0; i < 40; i++)
      rect(
        "#fff4ce48",
        rand() * 700 - 120,
        100 + rand() * 128,
        rand() * 153,
        rand() * 4,
      );
    function ridge(k) {
      let y = 0;
      c.beginPath();
      c.moveTo(0, 410);
      for (let i = 0; i <= 600; i += 2) {
        y = y * 0.94 + rand() * 8 - 4;
        let a = seed + k * 15 + i / 64;
        let h = 209 + k * 49 + 34 * Math.sin(a) + 20 * Math.cos(a * 2.1) + y;
        if (scene === 1) h -= Math.abs(i - 300) * 0.35;
        if (scene === 4) h -= 136 * Math.exp(-(((i - 318) / 107) ** 2));
        c.lineTo(i, h);
      }
      c.lineTo(600, 410);
      c.fillStyle = p[k + 3];
      c.fill();
    }
    ridge(0);
    ridge(1);
    if ([0, 2, 4].includes(scene)) {
      rect(g, 0, 273, 600, 127);
      for (let i = 0; i < 300; i++)
        rect(
          i % 3 ? "#ffffff68" : p[3],
          rand() * 650 - 50,
          274 + rand() * 127,
          rand() * 65,
          rand() * 2,
        );
    }
    if (scene === 5 || scene === 3) {
      for (let i = 0; i < 70; i++) {
        let a = rand() * 600,
          b = rand() * 128 + 159;
        rect(p[5], a, b, rand() * 41, 230);
        rect(p[5], a + 9, b - 30, 2, 70);
        for (let j = 0; j < 8; j++) rect(p[2], a + 4, b + rand() * 100, 3, 2);
      }
    }
    if (scene === 1 || scene === 5) {
      for (let i = 0; i < 5; i++) {
        let a = 355 + i * 42,
          b = 65 + rand() * 123;
        rect(p[4], a, b, 36, 260);
        rect(p[5], a + 5, b, 31, 250);
        rect(ink, a + 16, b - 40, 2, 40);
      }
    }
    ridge(2);
    if (scene === 0 || scene === 2) {
      c.save();
      c.translate(scene ? 140 : 172, scene ? 112 : 136);
      path(
        ink,
        scene
          ? "M-17 170L-9 0H9L17 170ZM-17 0V-8H17V0ZM-15 -24L0 -37L15 -24Z"
          : "M-40 146L-11 0H-6L-33 146ZM40 146L11 0H6L33 146ZM-25 67L20 18L-19 78L28 117ZM-34 0V-6H34V0ZM-25 -26L0 -37L25 -26Z",
      );
      rect(ink, -14, -25, 28, 19);
      rect("#ffde8c", -10, -22, 20, 13);
      rect(ink, -1, -67, 2, 44);
      disc("#fff", 0, -67, 3);
      c.restore();
    }
    ridge(3);
    for (let i = 0; i < 90; i++) {
      let a = rand() * 600,
        h = rand() * Math.pow(Math.abs(a - 300) / 300, 2) * 180 + 24;
      if ([0, 2, 4].includes(scene)) {
        for (let j = 0; j < 7; j++) {
          let b = 395 - h + (j * h) / 8,
            w = h * (0.045 + j * 0.012);
          path(ink, `M${a} ${b}l${w} ${h * 0.31}h${-2 * w}Z`);
        }
      } else rect(ink, a, 401 - h * 0.36, rand() * 15, h);
    }
    for (let i = 0; i < 5; i++) {
      let a = rand() * 109 + 245,
        b = rand() * 45 + 122;
      path(ink, `M${a} ${b}q7 0 9 3q5 -6 14 -5q-9 2 -14 9Z`);
    }
  }
  const img = c.getImageData(0, 0, 1200, 800),
    d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let v = rand() * 32 - 16;
    d[i] += v;
    d[i + 1] += v;
    d[i + 2] += v;
  }
  c.putImageData(img, 0, 0);
}
