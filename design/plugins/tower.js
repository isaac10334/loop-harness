// Original browser fixture: a small voxel causeway and seal puzzle.
let towerOpen = true,
  playing = false,
  popout = null,
  step = 9,
  lane = 0,
  unsealed = false,
  water = 3,
  forest = 44;
function property(i) {
  const o = objects[i];
  return previewing && o.draft?.selected ? readValue(o, i) : o.value;
}
function towerTab() {
  towerOpen = true;
  editing = true;
  document.body.classList.remove("navOpen");
  render();
}
function towerSurface() {
  $("main").innerHTML =
    `<div class="toolbar gamebar">${icon("box")}Lakeshore <small>World IR study</small><div class="space"></div>${btn(playing ? "Stop" : "Play", "play", "playTower()", playing ? "active" : "run")}${glyph("float", "detachGame()", "Play in second window")}${glyph("wire", "forkObject(6)", "Fork terrain generator")}</div><div class="viewport"><canvas id="world" width="900" height="600" tabindex="0" aria-label="Wizard Tower playable scene"></canvas><div id="objective"></div></div><div class="toolbar terrain"><strong>PCG</strong><label>Seed <input aria-label="Seed" type="number" min="1" max="999" id="seed" value="${property(6)}" onchange="seedDraft(+this.value)"></label>${glyph("sync", "seedDraft(1+Math.floor(Math.random()*999))", "Regenerate terrain")}<label>Water<input type="range" min="0" max="6" value="${water}" oninput="water=+this.value;drawTower()"></label><label>Pines<input type="range" min="0" max="100" value="${forest}" oninput="forest=+this.value;drawTower()"></label></div>`;
  mountFeedback();
  $("#world").onkeydown = moveTower;
  drawTower();
  if (playing) $("#world").focus();
}
function seedDraft(v) {
  if (!Number.isInteger(v) || v < 1 || v > 999) {
    $("#seed").value = property(6);
    return;
  }
  objects[6].draft = draftFor(6, "You", v);
  objects[6].draft.name = "Terrain · " + v;
  objectIndex = 6;
  previewing = !!validSelection();
  projectValues();
  openRail("Variants");
}
function playTower() {
  playing = !playing;
  if (!playing) {
    step = 9;
    lane = 0;
    unsealed = false;
  }
  towerTab();
}
function moveTower(e) {
  if (
    !playing ||
    ![
      "w",
      "a",
      "s",
      "d",
      "e",
      "arrowup",
      "arrowdown",
      "arrowleft",
      "arrowright",
    ].includes(e.key.toLowerCase())
  )
    return;
  e.preventDefault();
  const k = e.key.toLowerCase();
  if (k === "w" || k === "arrowup") step = Math.max(0, step - 1);
  if (k === "s" || k === "arrowdown") step = Math.min(10, step + 1);
  if (k === "a" || k === "arrowleft") lane = Math.max(-1, lane - 1);
  if (k === "d" || k === "arrowright") lane = Math.min(1, lane + 1);
  if (k === "e" && step === 0) unsealed = true;
  drawTower();
}
function detachGame() {
  const w = window.open("", "_blank", "width=950,height=705");
  if (!w) {
    $("#objective").textContent = "Allow pop-ups for a separate play window";
    return;
  }
  if (popout && !popout.closed) popout.close();
  popout = w;
  w.document.title = "Wizard Tower · Play";
  w.document.body.style =
    "background:#111319;color:#eee;text-align:center;font:15px system-ui;margin:0";
  w.document.body.innerHTML =
    '<canvas width="900" height="600" style="width:100%;height:88vh;object-fit:contain"></canvas><p></p>';
  w.onkeydown = moveTower;
  playing = true;
  towerTab();
  w.focus();
}
function drawTower() {
  const canvas = $("#world");
  if (!canvas && (!popout || popout.closed)) return;
  const c = (canvas || popout.document.querySelector("canvas")).getContext(
    "2d",
    { willReadFrequently: true },
  );
  let seed = property(6);
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = c.createLinearGradient(0, 0, 0, 290);
  sky.addColorStop(0, "#323568");
  sky.addColorStop(0.6, "#b47ca1");
  sky.addColorStop(1, "#ffbe86");
  c.fillStyle = sky;
  c.fillRect(0, 0, 900, 600);
  function rect(color, ...a) {
    c.fillStyle = color;
    c.fillRect(...a);
  }
  function poly(color, ...a) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
    c.fill();
  }
  for (let i = 0; i < 150; i++)
    rect("#ffffff90", random() * 900, random() * 210, 2, 2);
  c.fillStyle = "#ffda9c";
  c.beginPath();
  c.arc(660, 156, 64, 0, Math.PI * 2);
  c.fill();
  for (let j = 0; j < 3; j++)
    for (let x = 0; x < 900; x += 5) {
      const h =
        Math.round(
          (143 +
            j * 43 +
            Math.sin(x / 42 + j) * 17 +
            Math.cos(x / 93) * 42 +
            random() * 10) /
            5,
        ) * 5;
      rect(["#896395", "#665881", "#414667"][j], x, h, 5, 320 - h);
    }
  rect("#366181", 0, 265, 900, 335);
  for (let i = 0; i < 940; i++) {
    let x = random() * 900,
      y = random() * 335 + 265;
    rect(
      Math.abs(x - 660) < (y - 210) * random() * 0.5
        ? "#fcc09f90"
        : "#a3d5ef39",
      x,
      y,
      random() * 54,
      2,
    );
  }
  function cube(x, y, z, w, h, colors) {
    const [top, left, right] = colors;
    poly(left, x - w, y, x, y + w / 2, x, y + w / 2 + h, x - w, y + h);
    poly(right, x, y + w / 2, x + w, y, x + w, y + h, x, y + w / 2 + h);
    poly(top, x - w, y, x, y - w / 2, x + w, y, x, y + w / 2);
  }
  const pine = (x, y) => {
    let h = 16 + random() * 28;
    rect("#3a2644", x - 3, y - h, 6, h);
    for (let i = 0; i < 3; i++)
      cube(x, y - h - i * 12, 0, 18 - i * 4, 14, [
        "#41838a",
        "#1e4e62",
        "#14354e",
      ]);
  };
  const stone = ["#baa3a1", "#78677c", "#504b68"],
    wall = ["#f6cca5", "#ac8391", "#635979"],
    roof = ["#937fca", "#625396", "#3f376e"];
  for (let sum = -25; sum <= 28; sum++)
    for (let a = -20; a <= 20; a++) {
      const b = sum - a;
      if (Math.abs(b) > 18) continue;
      let x = 450 + (a - b) * 24,
        y = 357 + sum * 12;
      if (y < 229 || x < -30 || x > 930) continue;
      const dist = Math.hypot(a + 2, b + 2);
      const bridge = Math.abs(a) <= 1 && b >= 0 && b <= 11;
      const fringe = Math.abs(x - 450) > 305 && y > 365;
      const ground =
        dist < 6 - water * 0.34 + random() * 1.3 || (fringe && random() > 0.12);
      const tree = random() * 100 < forest;
      if (ground && !bridge) {
        const high = dist > 4 ? Math.floor(random() * 3) * 10 : 0;
        cube(x, y - high, 0, 24, 38 + high, ["#73a58b", "#3f6764", "#2d485b"]);
        if (tree && dist > 4 && Math.abs(x - 450) > 142) pine(x, y - high);
      }
      if (a === -2 && b === -2) {
        const h = property(7);
        for (let j = 0; j < h; j++) {
          cube(x, y - 18 * j, 0, 94, 18, j === 0 || j === h - 1 ? stone : wall);
          if (j % 3 === 1) {
            for (let k of [-62, -28, 26, 58]) {
              rect("#382f55", x + k, y - 18 * j + 43 - Math.abs(k) / 2, 9, 21);
              rect(
                "#ffc178",
                x + k + 2,
                y - 18 * j + 46 - Math.abs(k) / 2,
                5,
                14,
              );
            }
          }
        }
        for (let i = 0; i < 7; i++)
          cube(x, y - h * 18 - i * 14, 0, 115 - i * 16, 16, roof);
        const tip = y - h * 18 - 94;
        rect("#392b50", x, tip - 36, 3, 42);
        poly("#fb7269", x + 3, tip - 35, x + 38, tip - 24, x + 3, tip - 14);
        rect("#322844", x - 21, y, 42, 53);
        rect(unsealed ? "#ffd988" : "#497fea", x - 13, y + 8, 26, 38);
        rect("#fff0bb", x - 5, y + 18, 10, 10);
      }
      if (bridge) {
        cube(x, y, 0, 24, 21, paving(a, b, (a + b) % 2 === 0 ? stone : wall));
        if (a !== 0 && b % 3 === 0) {
          cube(x, y - 20, 0, 9, 26, stone);
          cube(x, y - 30, 0, 7, 9, ["#fff9b7", "#ffba61", "#ff914b"]);
        }
      }
      if (a === lane && b === step) {
        cube(x, y - 19, 0, 12, 20, ["#f28374", "#cb4460", "#812d53"]);
        cube(x, y - 30, 0, 9, 10, wall);
        for (let i = 0; i < 3; i++)
          cube(x, y - 35 - 6 * i, 0, 15 - i * 5, 6, [
            "#a6a5ff",
            "#6450cf",
            "#453c97",
          ]);
      }
    }
  rect("#322844", 429, 302, 42, 43);
  rect(unsealed ? "#ffcf75" : "#3985fa", 437, 309, 26, 34);
  rect("#fff8d7", 445, 318, 10, 10);
  if (unsealed) poly("#ffdb8877", 437, 343, 463, 343, 384, 421, 284, 391);
  const msg = !playing
    ? "Scene preview · Play to explore"
    : unsealed
      ? "Seal opened · sunlight restored"
      : step === 0
        ? "E · Break the blue seal"
        : "WASD / arrows · Reach the seal · " + step + " steps";
  if (canvas) {
    checkDirectionBase();
    $("#objective").textContent = msg;
    $("#seed").value = property(6);
  }
  if (popout && !popout.closed) {
    if (canvas)
      popout.document
        .querySelector("canvas")
        .getContext("2d")
        .drawImage(canvas, 0, 0);
    popout.document.querySelector("p").textContent = msg;
  }
}
