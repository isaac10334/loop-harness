function editor() {
  $("main").innerHTML =
    `<div class="trail">${names[current].split("/").map(esc).join(icon("right"))}<div class="space"></div><span id="state"></span></div><div class="sheet"><pre id="syntax" aria-hidden="true"></pre><textarea aria-label="Source editor" id="sourceText" spellcheck="false" wrap="off" onscroll="scrollCode()" oninput="editBuffer(this.value)"></textarea></div>`;
  $("#sourceText").value = texts[current];
  highlight();
  preview();
}
function scrollCode() {
  const t = $("#sourceText");
  $("#syntax").style.transform =
    `translate(${-t.scrollLeft}px,${-t.scrollTop}px)`;
}
function highlight() {
  const text = texts[current];
  $("#syntax").innerHTML = join(
    text.split("\n"),
    (s, i) =>
      `<span class="ln">${i + 1}</span>` +
      esc(s).replace(
        /(\/\/.*|&quot;.*?&quot;|'[^']*')|\b(import|from|export|async|await|return|const|function|string)\b|(\w+)(?=\()|(\b\d+\b)/g,
        (t, a, b, c) =>
          `<i class="${a ? (t.startsWith("/") ? "comment" : "str") : b ? "kw" : c ? "fn" : "num"}">${t}</i>`,
      ) +
      "\n",
  );
  $("#state").textContent = isStaged(current)
    ? "Staged"
    : modified(current)
      ? "Modified"
      : "Unchanged";
  scrollCode();
}
function editBuffer(s) {
  texts[current] = s;
  staged.delete(current);
  highlight();
  outline();
  sidebar();
}
function stage(i) {
  if (isStaged(i)) staged.delete(i);
  else staged.set(i, texts[i]);
  sidebar();
  if (editing && !towerOpen) highlight();
}
function preview() {
  const a = previewAsset;
  $("aside").innerHTML =
    `<div class="toolbar"><h3>Inspector</h3><div class="space"></div>${btn("", "close", "toggle('inspect')", "", "Close inspector")}</div><h4>Asset preview</h4><canvas></canvas><div class="toolbar"><strong>${esc(a.name)}</strong><div class="space"></div>${btn("", "image", `go(0);selectFile(${files.indexOf(a)})`, "", "Open asset")}</div><dl><dt>Dimensions</dt><dd>1200 × 800</dd><dt>Source</dt><dd>${sources[a.src][0]}</dd><dt>Type</dt><dd>${a.portrait ? "Character" : "Image"}</dd></dl><hr><h4>File outline</h4><div id="outline"></div><hr><h4>Workspace</h4>${line("Art direction", "stack", "go(0)")}${line("Provider IDE", "box", "studio(0)")}`;
  paint($("aside canvas"), a);
  outline();
}
function outline() {
  let items = [];
  texts[current].split("\n").forEach((l, i) => {
    const m = l.match(/(?:const |function |async )(\w+)|^  (\w+):/);
    if (m) items.push(line(m[1] || m[2], m[1] ? "box" : "code", `jump(${i})`));
  });
  $("#outline").innerHTML = items.join("") || "<small>No symbols</small>";
}
function jump(i) {
  const t = $("#sourceText"),
    start =
      texts[current].split("\n").slice(0, i).join("\n").length + (i ? 1 : 0);
  t.focus();
  t.setSelectionRange(start, start + texts[current].split("\n")[i].length);
  t.scrollTop = Math.max(0, i * 21 - 80);
}
function runFixture(s) {
  const cmd = s.trim();
  output.push("› " + cmd);
  switch (cmd) {
    case "clear":
      output = [];
      break;
    case "status":
      output.push(
        ...names
          .map((name, i) =>
            modified(i)
              ? `${isStaged(i) ? "Staged" : "Modified"}  ${name}`
              : "",
          )
          .filter(Boolean),
      );
      break;
    case "build":
    case "test":
      output.push(
        "Simulation only · " +
          (texts.some((t) => !t.trim())
            ? "Failed: empty document"
            : cmd === "build"
              ? "Build preview ready · no files emitted"
              : "Fixture check passed · all buffers non-empty"),
      );
      break;
    default:
      output.push("Available: build, test, status, clear");
  }
  document.body.classList.remove("navOpen");
  showDock("Terminal");
  $("#consoleInput").focus();
  $("#log").scrollTop = $("#log").scrollHeight;
}
function reveal(i) {
  spot = i;
  kind = 3;
  filter = "";
  document.body.classList.remove("navOpen");
  showDock("Assets");
}
function showDock(d) {
  const enter = !dock;
  dock = d;
  renderDock();
  if (enter && d && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    $("#dock").animate(
      [
        { transform: "translateY(14px)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 180, easing: "ease-out" },
    );
}
function renderDock() {
  const panel = $("#dock");
  panel.hidden = !dock;
  if (!dock) return;
  panel.innerHTML = `<div class="strip">${join(["Assets", "Harness", "Terminal"], (t, i) => btn(t, ["grid", "box", "terminal"][i], `showDock('${t}')`, dock === t ? "here" : ""))}<div class="space"></div>${dock === "Assets" ? `<label class="searchbar">${icon("search")}<input type="search" aria-label="Filter assets" placeholder="Filter assets" value="${esc(filter)}" oninput="filter=this.value;assets()"></label>` : ""}${panelTools(2)}${btn("", "close", "showDock('')", "", "Close drawer")}</div>`;
  if (dock === "Harness") {
    harnessShelf(panel);
    return;
  }
  if (dock === "Terminal") {
    panel.insertAdjacentHTML(
      "beforeend",
      `<pre id="log">${esc(output.join("\n"))}</pre><form onsubmit="event.preventDefault();runFixture(this.elements[0].value)">› <input id="consoleInput" aria-label="Simulated terminal" placeholder="Simulated · build, test, status, clear" autocomplete="off"></form>`,
    );
    return;
  }
  panel.insertAdjacentHTML(
    "beforeend",
    '<div class="shelf"><div id="types"></div><div id="cards"></div></div>',
  );
  assets();
}
function inspectFeed(i) {
  spot = i;
  side = feedsByTab.findIndex((ids) => ids.includes(i));
  reverse = true;
  sidebar();
  if (innerWidth <= 780) toggle("nav");
  const article =
    document.querySelectorAll("nav article")[feedsByTab[side].indexOf(i)];
  article.querySelector("select").focus();
  assets();
}
function assets() {
  const cards = $("#cards");
  cards.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!direction) return;
    e.preventDefault();
    const boxes = Array.from(cards.children, (item, i) => ({
      key: String(i), rect: item.getBoundingClientRect(),
    }));
    const next = nearestInDirection(e.target.getBoundingClientRect(), boxes, direction);
    cards.children[next]?.focus();
  };
  cards.onwheel = (e) => {
    if (!e.deltaX && cards.scrollWidth > cards.clientWidth) {
      e.preventDefault();
      cards.scrollLeft += e.deltaY;
    }
  };
  $("#types").innerHTML = join(
    ["All assets", "Images", "Characters", "Providers"],
    (s, i) =>
      btn(
        s,
        ["grid", "image", "person", "box"][i],
        `kind=${i};spot=null;filter='';renderDock()`,
        kind === i ? "active" : "",
      ),
  );
  const hit = (name) => name.toLowerCase().includes(filter.toLowerCase());
  if (kind === 3) {
    cards.innerHTML =
      join(feeds, (f, i) =>
        hit(f.choices[f.choice] + " " + f.cap)
          ? `<button class="provider ${spot === i ? "focus" : ""}" onclick="inspectFeed(${i})">${icon(f.i)}<strong>${f.choices[f.choice]}</strong><small>${f.cap}</small><small>${f.on ? "Connected" : "Disconnected"}</small></button>`
          : "",
      ) +
      join(contributions, (p, i) =>
        hit(p.id + " " + p.contract)
          ? `<button class="provider" onclick="studio(${i})">${icon(p.icon)}<strong>${p.id}</strong><small>${p.contract}</small><small>${p.enabled ? "Enabled" : "Disabled"}</small></button>`
          : "",
      );
    cards
      .querySelector(".focus")
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  } else {
    const visible = files.filter(
      (f) => hit(f.name) && (!kind || (kind === 2) === !!f.portrait),
    );
    cards.innerHTML = join(
      visible,
      (f) =>
        `<button class="mini ${editing && previewAsset === f ? "focus" : ""}" onclick="pick(${files.indexOf(f)})"><canvas></canvas><strong>${esc(f.name)}</strong><small>${sources[f.src][0]}</small></button>`,
    );
    visible.forEach((f, i) => {
      if (!cache.has(f)) {
        const c = document.createElement("canvas");
        paint(c, f);
        cache.set(f, c);
      }
      const c = cards.children[i].firstChild;
      c.width = 300;
      c.height = 200;
      c.getContext("2d").drawImage(cache.get(f), 0, 0, 300, 200);
    });
  }
  if (!cards.children.length) cards.innerHTML = "<p>No matches</p>";
}
function pick(i) {
  previewAsset = files[i];
  if (towerOpen) {
    floatWidget(4);
    return;
  }
  if (editing) {
    openRail("");
    preview();
    assets();
    document.body.classList.toggle("inspectOpen", innerWidth <= 1000);
  } else {
    go(0);
    selectFile(i);
  }
}
