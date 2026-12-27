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
    `<div class="toolbar gamebar">${icon("box")}Lakeshore <small>World IR study</small><div class="space"></div>${btn("Compare", "fork", "comparePaths()")}${btn(playing ? "Stop" : "Play", "play", "playTower()", playing ? "active" : "run")}${glyph("float", "detachGame()", "Play in second window")}${glyph("wire", "forkObject(6)", "Fork terrain generator")}</div><div class="viewport"><canvas id="world" width="900" height="600" tabindex="0" aria-label="Wizard Tower playable scene"></canvas><div id="objective"></div></div><div class="toolbar terrain"><strong>PCG</strong><label>Seed <input aria-label="Seed" type="number" min="1" max="999" id="seed" value="${property(6)}" onchange="seedDraft(+this.value)"></label>${glyph("sync", "seedDraft(1+Math.floor(Math.random()*999))", "Regenerate terrain")}<label>Water<input type="range" min="0" max="6" value="${water}" oninput="water=+this.value;drawTower()"></label><label>Pines<input type="range" min="0" max="100" value="${forest}" oninput="forest=+this.value;drawTower()"></label></div>`;
  // Small screens start on the scene rather than behind an overlay rail.
  $(".viewport").insertAdjacentHTML("beforebegin", `
    <button class="pocketGoal" onclick="openRail('Plan')">
      <span><small>Plan & review</small><strong></strong></span>${icon("right")}
    </button>`);
  if (playing) {
    $(".viewport").insertAdjacentHTML("afterend", `
      <div class="stepPad" role="group" aria-label="Move on the causeway">
        ${btn("", "right", "takeStep('a')", "left", "Move left")}
        ${btn("", "down", "takeStep('s')", "", "Step back")}
        ${btn("", "up", "takeStep('w')", "", "Step forward")}
        ${btn("", "right", "takeStep('d')", "", "Move right")}
        ${btn("Seal", "bolt", "takeStep('e')", "seal", "Open seal")}
      </div>`);
  }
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
  takeStep(e.key.toLowerCase());
}
function takeStep(k) {
  if (!playing) return;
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
function lakeFrame() {
  return {
    look: look && stale() ? 0 : look,
    seed: property(6),
    height: property(7),
    water,
    forest,
    step,
    lane,
    unsealed,
  };
}
function drawTower() {
  const canvas = $("#world");
  if (!canvas && (!popout || popout.closed)) return;
  paintLakeshore(canvas || popout.document.querySelector("canvas"), lakeFrame());
  const msg = !playing
    ? "Scene preview · Play to explore"
    : unsealed
      ? "Seal opened · sunlight restored"
      : step === 0
        ? "E · Break the blue seal"
        : "WASD / arrows · Reach the seal · " + step + " steps";
  if (canvas) {
    checkDirectionBase();
    $(".pocketGoal strong").textContent = intent;
    const seal = $(".stepPad .seal");
    if (seal) seal.disabled = step !== 0 || unsealed;
    $("#objective").textContent = playing && !unsealed && innerWidth <= 670
      ? (step ? `Reach the seal · ${remaining(step)}` : "Tap Seal to open the door")
      : msg;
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
