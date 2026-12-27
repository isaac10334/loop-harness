let guide = [
  [
    "Tune the shoreline",
    "Wizard Tower · Eli",
    "Generate a shore with seed 71. Verify that the causeway remains connected.",
    "Run the lakeshore preview with seed 71 and check the route to the tower.",
  ],
  [
    "Check the seal",
    "Wizard Tower · Sol",
    "Approach the seal and confirm that the arch opens.",
    "Play through the lakeshore and verify the seal opens only in reach.",
  ],
  [
    "Review the palette",
    "Orbit Studio · Mina · Decision",
    "Compare day and dusk before choosing.",
    "Compare both lighting variants. Ask me which palette to keep.",
  ],
];
let sessionIndex = 0,
  verified = new Set(),
  recipient = 0,
  pinned = false;
function workSlice() {
  floatWidget(5);
  const f = $("#floater");
  f.className = "slice";
  f.querySelector("strong").textContent = "Session guide";
  while (f.children.length > 1) f.lastChild.remove();
  f.querySelector(".toolbar").innerHTML =
    `<strong>Session guide</strong><div class="space"></div>${glyph("star", "pinGuide()", pinned ? "Unpin from Explorer" : "Keep in Explorer")}${glyph("close", "$('#floater').hidden=true", "Dismiss widget")}`;
  f.insertAdjacentHTML("beforeend", '<div id="sessionBody"></div>');
  drawStep();
}
function pinGuide() {
  pinned = !pinned;
  sidebar();
  workSlice();
}
function drawStep() {
  const [name, target, test, prompt] = guide[sessionIndex];
  $("#sessionBody").innerHTML =
    `<small>${verified.size} / ${guide.length} verified · ${pinned ? "Pinned for this visit" : "Temporary"}</small><progress value="${verified.size}" max="${guide.length}"></progress><select aria-label="Session" onchange="sessionIndex=+this.value;drawStep()">${join(guide, ([n], i) => `<option value="${i}" ${i === sessionIndex ? "selected" : ""}>${verified.has(i) ? "✓ " : ""}${esc(n)}</option>`)}</select><small>${esc(target)}</small><details><summary>Acceptance check</summary><p>${esc(test)}</p></details><textarea readonly aria-label="Session prompt">${esc(prompt)}</textarea><div class="toolbar">${btn("Copy", "file", "copyStep(this)", "outline")}<select aria-label="Recipient" style="width:90px;margin:0" onchange="recipient=+this.value">${join(people, ([n], i) => `<option value="${i}" ${recipient === i ? "selected" : ""}>${n}</option>`)}</select>${btn("Draft to agent", "talk", "routeStep()", "outline")}</div><hr><div class="toolbar"><label><input type="checkbox" ${verified.has(sessionIndex) ? "checked" : ""} onchange="if(this.checked)verified.add(sessionIndex);else verified.delete(sessionIndex);drawStep()"> I verified this step</label><div class="space"></div><button class="primary" onclick="sessionIndex++;drawStep()" ${verified.has(sessionIndex) && sessionIndex < guide.length - 1 ? "" : "disabled"}>Next step</button></div><details><summary>Load a session guide</summary><small>Local HTML only. Replaces this checklist. No scripts run.</small><input type="file" accept=".html" onchange="loadGuide(this.files[0])"><small id="guideError"></small></details>`;
}
async function copyStep(b) {
  try {
    await navigator.clipboard.writeText(guide[sessionIndex][3]);
    b.textContent = "Copied";
  } catch {
    $("#sessionBody textarea").select();
    b.textContent = "Ctrl+C";
  }
}
function routeStep() {
  team = recipient;
  drafts[team + 1] = [drafts[team + 1], guide[sessionIndex][3]]
    .filter(Boolean)
    .join("\n");
  openRail("Agents");
  $("#floater").hidden = true;
  $(".composer textarea").focus();
}
async function loadGuide(file) {
  if (!file) return;
  const template = document.createElement("template");
  template.innerHTML = await file.text();
  const records = [];
  for (const row of template.content.querySelectorAll("article")) {
    const read = (s) => row.querySelector(s)?.textContent.trim() || "";
    const summary = row.querySelector("summary")?.cloneNode(true);
    summary?.querySelector("span")?.remove();
    if (summary && read("pre"))
      records.push([
        summary.textContent.trim(),
        read("summary span"),
        read("p"),
        read("pre"),
      ]);
  }
  if (!records.length) {
    $("#guideError").textContent = "No session prompts found.";
    return;
  }
  guide = records;
  sessionIndex = 0;
  verified.clear();
  drawStep();
}
