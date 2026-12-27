Object.assign(paths, {
  locate:
    "M12 2V7M12 17V22M2 12H7M17 12H22M19 12A7 7 0 1 1 5 12A7 7 0 1 1 19 12M11 12H13",
  talk: "M3 4H21V17H10L4 21V17H3ZM7 9H17M7 12H13",
  float: "M9 4H3V21H20V15M11 12L21 2M13 2H21V10",
  send: "M12 20V4L5 11M12 4L19 11",
  edit: "M4 15L16 3L21 8L9 20L3 21ZM13 6L18 11",
  layers: "M12 2L22 7L12 12L2 7ZM2 12L12 17L22 12M2 17L12 22L22 17",
});
const glyph = (i, action, title) =>
  `<button class="glyph" data-tip="${esc(title)}" aria-label="${esc(title)}" onclick="${action}">${icon(i)}</button>`;
let rail = "Agents",
  gitMode = 1,
  localView = true,
  team = -1,
  relay = true,
  layer = 3,
  customizing = false;
const people = [
  [
    "Eli",
    "Lead developer",
    "I’ll keep the scene binding pinned and check the affected imports.",
  ],
  [
    "Mina",
    "Product designer",
    "I’d move that control into the row and check contrast in the compact view.",
  ],
  [
    "Sol",
    "QA engineer",
    "I’ll check the local view with sync paused and compare it to the pinned generation.",
  ],
];
const grants = [false, false, false],
  drafts = ["", "", "", ""];
const rooms = [
  [
    [
      0,
      "Can we make the asset browser smaller without losing the scene preview?",
    ],
    [
      1,
      "Yes. Keep the artwork visible and tuck the source label into a tooltip. I made a compact variant.",
    ],
    [
      2,
      "That leaves room for two more assets at laptop width. Let’s compare before we pin it.",
    ],
  ],
  ...people.map(([name, role, text], i) => [[i, text]]),
];
const faces = people.map((_, i) => {
  const c = document.createElement("canvas");
  paint(c, {
    portrait: true,
    style: i === 1 ? 0 : 1,
    seed: 10 + i,
    sky: ["#61b7c5", "#ffbf68", "#b199fb"][i],
    skin: ["#874539", "#c97853", "#ad5d43"][i],
    coat: ["#28365c", "#ed522e", "#306977"][i],
  });
  const thumb = document.createElement("canvas");
  thumb.width = thumb.height = 100;
  thumb.getContext("2d").drawImage(c, 265, 0, 720, 720, 0, 0, 100, 100);
  return thumb.toDataURL();
});
const face = (i) =>
  i < 0
    ? '<b class="face me">Y</b>'
    : `<img class="face" src="${faces[i]}" alt="">`;
function workspaceBar() {
  return `<button class="workspace" onclick="engine()" aria-label="Workspace engine">${icon("cloud")}Orbit Studio ${icon("down")}</button><button class="location" onclick="engine()">${icon(localView ? "local" : "cloud")}${localView ? "Local view" : "Cloud view"} · g${generation}</button>`;
}
function engine() {
  side = 1;
  reverse = false;
  sidebar();
  if (innerWidth <= 780) {
    openRail("");
    document.body.classList.add("navOpen");
  }
}
function enginePanel() {
  return `<div class="engine"><h4>Loop Kit workspace</h4><strong>Orbit Studio</strong><small>Cloud authority · generation ${generation}</small><select aria-label="Active projection" onchange="localView=this.value==='local';feeds[0].choice=localView?0:1;render()"><option value="local" ${localView ? "selected" : ""}>Local view · this device</option><option value="cloud" ${!localView ? "selected" : ""}>Cloud workspace</option></select><small>${localView ? "Working projection · no inherited grants" : "Source roots · pinned cloud selection"}</small><hr>${line("Object variants", "fork", "openRail('Variants')")}${line("Workspace agents", "talk", "openRail('Agents')")}<hr><h4>Bidirectional sync</h4><select aria-label="Sync provider" onchange="gitMode=+this.value;sidebar()">${join(["Disconnected", "Git ↔ local repository", "GitHub ↔ orbit/studio"], (t, i) => `<option value="${i}" ${gitMode === i ? "selected" : ""}>${t}</option>`)}</select>${gitMode ? `<small>feature/scenes · simulated</small>${feedBody(3)}` : ""}<hr><h4>Cross-workspace access</h4><small>Allow read-only references to Atlas Library</small>${join(people, ([name], i) => `<label>${face(i)} ${name}<input aria-label="Allow ${name} to read Atlas" type="checkbox" ${grants[i] ? "checked" : ""} onchange="grants[${i}]=this.checked;renderRail()"></label>`)}</div>`;
}
function railTools() {
  return `${glyph("list", "openRail('Plan')", "Plan & review")}${glyph("talk", "openRail('Agents')", "Agent room")}${glyph("fork", "openRail('Variants')", "Object variants")}${glyph("layers", "openRail('Layers')", "Panel inspector")}${glyph("edit", "editMode()", customizing ? "Exit edit mode" : "Edit Harness")}`;
}
function inspector() {
  if (towerOpen) return inspectLayer(6);
  if (rail) {
    openRail("");
    document.body.classList.toggle("inspectOpen", innerWidth <= 1000);
  } else toggle("inspect");
}
function openRail(s) {
  rail = s;
  document.body.classList.remove("navOpen", "inspectOpen");
  renderRail();
}
function renderRail() {
  const el = $("#rail");
  el.hidden = !rail;
  document.body.classList.toggle("withRail", !!rail);
  if (!rail) return;
  el.innerHTML = `<div class="strip">${join(["Plan", "Agents", "Variants", "Layers"], (s, i) => btn(s, ["list", "talk", "fork", "layers"][i], `openRail('${s}')`, s === rail ? "here" : ""))}<div class="space"></div>${glyph("close", "openRail('')", "Close side panel")}</div><div id="railBody"></div>`;
  if (rail === "Plan") directionPanel();
  else if (rail === "Agents") chat();
  else if (rail === "Layers") layers();
  else variants();
}
function chat() {
  const box = $("#railBody");
  box.innerHTML = `<div class="toolbar roomTitle"><strong>${team < 0 ? "Studio team" : people[team][0]}</strong><span class="live"></span><div class="space"></div>${panelTools(3)}${glyph("wire", "engine()", "Agent access")}</div><div class="roster">${btn("All", "talk", "chooseAgent(-1)", team === -1 ? "active" : "")}${join(people, ([n, r], i) => `<button data-tip="${r}" class="${team === i ? "active" : ""}" onclick="chooseAgent(${i})">${face(i)}${n}</button>`)}</div><div id="messages">${join(rooms[team + 1], ([i, s]) => `<section>${face(i)}<div><strong>${i < 0 ? "You" : people[i][0]}</strong><small>${i < 0 ? "" : people[i][1]}</small><p>${esc(s)}</p></div></section>`)}${team === -1 ? `<button class="proposal" onclick="workSlice()">${icon("list")}<div>Session guide<small>Open temporary widget</small></div>${icon("float")}</button><button class="proposal" onclick="reviewCompact()">${icon("fork")}<div>Compact asset strip<small>Mina · 1 object · Preview variant</small></div>${icon("right")}</button>` : ""}</div><div class="composer"><div class="toolbar">${icon("stack")} Orbit Studio ${team >= 0 && grants[team] ? "+ Atlas" : ""}<div class="space"></div><label><input type="checkbox" ${relay ? "checked" : ""} onchange="relay=this.checked"> Agent relay</label></div><textarea aria-label="Message agents" placeholder="${team < 0 ? "Ask the team or @Mina…" : "Message " + people[team][0] + "…"}" oninput="drafts[team+1]=this.value" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();sendChat()}">${esc(drafts[team + 1])}</textarea><div class="toolbar">${glyph("fork", "agentFork()", "Fork this panel with an agent")}<small>Simulated replies</small><div class="space"></div>${glyph("send", "sendChat()", "Send message")}</div></div>`;
  $("#messages").scrollTop = $("#messages").scrollHeight;
}
function chooseAgent(i) {
  team = i;
  chat();
}
function sendChat() {
  const text = drafts[team + 1].trim();
  if (!text) return;
  const room = rooms[team + 1];
  drafts[team + 1] = "";
  room.push([-1, text]);
  if (/work slice|session guide|checklist/i.test(text)) {
    room.push([
      team < 0 ? 0 : team,
      "I opened a temporary session guide. You can load a plan or draft the next prompt to a teammate.",
    ]);
    chat();
    workSlice();
    return;
  }
  let i =
    team >= 0
      ? team
      : Math.max(
          0,
          people.findIndex(([n]) =>
            text.toLowerCase().includes("@" + n.toLowerCase()),
          ),
        );
  const reply = (j) =>
    /atlas/i.test(text)
      ? grants[j]
        ? "Atlas Library · read-only: 3 shared palettes."
        : "Atlas isn’t in my scope. You can grant read access in Engine."
      : people[j][2];
  room.push([i, reply(i)]);
  if (relay) {
    const next = (i + 1) % 3;
    room.push([next, `@${people[i][0]} ${reply(next)}`]);
  }
  chat();
  $(".composer textarea").focus();
}
function panelTools(i) {
  return (
    glyph("layers", `inspectLayer(${i})`, "Inspect panel layers") +
    (customizing ? glyph("fork", `forkObject(${i})`, "Fork in place") : "")
  );
}
function inspectLayer(i) {
  layer = i;
  openRail("Layers");
}
function layers() {
  const l = objects[layer];
  $("#railBody").innerHTML =
    `<div class="pad"><div class="toolbar"><strong>Panel inspector</strong><div class="space"></div>${glyph("edit", "editMode()", "Edit Harness")}</div><h4>Desk / Orbit Studio</h4>${join(objects.slice(0, 6), (o, i) => `<div class="toolbar ${i > 3 ? "child" : ""}">${line(o.title, o.i, `inspectLayer(${i})`, i === layer)}${glyph("locate", `findObject(${i})`, "Show in asset browser")}</div>`)}<hr><h4>${l.type} · Back</h4><h3>${l.title}</h3><dl><dt>Capability</dt><dd>${l.cap}</dd><dt>Binding</dt><dd>${l.key}</dd><dt>Revision</dt><dd>r${l.rev}</dd></dl>${btn("Fork in place", "fork", `forkObject(${layer})`, "primary")} ${btn("With agent", "spark", "agentFork()", "outline")}${layer >= 4 ? btn("Float widget", "float", `floatWidget(${layer})`, "outline") : ""}<hr>${btn("Inspect variants", "layers", `objectIndex=${layer};openRail('Variants')`, "option")}${layer === 0 ? btn("Source wiring", "wire", "reverse=true;sidebar()", "option") : ""}</div>`;
}
function floatWidget(i) {
  let f = $("#floater");
  f.className = "";
  f.hidden = false;
  f.innerHTML =
    `<div class="toolbar"><strong>${objects[i].title}</strong><div class="space"></div>${glyph("layers", `inspectLayer(${i})`, "Inspect widget")}${glyph("close", "$('#floater').hidden=true", "Dismiss widget")}</div>` +
    (i === 4
      ? "<canvas></canvas>"
      : join(
          people,
          ([n, r], j) =>
            `<button onclick="openRail('Agents');chooseAgent(${j})">${face(j)}${n} · ${r}</button>`,
        ));
  if (i === 4) paint($("#floater canvas"), previewAsset);
  const bar = $("#floater .toolbar");
  bar.onpointerdown = (e) => {
    if (e.target.closest("button")) return;
    bar.setPointerCapture(e.pointerId);
    const dx = e.clientX - f.offsetLeft,
      dy = e.clientY - f.offsetTop;
    bar.onpointermove = (e) => {
      f.style.left =
        Math.max(0, Math.min(innerWidth - f.offsetWidth, e.clientX - dx)) +
        "px";
      f.style.top =
        Math.max(0, Math.min(innerHeight - f.offsetHeight, e.clientY - dy)) +
        "px";
    };
  };
  bar.onlostpointercapture = () => (bar.onpointermove = null);
}
const hint = $("#hint");
function tip(e) {
  const b = e.target.closest?.("[data-tip]");
  hint.classList.toggle("show", !!b);
  if (!b) return;
  hint.textContent = b.dataset.tip;
  const r = b.getBoundingClientRect();
  hint.style.left =
    Math.max(4, Math.min(innerWidth - hint.offsetWidth - 5, r.left)) + "px";
  hint.style.top =
    (r.bottom + 38 > innerHeight ? r.top - 32 : r.bottom + 6) + "px";
}
document.addEventListener("pointerover", tip);
document.addEventListener("focusin", tip);
for (const e of ["click", "focusout", "pointerdown", "scroll"])
  document.addEventListener(e, () => hint.classList.remove("show"), true);
