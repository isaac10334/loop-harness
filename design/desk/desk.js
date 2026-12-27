const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  contributions = [];
function contribute(tool) {
  contributions.push({ ...tool, enabled: true });
}
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (label, i, action, cls = "", title = label) =>
  `<button class="${cls}" title="${esc(title)}" aria-label="${esc(title)}" onclick="${action}">${i ? icon(i) : ""}${label}</button>`;
const join = (arr, fn) => arr.map(fn).join("");
const sources = [
  ["Loop Cloud", "cloud", "orbit / art"],
  ["Local files", "local", "Studio / Assets"],
  ["Provider outputs", "box", "This workspace"],
];
const files = [
  "Signal Ridge",
  "Mira Vale",
  "Red Frontier",
  "Harbor Light",
  "Neon District",
  "Kai Ren",
  "Blue Summit",
  "Solar Fields",
  "Nyx Station",
].map((name, i) => ({
  name,
  src: [0, 2, 1, 0, 2, 1, 1, 0, 2][i],
  seed: i + 1,
  scene: [0, 0, 1, 2, 3, 0, 4, 5, 3][i],
  portrait: i === 1 || i === 5,
  ...(i === 5
    ? {
        style: 1,
        sky: "#5eacc0",
        coat: "#263559",
        skin: "#884739",
        hair: "#171321",
      }
    : {}),
  star: i === 1 || i === 3,
}));
let page = 0,
  tab = 0,
  query = "",
  list = false,
  alpha = false,
  selected = null,
  serial = 0;
const folders = ["Art direction", "Characters", "Environments", "Starred"];
const views = folders.map(() => ({
  on: [true, true, true],
  sync: true,
  events: ["View resolved", "Sources connected"],
  hook: "star(asset)",
  armed: false,
}));
const view = () => views[page],
  active = () => contributions.filter((p) => p.enabled);
function matches(f, i) {
  return [true, f.portrait, !f.portrait, f.star][i];
}
function project(i) {
  return files.filter((f) => matches(f, i) && views[i].on[f.src]);
}
function log(v, msg) {
  v.events.unshift(msg);
}
function go(i) {
  page = i;
  selected = null;
  query = "";
  tab = 0;
  document.body.classList.remove("navOpen");
  render();
  $("main").scrollTop = 0;
}
function toggle(which) {
  document.body.classList.toggle(which + "Open");
  document.body.classList.remove(which === "nav" ? "inspectOpen" : "navOpen");
}
function render() {
  $("header").innerHTML =
    `${btn("", "menu", "toggle('nav')", "mobile", "Navigation")}<div class="brand"><img src="assets/loop.svg" alt="">Loop Harness</div><div class="crumb">Orbit Studio ${icon("right")} <strong>${folders[page]}</strong></div><div class="space"></div><label class="searchbar">${icon("search")}<input type="search" placeholder="Search this view" aria-label="Search this view" value="${esc(query)}" oninput="query=this.value;gallery()"><kbd>/</kbd></label>${btn("", "panel", "toggle('inspect')", "", "Toggle inspector")}`;
  $("nav").innerHTML =
    `<div class="project"><b>O</b><div>Orbit Studio<small>Creative workspace</small></div></div><h4>Workspace</h4>${btn("Starred", "star", "go(3)", page === 3 ? "active" : "")}${btn("Art direction", "stack", "go(0)", !page ? "active" : "")}<div class="nested">${join([1, 2], (i) => btn(folders[i], "folder", `go(${i})`, page === i ? "active" : ""))}</div><h4>Creative tools</h4>${join(contributions, (p, i) => (p.enabled ? btn(esc(binding(p).title), p.icon, `openTool(${i})`, "plugin") : "")) || "<small>All tools disabled</small>"}<h4>Development</h4>${btn("Providers", "box", "providers()")}${btn("Provider IDE", "code", "studio(0)")}<div class="space"></div><div class="user"><b>OS</b>Orbit Studio <small>Local</small></div>`;
  $("main").innerHTML =
    `<section class="toolbar"><h1>${folders[page]}</h1><div class="space"></div>${active().length ? btn("Create", "plus", "create()", "primary") : ""}</section><section class="toolbar sub"><span id="count"></span><div class="space"></div>${btn(alpha ? "Name" : "Recent", "sort", "alpha=!alpha;render()", "", "Change sort order")}<div class="switch">${btn("", "grid", "list=false;render()", list ? "" : "chosen", "Grid")}${btn("", "list", "list=true;render()", list ? "chosen" : "", "List")}</div></section><div id="gallery"></div>`;
  gallery();
  inspect();
  $("footer").innerHTML =
    `<em></em> ${view().sync ? "Synced" : "Sync paused"} <span>·</span> Loop Cloud <div class="space"></div>${icon("box")} ${active().length} active providers <span>·</span> Offline prototype`;
}
const cache = new WeakMap();
function gallery() {
  let shown = project(page).filter((f) =>
    f.name.toLowerCase().includes(query.toLowerCase()),
  );
  if (alpha) shown.sort((a, b) => a.name.localeCompare(b.name));
  $("#count").textContent =
    `${shown.length} items   /   ${view().on.filter(Boolean).length} sources`;
  const grid = $("#gallery");
  grid.className = list ? "rows" : "";
  grid.innerHTML =
    join(
      shown,
      (f) =>
        `<button class="tile ${selected === f ? "selected" : ""}" onclick="selectFile(${files.indexOf(f)})"><div class="art">${f.star ? icon("star") : ""}</div><div class="caption"><strong>${esc(f.name)}</strong><span title="${sources[f.src][0]}">${icon(sources[f.src][1])}</span></div><small>${f.portrait ? "Character" : "Image"} · ${sources[f.src][0]}</small></button>`,
    ) || "<p>No matches. Check your search or connected sources.</p>";
  shown.forEach((f, i) => {
    if (!cache.has(f)) {
      let canvas = document.createElement("canvas");
      paint(canvas, f);
      cache.set(f, canvas);
    }
    grid.children[i].firstChild.append(cache.get(f));
  });
}
function selectFile(i) {
  selected = files[i];
  document.body.classList.remove("inspectOpen");
  if (innerWidth <= 1000) toggle("inspect");
  gallery();
  inspect();
}
function inspect() {
  const v = view();
  $("aside").innerHTML =
    `<section class="toolbar"><h3>Inspector</h3><div class="space"></div>${btn("", "close", "toggle('inspect')", "", "Close inspector")}</section>` +
    (selected
      ? `<canvas></canvas><h2>${esc(selected.name)}</h2><p>${sources[selected.src][0]} · 1200 × 800</p>${btn(selected.star ? "Unstar" : "Star", "star", "favorite()", "outline")} ${btn("View folder", "folder", "selected=null;render()", "outline")}<p><a download="print.png" href="${cache.get(selected).toDataURL()}">Download print ↓</a></p>`
      : `<div class="tabs">${join(["Sources", "Events", "Hooks"], (t, i) => btn(t, "", `tab=${i};inspect()`, tab === i ? "current" : ""))}</div>` +
        [
          sourcePanel(v),
          `<h4>View history</h4>${join(v.events, (e) => `<p class="event">${icon("clock")}${esc(e)}</p>`)}`,
          hooks(v),
        ][tab]);
  if (selected) paint($("aside canvas"), selected);
}
function favorite() {
  selected.star = !selected.star;
  log(view(), `${selected.star ? "Starred" : "Unstarred"} ${selected.name}`);
  if (!matches(selected, page)) selected = null;
  render();
}
function sourcePanel(v) {
  return `<div class="map">${join(sources, ([, i], j) => `<b class="node n${j} ${v.on[j] ? "" : "off"}">${icon(i)}</b>`)}<svg viewBox="0 0 200 100" preserveAspectRatio="none">${join([0, 1, 2], (j) => `<path d="M${26 + j * 74} 20 V30 Q${26 + j * 74} 51 ${63 + j * 37} 51 T100 80" stroke="${v.on[j] ? "#9985ff" : "#ddd"}" fill="none"/>`)}</svg><b class="target">${icon("folder")}</b></div><h3>${folders[page]}</h3><small>Dynamic view · ${project(page).length} items</small><hr><h4>Connected sources</h4>${join(sources, ([name, i, path], j) => `<div class="source"><b class="n${j}">${icon(i)}</b><div>${name}<small>${path}</small></div><input aria-label="${name}" type="checkbox" ${v.on[j] ? "checked" : ""} onchange="changeSource(${j})"></div>`)}<hr><div class="source">${icon("sync")}<div>Auto-sync<small>${v.sync ? "Up to date" : "Local changes only"}</small></div><input type="checkbox" aria-label="Auto-sync" ${v.sync ? "checked" : ""} onchange="view().sync=!view().sync;log(view(),view().sync?'Sync resumed':'Sync paused');render()"></div><hr>${btn(`${v.armed ? "1 active hook" : "Configure hooks"}`, "bolt", "tab=2;inspect()", "link")}`;
}
function changeSource(i) {
  const v = view();
  v.on[i] = !v.on[i];
  log(
    v,
    sources[i][0] + (v.on[i] ? " connected" : " hidden · originals retained"),
  );
  render();
}
function hooks(v) {
  return `<h4>When</h4><p>New output enters this view</p><h4>Run script</h4><textarea id="hook" oninput="view().draft=this.value">${esc(v.draft ?? v.hook)}</textarea><p>Try <code>star(asset)</code> or <code>log(asset)</code>. Only these two commands are simulated.</p>${btn("Save & enable", "bolt", "saveHook()", "primary")} ${v.armed ? btn("Disable", "", "view().armed=false;inspect()", "outline") : ""}<p id="feedback">${v.armed ? "Enabled: " + v.hook : "Disabled"}</p>`;
}
function saveHook() {
  let v = view(),
    s = $("#hook").value.trim();
  if (!["star(asset)", "log(asset)"].includes(s)) {
    $("#feedback").textContent = "Unknown command. Hook unchanged.";
    return;
  }
  v.hook = s;
  v.armed = true;
  log(v, "Hook enabled: " + s);
  inspect();
}
function modal(title, html) {
  dialog.innerHTML = `<section class="toolbar"><h2>${esc(title)}</h2><div class="space"></div>${btn("", "close", "dialog.close()", "", "Close")}</section>${html}`;
  if (!dialog.open) dialog.showModal();
}
function create() {
  modal(
    "Create in Orbit Studio",
    join(contributions, (p, i) =>
      p.enabled
        ? btn(esc(binding(p).title), p.icon, `openTool(${i})`, "option")
        : "",
    ) || btn("Enable providers", "box", "providers()", "option"),
  );
}
const binding = (p) => p.pin || p.base;
function openTool(i) {
  const p = contributions[i];
  if (!p.enabled) return;
  const config = binding(p);
  modal(
    config.title,
    `<small>${esc(p.id)} · ${p.pin ? "Local fork" : "Built-in"} · Sample output</small><canvas></canvas><form>${p.form(config)}<section class="toolbar"><button class="outline" type="button">${icon("sync")}Preview</button><div class="space"></div><button class="primary">${views[0].on[2] ? "Add to Art direction" : "Reconnect outputs & add"}</button></section></form>`,
  );
  const form = $("dialog form");
  let sample;
  function preview() {
    sample = p.sample(Object.fromEntries(new FormData(form)), config, ++serial);
    paint($("dialog canvas"), sample);
  }
  preview();
  form.oninput = preview;
  form.querySelector("button").onclick = preview;
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = { ...sample, src: 2 };
    files.unshift(f);
    if (!views[0].on[2]) {
      views[0].on[2] = true;
      log(views[0], "Provider outputs reconnected for new asset");
    }
    views.forEach((v, j) => {
      if (v.on[2] && matches(f, j)) {
        log(v, "Added " + f.name);
        if (v.armed) {
          if (v.hook === "star(asset)") f.star = true;
          log(v, v.hook + " · " + f.name);
        }
      }
    });
    dialog.close();
    alpha = false;
    go(0);
  };
}
function providers() {
  modal(
    "Providers",
    `<p>Built-in tools contribute their own commands, forms and previews. Disable one to remove its surfaces without deleting its outputs.</p>${join(contributions, (p, i) => `<div class="source">${icon(p.icon)}<div>${esc(binding(p).title)}<small>${p.id} · ${p.pin ? "Fork" : "Built-in"}</small></div><input type="checkbox" aria-label="Enable ${p.id}" ${p.enabled ? "checked" : ""} onchange="contributions[${i}].enabled=this.checked;render()"></div>${btn("Fork & edit", "fork", `studio(${i})`, "outline")} ${p.pin ? btn("Restore built-in", "sync", `restore(${i})`, "outline") : ""}<hr>`)}`,
  );
}
function restore(i) {
  contributions[i].pin = null;
  render();
  providers();
}
function studio(i) {
  const p = contributions[i];
  if (!p) return providers();
  modal(
    "Provider IDE",
    `<select aria-label="Provider" onchange="studio(+this.value)">${join(contributions, (a, j) => `<option value="${j}" ${i === j ? "selected" : ""}>${a.id} / local fork</option>`)}</select><h4>Component recipe · JSON</h4><textarea id="recipe" spellcheck="false" oninput="contributions[${i}].draft=this.value;$('#receipt').textContent=''">${esc(p.draft ?? JSON.stringify(binding(p), null, 2))}</textarea><small>Wasm Component simulation · ${p.contract}</small><p>Change the title or defaults. Preview uses substitute data with no file or network grants.</p>${btn("Build preview", "code", `build(${i})`, "primary")}<div id="receipt"></div>`,
  );
}
function build(i) {
  const p = contributions[i],
    r = $("#receipt");
  try {
    const cfg = JSON.parse($("#recipe").value);
    if (
      !cfg ||
      typeof cfg.title !== "string" ||
      !cfg.title.trim() ||
      cfg.title.length > 32 ||
      Object.keys(cfg).sort().join() !== Object.keys(p.base).sort().join() ||
      !p.valid(cfg)
    )
      throw Error();
    r.innerHTML = `<hr><strong>${esc(binding(p).title)} → ${esc(cfg.title)}</strong><p>Preview #${++serial} · No new grants · No state migration</p><canvas></canvas><button class="primary">Use fork in this desk</button>`;
    paint($("#receipt canvas"), p.sample({}, cfg, serial));
    $("#receipt button").onclick = () => {
      p.pin = cfg;
      p.enabled = true;
      render();
      providers();
    };
    r.scrollIntoView({ block: "nearest" });
  } catch {
    r.textContent =
      "Build rejected. Check JSON, title and defaults. Extra fields and grants are denied.";
  }
}
document.addEventListener("keydown", (e) => {
  if (
    !dialog.open &&
    e.key === "/" &&
    e.target.tagName !== "INPUT" &&
    e.target.tagName !== "TEXTAREA"
  ) {
    e.preventDefault();
    $(".searchbar input").focus();
  }
});
