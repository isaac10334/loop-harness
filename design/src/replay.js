// One editable feedback pin, separate from both the active game and the last drafted plan.
let pinnedReplay = null;
const replayStale = () => !!pinnedReplay && pinnedReplay.base !== conditions();
const remaining = (n) => `${n} ${n === 1 ? "step" : "steps"} left`;

function replayBadge() {
  if (!pinnedReplay) return "";
  const { frame, provider } = pinnedReplay;
  const label = replayStale() ? "Stale replay" : "Replay";
  return `<div class="replayBadge">
    <button onclick="comparePaths(pinnedReplay)">${icon("play")}${label} · ${provider} · ${remaining(frame.step)}</button>
    ${glyph("close", "detachReplay()", "Remove replay from feedback")}
  </div>`;
}

function editFeedback() {
  if (replayStale()) return comparePaths(pinnedReplay);
  if (!towerOpen) towerTab();
  placing = false;
  pinOpen = true;
  drawLens();
  if (innerWidth <= 1000) openRail("");
  $("#note").focus();
}

function planNotice() {
  if (replayStale()) return '<p class="warn">Scene changed. Remove the stale replay or pin a new moment to draft again.</p>';
  if (stale()) return '<p class="warn">Scene changed. Draft again before comparing.</p>';
  if (plan.replay !== pinnedReplay) return '<p class="nextDraft">Draft again to use the new feedback.</p>';
  return "";
}

function detachReplay() {
  pinnedReplay = null;
  if (rail === "Plan") directionPanel();
  drawLens();
  $("#planBody .quote")?.focus();
}

function comparePaths(saved = null) {
  const frame = saved?.frame ?? lakeFrame();
  const base = saved?.base ?? conditions();
  const isStale = base !== conditions();
  const lens = document.createElement("path-lens");
  lens.frame = frame;
  modal(
    `Path study · g${base.split(":")[0]} · seed ${frame.seed}`,
    `<div class="replayBar">
      ${isStale ? '<span class="warn">Stale replay · scene changed. Inspect only.</span>' : `
      <span>Replay only · your game stays here</span>
      <button class="primary">${icon("locate")}Pin this moment</button>`}
    </div>`,
  );
  const bar = $(".replayBar");
  bar.before(lens);
  if (saved) {
    lens.zoom(saved.zoom);
    lens.range.value = saved.split;
    lens.range.oninput();
  }
  lens.range.focus();
  dialog.addEventListener("close", () => lens.pause(), { once: true });
  if (isStale) return;

  const capture = bar.querySelector("button");
  capture.onclick = () => {
    lens.pause();
    const provider = lens.dataset.provider;
    const frame = { ...lens.frame, look: provider === "Amber" ? 1 : 2 };
    const { step, lane } = frame;
    // Save an uncropped scene anchor, even while inspecting the 2× detail.
    const point = lakeshorePoint(lane, step);
    const anchor = { x: point.x / 900, y: point.y / 600 };
    const zoom = lens.hasAttribute("zoomed");
    const split = lens.range.value;
    const editor = document.createElement("form");
    editor.className = "momentEditor";
    editor.innerHTML = `
      <label for="momentNote">${icon("locate")} ${provider} · ${remaining(step)} · ${split}% original</label>
      <textarea id="momentNote" aria-label="Replay observation" required placeholder="What do you notice here?"></textarea>
      <div class="replayBar">
        <span>Replaces the feedback pin, not the plan.</span>
        <button type="button">Cancel</button><button class="primary">Save pin</button>
      </div>`;
    const note = editor.querySelector("textarea");
    note.value = observation;
    const save = editor.querySelector(".primary");
    note.oninput = () => { save.disabled = !note.value.trim(); };
    note.oninput();
    lens.inert = true;
    lens.style.setProperty("--anchor-x", `${(zoom ? anchor.x * 2 - 0.22 : anchor.x) * 100}%`);
    lens.style.setProperty("--anchor-y", `${(zoom ? anchor.y * 2 - 0.8 : anchor.y) * 100}%`);
    bar.replaceWith(editor);
    note.focus();
    note.select();
    editor.querySelector("button").onclick = () => {
      lens.inert = false;
      editor.replaceWith(bar);
      capture.focus();
    };
    editor.onsubmit = (event) => {
      event.preventDefault();
      if (!note.value.trim() || base !== conditions()) return;
      pinnedReplay = { frame, base, provider, split, zoom };
      observation = note.value.trim();
      pin = anchor;
      placing = pinOpen = false;
      dialog.close();
      drawLens();
      openRail("Plan");
      $(".replayBadge button").focus();
    };
  };
}
