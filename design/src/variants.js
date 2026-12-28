let generation = 42,
  objectIndex = 2,
  previewing = false;
const objects = [
  ["Explorer", "folder", "fs.tree", "row", 25],
  ["Work surface", "code", "desk.surface", "font", 14],
  ["Asset browser", "grid", "workspace.view", "tile", 135],
  ["Agent room", "talk", "agent.room", "width", 342],
  ["Asset preview", "image", "asset.preview", "width", 238],
  ["Team roster", "person", "agents.list", "size", 27],
  ["Terrain PCG", "box", "world.generate", "seed", 37],
  ["Tower runtime", "play", "world.play", "height", 8],
].map(([title, i, cap, field, value], index) => ({
  title,
  i,
  cap,
  field,
  value,
  type: index < 4 ? "Panel" : index < 6 ? "Widget" : "Tool",
  key: "studio/" + cap,
  rev: 1,
  history: [],
  draft: null,
}));
const bounds = [
  [19, 34],
  [11, 19],
  [84, 142],
  [300, 440],
  [180, 340],
  [20, 40],
  [1, 999],
  [5, 12],
];
function recipe(o, v) {
  return JSON.stringify({ [o.field]: v }, null, 2);
}
function draftFor(i, author = "You", value = objects[i].value) {
  const o = objects[i];
  return {
    name: author === "You" ? "Local fork" : author + " · compact",
    author,
    base: o.rev,
    source: recipe(o, value),
    selected: true,
  };
}
objects[2].draft = draftFor(2, "Mina", 104);
function editMode() {
  customizing = !customizing;
  document.body.classList.toggle("customizing", customizing);
  if (customizing) {
    dock = "Harness";
    rail = "Layers";
  } else {
    dock = "Assets";
    rail = "Agents";
  }
  render();
}
function findObject(i) {
  objectIndex = i;
  showDock("Harness");
  $("#dock .focus")?.scrollIntoView({ block: "nearest", inline: "center" });
}
function forkObject(i, author = "You") {
  objectIndex = i;
  const o = objects[i];
  o.draft ??= draftFor(
    i,
    author,
    author === "You" ? o.value : Math.max(bounds[i][0], o.value - 3),
  );
  if (!customizing) editMode();
  findObject(i);
  openRail("Variants");
}
function reviewCompact() {
  objectIndex = 2;
  openRail("Variants");
}
function agentFork() {
  const i = rail === "Agents" ? 3 : layer;
  forkObject(i, people[team < 0 ? 1 : team][0]);
}
function harnessShelf(panel) {
  panel.insertAdjacentHTML(
    "beforeend",
    `<div class="objects">${join(objects, (o, i) => `<button class="provider ${objectIndex === i ? "focus" : ""}" onclick="objectIndex=${i};openRail('Variants');renderDock()">${icon(o.i)}<strong>${o.title}</strong><small>${o.type} · r${o.rev}</small><small>${o.draft ? "◈ Draft" : "↳ Fork in place"}</small></button>`)}</div>`,
  );
}
function readValue(o, i) {
  try {
    const parsed = JSON.parse(o.draft.source),
      v = parsed[o.field];
    if (
      Object.keys(parsed).length === 1 &&
      Number.isInteger(v) &&
      v >= bounds[i][0] &&
      v <= bounds[i][1]
    )
      return v;
  } catch {}
  return null;
}
function selection() {
  return objects.filter((o) => o.draft?.selected);
}
function validSelection() {
  return (
    selection().length &&
    selection().every(
      (o) =>
        o.rev === o.draft.base && readValue(o, objects.indexOf(o)) !== null,
    )
  );
}
function projectValues() {
  const values = objects.map((o, i) =>
    previewing && o.draft?.selected ? readValue(o, i) : o.value,
  );
  ["row", "font", "tile", "room", "floating", "avatar"].forEach((n, i) =>
    document.body.style.setProperty("--" + n, values[i] + "px"),
  );
  document.body.classList.toggle("candidate", previewing);
  if (typeof drawTower === "function" && $("#world")) drawTower();
}
function variants() {
  const o = objects[objectIndex],
    d = o.draft;
  $("#railBody").innerHTML =
    `<div class="pad"><div class="toolbar"><h3>Object variants</h3><div class="space"></div>${glyph("locate", "findObject(objectIndex)", "Show in asset browser")}</div><select aria-label="Workspace object" onchange="objectIndex=+this.value;variants();renderDock()">${join(objects, (a, i) => `<option value="${i}" ${i === objectIndex ? "selected" : ""}>${a.title} · r${a.rev}</option>`)}</select><div class="lineage">${icon(o.i)}<div><strong>${o.key}</strong><small>Selected revision r${o.rev} · g${generation}</small></div></div>${d ? `<div class="change"><small>Variant · ${d.author} · base r${d.base}</small><input aria-label="Variant name" value="${esc(d.name)}" oninput="objects[objectIndex].draft.name=this.value;selectionBar()"><textarea aria-label="Object recipe" spellcheck="false" oninput="objects[objectIndex].draft.source=this.value;resetPreview()">${esc(d.source)}</textarea><small>${o.field}: ${o.value} → integer ${bounds[objectIndex].join("–")}</small></div>` : `<p>Fork a new object from this revision without changing its upstream.</p>${btn("Fork in place", "fork", "forkObject(objectIndex)", "primary")} ${btn("With Mina", "spark", "forkObject(objectIndex,'Mina')", "outline")}`}<hr><div id="selection"></div><hr><h4>Automatic backups</h4>${join(o.history, (h, i) => `<div class="toolbar"><small>${h.key} · r${h.rev} · ${h.value}</small>${glyph("sync", `restoreObject(${i})`, "Restore as draft")}</div>`) || "<small>A snapshot is kept before each local apply.</small>"}</div>`;
  selectionBar();
}
function selectionBar() {
  const box = $("#selection");
  if (!box) return;
  box.innerHTML = `<div class="toolbar"><strong>Selection</strong><div class="space"></div><small>${selection().length} ${selection().length === 1 ? "change" : "changes"}</small></div>${join(objects, (o, i) => (o.draft ? `<label class="pick"><input type="checkbox" ${o.draft.selected ? "checked" : ""} onchange="objects[${i}].draft.selected=this.checked;resetPreview()"><span>${esc(o.draft.name)}<small>${o.title} · ${o.value} → ${readValue(o, i) ?? "invalid"}</small></span></label>` : ""))}<small>${previewing ? "Preview only · base unchanged" : validSelection() ? "Ready to preview" : selection().length ? "Invalid recipe or stale revision" : "Select a draft to preview"}</small><div class="toolbar actions"><button class="outline" ${validSelection() ? "" : "disabled"} onclick="previewing=!previewing;projectValues();selectionBar()">${previewing ? "Revert preview" : "Preview"}</button><button class="primary" ${previewing ? "" : "disabled"} onclick="applyForks()">Apply locally</button></div>`;
}
function resetPreview() {
  previewing = false;
  projectValues();
  selectionBar();
}
function applyForks() {
  if (!previewing || !validSelection()) return;
  for (const o of selection()) {
    o.history.unshift({ key: o.key, rev: o.rev, value: o.value });
    o.value = readValue(o, objects.indexOf(o));
    o.rev++;
    o.key = `local/${o.cap}-${o.rev}`;
    o.draft = null;
  }
  generation++;
  previewing = false;
  projectValues();
  render();
}
function restoreObject(i) {
  const o = objects[objectIndex];
  o.draft = draftFor(objectIndex, "You", o.history[i].value);
  o.draft.name = "Restore r" + o.history[i].rev;
  resetPreview();
  variants();
}
