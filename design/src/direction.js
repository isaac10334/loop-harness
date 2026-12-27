// One local scenario. Neither a model call nor an execution queue.
rail = "Plan";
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
  [generation, property(6), property(7), water, forest].join(":");
const stale = () => plan.base !== conditions();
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
  const ctx = `Orbit Studio · g${generation} · Lakeshore r${objects[7].rev} · seed ${property(6)} · ${point()}`;
  plan = {
    base: conditions(),
    ctx,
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
function paving(a, b, base) {
  if (!look || stale()) return base;
  if (look === 1)
    return a === 0
      ? ["#ffdd84", "#bf7048", "#a84d42"]
      : ["#886383", "#775571", "#53415e"];
  return a !== 0
    ? ["#72edeb", "#3283ae", "#356487"]
    : ["#474b78", "#313757", "#343353"];
}
function checkDirectionBase() {
  if (stale() && reviewing) {
    look = 0;
    reviewing = false;
    drawLens();
  }
  if (
    rail === "Plan" &&
    $("#planBody") &&
    $("#planBody").dataset.stale !== String(stale())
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
    pin = { x, y };
    placing = false;
    pinOpen = true;
    drawLens();
    $("#note").focus();
  });
  drawLens();
}
function placeNote() {
  if (!towerOpen) towerTab();
  if (innerWidth <= 1000) openRail("");
  placing = !placing;
  pinOpen = false;
  drawLens();
}
function drawLens() {
  if (!$("#lens")) return;
  const l = $("#lens");
  $(".viewport").classList.toggle("placing", placing);
  l.style.setProperty("--px", pin.x * 100 + "%");
  l.style.setProperty("--py", pin.y * 100 + "%");
  l.innerHTML = placing
    ? `<button class="place" onclick="placeNote()">Click a location · Cancel</button>`
    : `<button class="pin" aria-label="Edit scene feedback" data-tip="Edit scene feedback" onclick="pinOpen=!pinOpen;drawLens();$('#note')?.focus()">${icon("talk")}</button>${pinOpen ? `<div class="localNote"><div class="toolbar"><strong>Feedback · ${point()}</strong><div class="space"></div>${glyph("locate", "placeNote()", "Move pin")}${glyph("close", "pinOpen=false;drawLens()", "Close feedback")}</div><textarea aria-label="Observation" id="note" oninput="observation=this.value">${esc(observation)}</textarea>${btn("Draft plan", "spark", "regenerate()", "primary")}</div>` : ""}`;
  if (reviewing && !stale())
    l.insertAdjacentHTML(
      "beforeend",
      `<div class="switchLens">${join(["Original", "A · Amber", "B · Glacier"], (s, i) => btn(s, "", `setLook(${i})`, look === i ? "active" : ""))}${glyph("close", "stopReview()", "End preview")}</div>`,
    );
}
function regenerate() {
  if (!intent.trim()) return;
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
function moveJob(i, delta) {
  const from = plan.order.indexOf(i),
    to = from + delta;
  if (to < 0 || to > 2) return;
  const positions = [...document.querySelectorAll(".job")].map((e) => [
    e.id,
    e.getBoundingClientRect().top,
  ]);
  plan.order.splice(from, 1);
  plan.order.splice(to, 0, i);
  directionPanel();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    for (const [id, y] of positions) {
      const el = document.getElementById(id);
      el.animate(
        [
          { transform: `translateY(${y - el.getBoundingClientRect().top}px)` },
          { transform: "none" },
        ],
        { duration: 160, easing: "ease-out" },
      );
    }
}
function jobCard(i) {
  const j = plan.jobs[i],
    ready = status(j) === "Ready";
  return `<div id="job${i}" class="job ${ready ? "ready" : ""}"><div class="toolbar"><button class="jobOpen" aria-expanded="${expanded === i}" onclick="expanded=expanded===${i}?-1:${i};directionPanel()"><b>0${i + 1}</b>${face(j.agent)}<span>${j.title}<small>${people[j.agent][0]} · ${j.time} min · ${status(j)}</small></span></button>${i !== 3 ? `<div class="priority">${plan.order.indexOf(i) > 0 ? glyph("up", `moveJob(${i},-1)`, "Raise priority") : ""}${plan.order.indexOf(i) < 2 ? glyph("down", `moveJob(${i},1)`, "Lower priority") : ""}</div>` : ""}</div>${expanded === i ? `<div class="jobDetail"><small>${esc(plan.ctx)}</small><textarea aria-label="Proposed prompt" ${j.done ? "readonly" : ""} oninput="plan.jobs[${i}].work=this.value">${esc(j.work)}</textarea><dl><dt>Read</dt><dd>Scene · g${plan.base.split(":")[0]}</dd><dt>Change</dt><dd>${j.change}</dd><dt>Create</dt><dd>${j.create}</dd><dt>Check</dt><dd>${j.test}</dd></dl><small>Estimated · medium confidence</small><label>Earliest start · local<input type="datetime-local" aria-label="Earliest start" ${j.done ? "disabled" : ""} value="${esc(j.when)}" onchange="plan.jobs[${i}].when=this.value;directionPanel()"></label>${ready ? btn("Simulate verification", "check", `verify(${i})`, "outline") : ""}</div>` : ""}</div>`;
}
paths.up = "M6 15L12 9L18 15";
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
  const old = $("#railBody").scrollTop;
  const ready = plan.jobs
    .slice(0, 3)
    .filter((j) => status(j) === "Ready").length;
  $("#railBody").innerHTML =
    `<div id="planBody" class="pad" data-stale="${stale()}"><div class="toolbar"><h3>Workspace goal</h3><div class="space"></div>${glyph("locate", "placeNote()", "Place feedback on scene")}</div><textarea id="intent" aria-label="Goal" oninput="intent=this.value">${esc(intent)}</textarea><button class="quote" onclick="if(!towerOpen)towerTab();pinOpen=true;drawLens();if(innerWidth<=1000)openRail('');$('#note').focus()">${icon("talk")}<span>${esc(observation) || "Add an observation"}<small>${esc(plan.ctx)}</small></span></button><div class="toolbar planActions">${btn("Draft plan", "spark", "regenerate()", "primary")}<small>AI proposal · simulated</small></div>${stale() ? '<p class="warn">Scene changed. Draft again before comparing.</p>' : ""}<hr><div class="toolbar"><strong>Parallel work</strong><div class="space"></div><small>${ready} ready · priority ↓</small></div><div class="jobs">${join(plan.order, jobCard)}</div><div class="joinLine">01 + 02 + 03 → 04</div>${jobCard(3)}<div class="review"><div class="toolbar"><strong>Path provider</strong><div class="space"></div><small>Preview only</small></div>${stale() ? "" : `<div class="choices">${join(["Original", "A · Amber", "B · Glacier"], (s, i) => btn(s, "", `setLook(${i})`, look === i ? "active" : ""))}</div>${reviewing ? `<textarea id="reason" placeholder="What worked or didn’t?" aria-label="Reason" oninput="plan.reason=this.value">${esc(plan.reason || "")}</textarea><div class="toolbar">${btn("Prefer A", "", "vote(1)", "outline")}${btn("Prefer B", "", "vote(2)", "outline")}${btn("Neither", "", "vote(0)", "outline")}</div><small>Preference only · no promotion</small>` : "<small>Try a sample before the planned review.</small>"}`}</div>${join(decisions, (d) => `<p class="record"><b>${d.choice}</b> · ${esc(d.reason) || "Preference recorded"}<small>${esc(d.context)} · goal open</small></p>`)}</div>`;
  $("#railBody").scrollTop = old;
}
