Object.assign(paths, {
  wire: "M3 6H8M14 6H21M3 18H12M18 18H21M14 6A3 3 0 1 1 8 6A3 3 0 1 1 14 6M18 18A3 3 0 1 1 12 18A3 3 0 1 1 18 18",
  play: "M6 4L20 12L6 20Z",
  terminal: "M4 6L10 12L4 18M12 18H21",
  file: "M5 3H14L19 8V21H5ZM14 3V8H19",
  git: "M6 8V16M6 16Q6 12 12 12T18 8M9 5A3 3 0 1 1 3 5A3 3 0 1 1 9 5M9 19A3 3 0 1 1 3 19A3 3 0 1 1 9 19M21 5A3 3 0 1 1 15 5A3 3 0 1 1 21 5",
});
const documents = {
  "src/scenes/ridge.ts": `import { defineScene } from '@orbit/engine';
import { palette } from '../theme';
import { resolve } from '../assets';

// Compose a scene from the active workspace
export const ridge = defineScene({
  id: 'signal-ridge',
  title: 'Signal Ridge',
  palette: palette.dusk,
  size: [1200, 800],

  async mount(ctx) {
    const sky = await resolve('Signal Ridge');
    const pilot = await resolve('Mira Vale');

    ctx.layer('background', sky);
    ctx.layer('foreground', pilot, {
      anchor: 'bottom-right',
      scale: 0.75,
    });

    return () => ctx.dispose();
  },
});`,
  "src/scenes/harbor.ts": `import { defineScene } from '@orbit/engine';

export const harbor = defineScene({
  title: 'Harbor Light',
  size: [1200, 800],
});`,
  "src/scenes/index.ts": `export { ridge } from './ridge';\nexport { harbor } from './harbor';`,
  "src/assets.ts": `export async function resolve(name: string) {\n  return workspace.assets.lookup(name);\n}`,
  "src/theme.ts": `export const palette = {\n  dusk: ['#484889', '#ffae83'],\n  ocean: ['#1387a1', '#ffe3b0'],\n};`,
  "src/main.ts": `import { ridge } from './scenes';\n\napp.start(ridge);`,
  "tests/scenes/ridge.test.ts": `test('scene loads', () => {\n  expect(ridge.title).toBe('Signal Ridge');\n});`,
  "package.json": JSON.stringify(
    { name: "orbit-studio", version: "1.2.0", private: true },
    null,
    2,
  ),
  "README.md":
    "# Orbit Studio\n\nAn illustrated world built from workspace assets.",
};
const names = Object.keys(documents),
  texts = Object.values(documents),
  baseline = texts.slice();
baseline[0] = texts[0].replace("0.75", "0.5");
baseline[4] = texts[4].replace("#ffae83", "#ff9870");
let current = 0,
  opened = [0, 4],
  editing = true,
  side = 0,
  reverse = false,
  dock = "Assets",
  filter = "",
  kind = 0,
  spot = null,
  previewAsset = files[0],
  output = [
    "Orbit Studio  /  simulated terminal",
    "Try build, test, status or clear.",
  ];
const staged = new Map(),
  closed = new Set(["tests"]),
  panels = ["Explorer", "Engine", "Tasks"];
const feeds = [
  ["Project files", "folder", "fs.tree", "Local filesystem", "Cloud snapshot"],
  ["Collections", "stack", "workspace.view", "Loop Cloud", "Favorites only"],
  [
    "Creative tools",
    "spark",
    "tools.list",
    "Creative registry",
    "Enabled forks",
  ],
  [
    "Workspace engine",
    "stack",
    "workspace.engine",
    "Orbit Cloud",
    "Local projection",
  ],
  ["Automation", "bolt", "tasks.run", "Orbit runner"],
].map(([title, i, cap, ...choices]) => ({
  title,
  i,
  cap,
  choices,
  choice: 0,
  on: true,
}));
const feedsByTab = [[0, 1, 2], [3], [4]],
  short = (i) => names[i].split("/").pop(),
  modified = (i) => texts[i] !== baseline[i],
  isStaged = (i) => staged.has(i) && staged.get(i) === texts[i];
function group(label, key, body, cat = false) {
  const shut = closed.has(key);
  return `<div class="${cat ? "category" : "branch"}"><button aria-expanded="${!shut}" onclick="fold('${key}')">${icon(shut ? "right" : "down")}${cat ? "" : icon("folder")}${label}</button>${shut ? "" : `<div>${body}</div>`}</div>`;
}
function fold(key) {
  closed.has(key) ? closed.delete(key) : closed.add(key);
  sidebar();
}
function line(title, i, action, active = false, extra = "") {
  return `<button class="leaf ${active ? "active" : ""}" onclick="${action}">${icon(i)}<span>${esc(title)}</span>${extra}</button>`;
}
function tree(ids, path = "") {
  const dirs = new Map(),
    leaves = [];
  for (const id of ids) {
    const parts = names[id].slice(path.length).split("/");
    if (parts.length === 1) leaves.push(id);
    else {
      if (!dirs.has(parts[0])) dirs.set(parts[0], []);
      dirs.get(parts[0]).push(id);
    }
  }
  return (
    join([...dirs], ([k, children]) =>
      group(k, path + k, tree(children, path + k + "/")),
    ) + join(leaves, fileLine)
  );
}
function fileLine(i) {
  return line(
    short(i),
    short(i).endsWith("ts") ? "code" : "file",
    `openDoc(${i})`,
    editing && !towerOpen && current === i,
    modified(i) ? `<mark>${isStaged(i) ? "S" : "M"}</mark>` : "",
  );
}
function feedBody(id) {
  switch (id) {
    case 0:
      return tree(
        names
          .map((_, i) => i)
          .filter((i) => !feeds[0].choice || names[i].startsWith("src/")),
      );
    case 1:
      return join(folders, (name, i) =>
        feeds[1].choice && i !== 3
          ? ""
          : line(
              name,
              i === 3 ? "star" : "stack",
              `go(${i})`,
              !editing && page === i,
              `<small>${project(i).length}</small>`,
            ),
      );
    case 2:
      return (
        join(contributions, (p, i) =>
          p.enabled && (!feeds[2].choice || p.pin)
            ? line(binding(p).title, p.icon, `openTool(${i})`, false, "")
            : "",
        ) || "<p>No matching tools</p>"
      );
    case 3:
      return join([false, true], (flag) =>
        group(
          flag ? "Staged" : "Changes",
          "git" + flag,
          join(names, (_, i) =>
            modified(i) && isStaged(i) === flag
              ? `<div class="toolbar">${fileLine(i)}${btn("", flag ? "close" : "plus", `stage(${i})`, "", flag ? "Unstage" : "Stage")}</div>`
              : "",
          ) || "<p>No files</p>",
        ),
      );
    case 4:
      return (
        line("Plan & review", "fork", "openRail('Plan')") +
        line("Session guide", "list", "workSlice()") +
        ["build", "test", "status"]
          .map((task) => line(task, "play", `runFixture('${task}')`))
          .join("")
      );
  }
}
function wiring(id) {
  const f = feeds[id];
  return `<article><div class="toolbar">${glyph("locate", `reveal(${id})`, "Show in asset browser")}${icon(f.i)}<strong>${f.title}</strong><input type="checkbox" aria-label="Connect ${f.title}" ${f.on ? "checked" : ""} onchange="feeds[${id}].on=this.checked;sidebar();renderDock()"></div><code>${f.cap}</code><select aria-label="${f.title} provider" onchange="feeds[${id}].choice=+this.value;sidebar();renderDock()">${join(f.choices, (c, j) => `<option value="${j}" ${j === f.choice ? "selected" : ""}>${c}</option>`)}</select></article>`;
}
function sidebar() {
  const old = $("#branches")?.scrollTop || 0;
  $("nav").innerHTML =
    `<div class="strip">${join(panels, (s, i) => btn(s, ["folder", "stack", "bolt"][i], `side=${i};sidebar()`, side === i ? "here" : ""))}</div><div class="toolbar sideTitle"><strong>${reverse ? "Sidebar wiring" : panels[side]}</strong><div class="space"></div>${panelTools(0)}${glyph(reverse ? "sync" : "wire", "flip()", reverse ? "Back" : "Wiring")}</div><section id="branches">${side === 1 && !reverse ? enginePanel() : join(feedsByTab[side], (id) => (reverse ? wiring(id) : feeds[id].on ? group(feeds[id].title, "feed" + id, feedBody(id), true) : "")) || "<p>No sources connected. Open Wiring to reconnect.</p>"}</section><div class="foottools">${btn("Providers", "box", "providers()")}${btn("Provider IDE", "code", "studio(0)")}</div>`;
  if (side === 0 && !reverse)
    $("#branches").insertAdjacentHTML(
      "afterbegin",
      group(
        "Hosted tools",
        "hosted",
        line("Wizard Tower", "box", "towerTab()", towerOpen) +
          (pinned ? line("Session guide", "list", "workSlice()") : ""),
      ),
    );
  $("#branches").scrollTop = old;
}
function flip() {
  reverse = !reverse;
  sidebar();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    $("#branches").animate(
      [
        { opacity: 0.35, transform: "perspective(700px) rotateY(-15deg)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 160, easing: "ease-out" },
    );
}
function render() {
  $("header").innerHTML =
    `${btn("", "menu", "toggle('nav')", "mobile", "Navigation")}<div class="brand"><img src="assets/loop.svg" alt="">Loop Harness</div>${workspaceBar()}<div class="space"></div>${editing ? btn("Quick open", "search", "quick()", "quick") : `<label class="searchbar">${icon("search")}<input type="search" placeholder="Search this view" aria-label="Search this view" value="${esc(query)}" oninput="query=this.value;gallery()"></label>`}<div class="space"></div>${glyph("play", "runFixture('build')", "Run")}${railTools()}${btn("", "terminal", "showDock('Terminal')", "", "Terminal")}${btn("", "panel", "inspector()", "", "Toggle inspector")}`;
  sidebar();
  $("main").className = editing ? "editor" : "";
  if (towerOpen) towerSurface();
  else if (editing) editor();
  else renderGallery();
  $("main").insertAdjacentHTML(
    "afterbegin",
    `<div class="strip docs">${btn("Wizard Tower", "box", "towerTab()", towerOpen ? "here" : "")}${join(opened, (i) => btn(short(i), "code", `openDoc(${i})`, editing && !towerOpen && current === i ? "here" : ""))}${btn(folders[page], "stack", `go(${page})`, editing ? "" : "here")}<div class="space"></div>${panelTools(1)}</div>`,
  );
  $(".docs .here")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  renderDock();
  renderRail();
  $("footer").innerHTML =
    `${icon("stack")} Orbit Studio · g${generation} <span>·</span><em></em>${view().sync ? "Synced" : "Sync paused"}<div class="space"></div>${btn("Asset browser", "grid", "showDock('Assets')")}${icon("box")} ${active().length} providers <span>·</span> Offline prototype`;
}
function openDoc(i) {
  towerOpen = false;
  if (!rail) openRail("Agents");
  current = i;
  editing = true;
  if (!opened.includes(i)) opened.push(i);
  document.body.classList.remove("navOpen");
  render();
}
function quick() {
  modal(
    "Open file",
    '<input type="search" placeholder="Find a file…" oninput="filterDocs(this.value)"><div id="hits"></div>',
  );
  filterDocs("");
  $("dialog input").focus();
}
function filterDocs(q) {
  $("#hits").innerHTML = join(names, (n, i) =>
    n.toLowerCase().includes(q.toLowerCase())
      ? line(n, "code", `dialog.close();openDoc(${i})`)
      : "",
  );
}
