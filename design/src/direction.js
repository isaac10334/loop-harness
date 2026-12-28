// One local scenario. Neither a model call nor an execution queue.
rail = innerWidth <= 1000 ? "" : "Plan";
let pin = { x: 0.34, y: 0.72 },
  observation = "I lose the path at the first turn.",
  intent = "Help new players find the tower without a tutorial.",
  plan,
  expanded = -1,
  look = 0,
  reviewing = false,
  pinOpen = false,
  placing = false;
const decisions = [];
const conditions = () =>
  [generation, property(6), property(7), water, forest, objects[7].rev].join(":");
const stale = () => plan.base !== conditions();
function feedbackContext() {
  const [g, seed, , , , rev] = (pinnedReplay?.base ?? conditions()).split(":");
  return `Orbit Studio · g${g} · Lakeshore r${rev} · seed ${seed} · ${point()}`;
}
const point = () => `${Math.round(100 * pin.x)}%, ${Math.round(100 * pin.y)}%`;
function makePlan() {
  const templates = [
    [
      "Light the path",
      1,
      "8–12",
      "lighting tokens",
      "amber beacons",
      "Place warm markers along the causeway.",
      "Check visibility against the sunset.",
    ],
    [
      "Clarify the edges",
      0,
      "12–18",
      "paving recipe",
      "glacier inlay",
      "Try a cool edge treatment on the same route.",
      "Keep geometry and player movement identical.",
    ],
    [
      "Prepare the replay",
      2,
      "4–6",
      "replay suite",
      "arrival trace",
      "Capture the approach from spawn to the blue seal.",
      "Replay twice with the same seed.",
    ],
    [
      "Compare in place",
      2,
      "5–8",
      "review notes",
      "comparison record",
      "Replay both proposals and the baseline.",
      "Present both alternatives and allow neither.",
    ],
  ];
  const replay = pinnedReplay;
  const moment = replay ? ` · ${replay.provider} · ${remaining(replay.frame.step)} · lane ${replay.frame.lane}` : "";
  plan = {
    base: conditions(),
    replay,
    ctx: feedbackContext() + moment,
    goal: intent,
    note: observation,
    order: [0, 1, 2],
    jobs: templates.map(
      ([title, agent, time, change, create, work, test], id) => ({
        id,
        title,
        agent,
        time,
        change,
        create,
        test,
        work: `${intent}\n${observation}\n${work}`,
        after: id === 3 ? [0, 1, 2] : [],
        when: "",
        done: false,
      }),
    ),
  };
  expanded = -1;
  look = 0;
  reviewing = false;
}
makePlan();
function checkDirectionBase() {
  const pinChanged = $("#lens")?.dataset.outdated !== String(replayStale());
  if (pinChanged) drawLens();
  if (stale() && reviewing) {
    look = 0;
    reviewing = false;
    drawLens();
  }
  if (
    rail === "Plan" &&
    $("#planBody") &&
    (pinChanged || $("#planBody").dataset.stale !== String(stale()))
  )
    directionPanel();
}
function mountFeedback() {
  const bar = $(".gamebar");
  bar.insertAdjacentHTML(
    "beforeend",
    glyph("locate", "placeNote()", "Pin feedback here"),
  );
  $(".viewport").insertAdjacentHTML("beforeend", '<div id="lens"></div>');
  $("#world").addEventListener("click", (e) => {
    if (!placing) return;
    const r = e.target.getBoundingClientRect(),
      s = Math.min(r.width / 900, r.height / 600);
    let x = (e.clientX - r.left - r.width / 2) / s / 900 + 0.5,
      y = (e.clientY - r.top - r.height / 2) / s / 600 + 0.5;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    positionPin({ x, y });
  });
  drawLens();
}
function positionPin(at) {
  pin = at;
  pinnedReplay = null;
  placing = false;
  pinOpen = true;
  drawLens();
  if (rail === "Plan") directionPanel();
  $("#note").focus();
}
function placeNote() {
  if (!towerOpen) towerTab();
  if (innerWidth <= 1000) openRail("");
  placing = !placing;
  pinOpen = false;
  drawLens();
  if (!placing) return;
  const control = $("#lens .place");
  const cursor = { ...pin };
  control.focus();
  control.onkeydown = (event) => {
    if (event.key === "Escape") return placeNote();
    if (event.key === "Enter") {
      event.preventDefault();
      return positionPin(cursor);
    }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const delta = arrows[event.key];
    if (!delta) return;
    event.preventDefault();
    const move = (value, sign) => Math.min(1, Math.max(0, value + sign * 0.01));
    cursor.x = move(cursor.x, delta[0]);
    cursor.y = move(cursor.y, delta[1]);
    $("#lens").style.setProperty("--px", cursor.x * 100 + "%");
    $("#lens").style.setProperty("--py", cursor.y * 100 + "%");
  };
}
function drawLens() {
  if (!$("#lens")) return;
  const l = $("#lens");
  $(".viewport").classList.toggle("placing", placing);
  l.style.setProperty("--px", pin.x * 100 + "%");
  l.style.setProperty("--py", pin.y * 100 + "%");
  l.dataset.outdated = String(replayStale());
  if (replayStale() && !placing) {
    l.replaceChildren();
    return;
  }
  l.innerHTML = placing
    ? `<i class="pinCursor"></i><button class="place" onclick="placeNote()">Click or use arrows + Enter · Cancel</button>`
    : `<button class="pin" aria-label="Edit scene feedback" data-tip="Edit scene feedback" onclick="pinOpen=!pinOpen;drawLens();$('#note')?.focus()">${icon("talk")}</button>${pinOpen ? `<div class="localNote"><div class="toolbar"><strong>Feedback · ${point()}</strong><div class="space"></div>${glyph("locate", "placeNote()", "Move pin")}${glyph("close", "pinOpen=false;drawLens()", "Close feedback")}</div><textarea aria-label="Observation" id="note" oninput="observation=this.value">${esc(observation)}</textarea>${btn("Draft plan", "spark", "regenerate()", "primary")}</div>` : ""}`;
  if (reviewing && !stale())
    l.insertAdjacentHTML(
      "beforeend",
      `<div class="switchLens">${join(["Original", "A · Amber", "B · Glacier"], (s, i) => btn(s, "", `setLook(${i})`, look === i ? "active" : ""))}${glyph("close", "stopReview()", "End preview")}</div>`,
    );
}
function regenerate() {
  if (!intent.trim() || replayStale()) return;
  makePlan();
  pinOpen = placing = false;
  drawLens();
  if ($("#world")) drawTower();
  openRail("Plan");
}
function stopReview() {
  look = 0;
  reviewing = false;
  drawLens();
  if ($("#world")) drawTower();
  if (rail === "Plan") directionPanel();
}
function setLook(n) {
  if (stale()) return;
  look = n;
  reviewing = true;
  if (!towerOpen) towerTab();
  drawLens();
  drawTower();
  if (rail === "Plan") directionPanel();
  if (innerWidth <= 1000) openRail("");
}
function vote(n) {
  if (stale()) return;
  decisions.unshift({
    choice: ["Neither", "A · Amber", "B · Glacier"][n],
    context: plan.ctx,
    reason: $("#reason").value,
    goal: plan.goal,
  });
  observation = $("#reason").value.trim() || observation;
  stopReview();
}
const waiting = (j) => j.after.filter((i) => !plan.jobs[i].done);
const future = (j) => j.when && new Date(j.when).getTime() > Date.now();
function status(j) {
  if (stale()) return "Stale base";
  if (j.done) return "Verified · demo";
  const ids = waiting(j);
  return (
    [
      ids.length ? "After " + ids.map((i) => "0" + (i + 1)).join(" + ") : "",
      future(j) ? "Scheduled" : "",
    ]
      .filter(Boolean)
      .join(" · ") || "Ready"
  );
}
function verify(i) {
  const j = plan.jobs[i];
  if (status(j) !== "Ready") return;
  j.done = true;
  expanded = -1;
  directionPanel();
}
function moveJob(i, delta, pointer) {
  const from = plan.order.indexOf(i),
    to = from + delta;
  if (from < 0 || to < 0 || to >= plan.order.length) return;
  const positions = pointer && !matchMedia("(prefers-reduced-motion: reduce)").matches
    ? plan.order.map((id) => [id, $(`#job${id}`).getBoundingClientRect().top])
    : [];
  plan.order.splice(from, 1);
  plan.order.splice(to, 0, i);
  directionPanel();
  for (const [id, y] of positions) {
    const el = $(`#job${id}`),
      dy = y - el.getBoundingClientRect().top;
    if (dy) el.animate(
      [{ transform: `translateY(${dy}px)` }, { transform: "none" }],
      { duration: 180, easing: "cubic-bezier(.76,0,.24,1)" },
    );
  }
}
function inspectJob(i) {
  expanded = i;
  directionPanel();
  $(`#job${i} .jobOpen`).focus({ preventScroll: true });
  $(`#job${i}`).scrollIntoView({ block: "nearest" });
}
function jobPriority(i) {
  const index = plan.order.indexOf(i);
  if (index < 0) return "";
  return `<div class="priority">${join([-1, 1], (delta) => {
    if (plan.order[index + delta] === undefined) return "";
    const label = delta < 0 ? "Raise priority" : "Lower priority";
    return `<button class="glyph" id="priority${i}-${delta}" aria-label="${label}" aria-describedby="title${i} rank${i}" data-tip="${label}" onclick="moveJob(${i},${delta},event.detail)">${icon(delta < 0 ? "up" : "down")}</button>`;
  })}<span hidden id="rank${i}">Priority ${index + 1} of ${plan.order.length}</span></div>`;
}
const reviewInputs = ["Amber", "Glacier", "Replay"];
function jobState(j) {
  if (stale()) return "stale";
  if (j.done) return "verified";
  if (waiting(j).length) return "waiting";
  return future(j) ? "scheduled" : "ready";
}
function jobCard(i) {
  const j = plan.jobs[i],
    state = jobState(j),
    open = expanded === i,
    label = state === "waiting" ? `Waiting on ${waiting(j).length}${future(j) ? " · Scheduled" : ""}` : status(j);
  return `<div id="job${i}" class="job ${state}" data-state="${state}">
    <div class="toolbar"><button class="jobOpen" id="openJob${i}" ${j.after.length ? "" : `aria-describedby="rank${i}"`} aria-expanded="${open}" onclick="expanded=expanded===${i}?-1:${i};directionPanel()">
      <b>0${i + 1}</b>${face(j.agent)}<span><strong id="title${i}">${j.title}</strong><small>${people[j.agent][0]} · ${j.time} min · <span class="jobState">${label}</span></small></span>
    </button>${jobPriority(i)}</div>
    ${open ? `<div class="jobDetail"><small>${esc(plan.ctx)}</small>
      <textarea id="work${i}" aria-label="Proposed prompt" ${j.done ? "readonly" : ""} oninput="plan.jobs[${i}].work=this.value">${esc(j.work)}</textarea>
      <dl><dt>Read</dt><dd>Scene · g${plan.base.split(":")[0]}</dd><dt>Change</dt><dd>${j.change}</dd><dt>Create</dt><dd>${j.create}</dd><dt>Check</dt><dd>${j.test}</dd></dl>
      <small>Estimated · medium confidence</small>
      <label>Earliest start · local<input id="when${i}" type="datetime-local" aria-label="Earliest start" ${j.done ? "disabled" : ""} value="${esc(j.when)}" onchange="plan.jobs[${i}].when=this.value;directionPanel()"></label>
      ${state === "waiting" ? `<small>Verify ${waiting(j).map((id) => reviewInputs[id]).join(", ")} before comparing.</small>` : ""}
      ${state === "ready" ? btn("Simulate verification", "check", `verify(${i})`, "outline") : ""}
    </div>` : ""}</div>`;
}
function reviewJoin() {
  const review = plan.jobs[3],
    inputs = review.after,
    left = waiting(review).length,
    summary = stale() ? "Stale base" : `${inputs.length - left} of ${inputs.length} verified`,
    symbols = { ready: "pendingInput", scheduled: "clock", verified: "check", stale: "close" };
  // The three fixed inputs stay in identity order, independent of priority.
  return `<div class="toolbar joinTitle"><strong>Comparison inputs</strong><div class="space"></div><small>${summary}</small></div>
    <div class="joinLine" role="group" aria-label="Inspect comparison inputs">
      ${join(inputs, (i) => {
        const j = plan.jobs[i], state = jobState(j),
          hint = `Inspect ${j.title} · ${status(j)}`;
        return `<button id="inputJob${i}" data-job="${i}" data-state="${state}" data-tip="${hint}" aria-label="0${i + 1} ${reviewInputs[i]} · ${hint}" aria-controls="job${i}" aria-expanded="${expanded === i}" onclick="inspectJob(${i})"><b>0${i + 1}</b>${reviewInputs[i]}${icon(symbols[state])}</button>`;
      })}
      <svg aria-hidden="true" viewBox="0 0 300 30" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.5">
        ${join(["M50 0V5Q50 15 60 15H145", "M150 0V10", "M250 0V5Q250 15 240 15H155"], (path, i) => `<path data-state="${jobState(plan.jobs[inputs[i]])}" d="${path}"/>`)}
        <path data-state="${!left && !stale() ? "verified" : "waiting"}" d="M150 10L155 15L150 20L145 15ZM150 20V30"/>
      </svg>
    </div>`;
}
paths.up = "M6 15L12 9L18 15";
paths.pendingInput = "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z";
let nextWake;
function directionPanel() {
  clearTimeout(nextWake);
  const times = plan.jobs.filter(future).map((j) => new Date(j.when).getTime());
  if (times.length)
    nextWake = setTimeout(
      () => {
        if (rail === "Plan") directionPanel();
      },
      Math.min(2147483647, Math.max(1, Math.min(...times) - Date.now() + 10)),
    );
  const railBody = $("#railBody"), old = railBody.scrollTop,
    active = railBody.querySelector(":focus"),
    job = active?.closest(".job"),
    ready = plan.order.filter((i) => status(plan.jobs[i]) === "Ready").length;
  railBody.innerHTML =
    `<div id="planBody" class="pad" data-stale="${stale()}"><div class="toolbar"><h3>Workspace goal</h3><div class="space"></div>${glyph("locate", "placeNote()", "Place feedback on scene")}</div><textarea id="intent" aria-label="Goal" oninput="intent=this.value;if($('.pocketGoal strong'))$('.pocketGoal strong').textContent=intent">${esc(intent)}</textarea><button class="quote" onclick="editFeedback()">${icon("talk")}<span>${esc(observation) || "Add an observation"}<small>${esc(feedbackContext())}</small></span></button>${replayBadge()}
    <div class="toolbar planActions"><button class="primary" onclick="regenerate()" ${replayStale() ? "disabled" : ""}>${icon("spark")}Draft plan</button><small>AI proposal · simulated</small></div>${planNotice()}<hr>
    <div class="toolbar"><strong>Parallel work</strong><div class="space"></div><small>${ready} ready · Priority ↓</small></div>
    <div class="jobs">${join(plan.order, jobCard)}</div>${reviewJoin()}${jobCard(3)}
    <div class="review"><div class="toolbar"><strong>Path provider</strong><div class="space"></div><small>Preview only</small></div>${stale() ? "" : `<div class="choices">${join(["Original", "A · Amber", "B · Glacier"], (s, i) => btn(s, "", `setLook(${i})`, look === i ? "active" : ""))}</div>${reviewing ? `<textarea id="reason" placeholder="What worked or didn’t?" aria-label="Reason" oninput="plan.reason=this.value">${esc(plan.reason || "")}</textarea><div class="toolbar">${btn("Prefer A", "", "vote(1)", "outline")}${btn("Prefer B", "", "vote(2)", "outline")}${btn("Neither", "", "vote(0)", "outline")}</div><small>Preference only · no promotion</small>` : "<small>Try a sample before the planned review.</small>"}`}</div>${join(decisions, (d) => `<p class="record"><b>${d.choice}</b> · ${esc(d.reason) || "Preference recorded"}<small>${esc(d.context)} · goal open</small></p>`)}</div>`;
  railBody.scrollTop = old;
  if (!active) return;
  let target = document.getElementById(active.id);
  if (job && (!target || target.disabled)) target = $(`#${job.id} .jobOpen`);
  if (active.closest(".review") && !target) target = $(".review .choices .active");
  if (!target) return;
  target.focus({ preventScroll: true });
  if (target.matches("textarea")) {
    target.setSelectionRange(active.selectionStart, active.selectionEnd, active.selectionDirection);
    target.scrollTop = active.scrollTop;
  }
  target.scrollIntoView({ block: "nearest" });
}
