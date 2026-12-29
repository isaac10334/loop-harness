(() => {
  'use strict';
  const O = window.Orbit;
  const tiers = [null,
    { name: 'Economy', pace: 1.2, rate: .7 },
    { name: 'Normal', pace: 1, rate: 1 },
    { name: 'Urgent', pace: .8, rate: 1.5 },
  ];
  const cuts = {
    trace: ['Map the fork', 'Trace sight lines'],
    amber: ['Light the fork', 'Light the approach'],
    glacier: ['Mark the near bank', 'Mark the far bank'],
    replay: ['Script the approach', 'Script the turn'],
    compare: ['Score tower finds', 'Compare clearances'],
  };
  const percent = n => `${Math.round(n * 100)}%`;
  const decimal = n => Number(n.toFixed(2));
  const delta = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0';

  function estimate(s, task) {
    const calibration = O.calibration?.(s, task) ?? {
      factor: 1, samples: [], spread: 1 - task.confidence,
    };
    const { pace, rate: multiplier } = tiers[task.priority];
    const rate = decimal((s.people[task.owner].provider === 'Heron' ? 1.5 : 1) * multiplier);
    let work = Math.max(1, Math.round(task.minutes * calibration.factor * pace));
    let { verify, wait, confidence } = task;
    let incident = '';
    // A missing mask or failed check is one shared event, not a charge per fork.
    if (task.id === 'glacier' && s.step >= 7) {
      switch (s.incident) {
        case 'blocked': wait += 12; incident = 'Missing mask: +12 min wait'; break;
        case 'failure': work += 8; verify += 4; incident = 'Collision fix: +8 min work, +4 min check'; break;
        case 'early': {
          const gain = Math.min(8, work - 1);
          work -= gain;
          incident = `Early shoreline: −${gain} min work`;
          break;
        }
        case 'revised': work += 14; incident = 'Longer shoreline: +14 min work'; break;
      }
    }
    const duration = work + verify + wait;
    const margin = Math.ceil(work * calibration.spread);
    return {
      id: task.id, work, verify, wait, duration, confidence, rate, pace, calibration, incident,
      low: Math.max(verify + wait + 1, duration - margin), high: duration + margin,
      cost: decimal((work + verify) * rate),
    };
  }

  O.calculate = s => {
    const remaining = new Set(s.tasks);
    const scheduled = new Map(), last = new Map();
    while (remaining.size) {
      // Dispatch the earliest ready task. Only ties compete on priority; never reserve
      // an idle owner for a future dependency. Keep that dispatch order for the bounds.
      let next;
      for (const task of remaining) {
        if (!task.deps.every(id => scheduled.has(id))) continue;
        const resource = last.get(task.owner) ?? null;
        const inputs = [...new Set([...task.deps, ...(resource ? [resource] : [])])].map(id => scheduled.get(id));
        const start = Math.max(0, ...inputs.map(r => r.end));
        if (!next || start < next.start || (start === next.start && task.priority > next.task.priority)) {
          next = { task, inputs, resource, start };
        }
      }
      if (!next) throw new Error('Plan has a missing prerequisite or a dependency cycle.');
      const { task, inputs, resource, start } = next;
      const row = estimate(s, task);
      scheduled.set(task.id, {
        ...row, resource, start, end: start + row.duration,
        predecessor: inputs.find(r => r.end === start)?.id ?? null,
        earliest: Math.max(0, ...inputs.map(r => r.earliest)) + row.low,
        latest: Math.max(0, ...inputs.map(r => r.latest)) + row.high,
      });
      last.set(task.owner, task.id);
      remaining.delete(task);
    }
    const rows = s.tasks.map(task => scheduled.get(task.id));
    const minutes = Math.max(0, ...rows.map(r => r.end));
    const critical = [];
    for (let r = rows.find(r => r.end === minutes); r; r = scheduled.get(r.predecessor)) critical.unshift(r.id);
    return {
      minutes, rows, critical,
      low: Math.max(0, ...rows.map(r => r.earliest)), high: Math.max(0, ...rows.map(r => r.latest)),
      cost: decimal(rows.reduce((sum, r) => sum + r.cost, 0)),
    };
  };

  function split(tasks, task, owner) {
    const [a, b] = cuts[task.id];
    const tail = { ...task, title: b, parent: task.id, id: `${task.id}-b`, owner, minutes: Math.floor(task.minutes / 2) };
    return tasks.flatMap(t => {
      if (t === task) return [{ ...task, title: a, minutes: task.minutes - tail.minutes }, tail];
      return t.deps.includes(task.id) ? { ...t, deps: [...t.deps, tail.id] } : t;
    });
  }

  function bestSplit(s, task, agents) {
    if (!cuts[task.id] || task.minutes < 2 || s.tasks.some(t => t.parent === task.id)) return null;
    return agents.filter(owner => owner !== task.owner).map(owner => {
      const tasks = split(s.tasks, task, owner);
      return { owner, tasks, ...O.calculate({ ...s, tasks }) };
    }).sort((a, b) => a.minutes - b.minutes || a.cost - b.cost)[0];
  }

  function wiring(s, f) {
    const x = t => t / f.minutes * 1000;
    const y = id => f.rows.findIndex(r => r.id === id) * 60 + 30;
    const links = [], criticalLinks = [];
    f.rows.forEach((row, i) => {
      const deps = s.tasks[i].deps;
      for (const id of new Set([...deps, row.resource].filter(Boolean))) {
        const prev = f.rows.find(r => r.id === id);
        const hot = f.critical.includes(row.id) && row.predecessor === id;
        const ax = x(prev.end), bx = x(row.start), ay = y(id), by = y(row.id);
        const bend = (by > ay ? 1 : -1) * Math.min(14, (bx - ax) / 2);
        const path = `M${ax} ${ay} V${by - bend} Q${ax} ${by} ${ax + Math.abs(bend)} ${by} H${bx}`;
        (hot ? criticalLinks : links).push(`<path d="${path}" vector-effect="non-scaling-stroke" ${hot ? 'class="op-hot"' : ''} ${deps.includes(id) ? '' : 'stroke-dasharray="3 3"'}/>`);
      }
    });
    return `<svg class="op-wires" aria-hidden="true" viewBox="0 0 1000 ${f.rows.length * 60}" preserveAspectRatio="none">${links.concat(criticalLinks).join('')}</svg>`;
  }

  O.register('plan', (root, O) => {
    const s = O.state;
    const ui = s.local.plan ??= { selected: 'glacier', history: [], expanded: false };
    const esc = O.esc;
    const agents = Object.keys(s.people).filter(id => s.people[id].grants.includes('Run assigned sandbox trials'));
    const $ = sel => root.querySelector(sel);
    const selected = () => s.tasks.find(t => t.id === ui.selected);
    const title = id => esc(s.tasks.find(t => t.id === id).title);
    const live = () => s.step < 5;
    const replace = changes => s.tasks.map(t => t.id === ui.selected ? { ...t, ...changes } : t);
    const preview = changes => O.calculate({ ...s, tasks: replace(changes) });
    let fork;
    root.innerHTML = `<div class="op-deck">
      <div class="op-main">
        <div class="op-head">
          <div class="op-forecast" aria-live="polite" aria-atomic="true"></div>
          <button class="op-key op-undo" data-do="undo"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 3 2 8l5 5M2 8h10a5 5 0 0 1 0 10H9"/></svg>Undo</button>
          <button class="op-key" data-do="rewind">Rewind to edit</button>
        </div>
        <div class="op-board"></div>
        <div class="op-legend"><span>Work</span><span>Verify</span><span>Wait</span><span>Critical path</span></div>
        <div class="op-route"></div>
      </div>
      <section class="op-strip" aria-label="Task inspector">
        <div class="op-reading"></div>
        <div class="op-controls">
          <label class="op-owner">Sandbox trial <select aria-label="Assign sandbox trial to" data-do="owner"></select></label>
          <div class="op-fit"></div>
          <fieldset class="op-pace"><legend>Priority <span>Plan finish</span></legend><div>${tiers.slice(1).map((tier, i) => `<button class="op-key" data-do="tier${i + 1}">${tier.name}<small></small></button>`).join('')}</div></fieldset>
          <label class="op-range">Base work <span></span><input type="range" data-do="work" min="2" max="60" aria-label="Base work, minutes"></label>
          <button class="op-key op-cut" data-do="cut"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12h4c4 0 4-7 9-7h6m-3-3 3 3-3 3M6 12c4 0 4 7 9 7h6m-3-3 3 3-3 3"/></svg><span></span></button>
        </div>
        <details class="op-math"><summary>How it adds up</summary><div></div><button class="op-key" data-do="learning">Inspect calibration</button></details>
      </section>
    </div>`;

    function drawBoard(f) {
      const unit = [5, 10, 15, 20, 30, 45, 60, 90, 120].find(n => n >= f.minutes / 8) ?? 180;
      const pos = t => `${100 * t / f.minutes}%`;
      let ticks = '';
      for (let t = 0; t < f.minutes - unit * .6; t += unit) ticks += `<span style="left:${pos(t)}">${t}</span>`;
      const rows = f.rows.map((r, i) => {
        const task = s.tasks[i], status = O.status(task);
        const label = `${title(r.id)}, ${esc(O.name(task.owner))}, ${status}, minutes ${r.start} to ${r.end}`;
        return `<button data-do="row-${r.id}" class="op-row" aria-label="${label}" aria-pressed="${r.id === ui.selected}" data-status="${status}">
          <span class="op-name"><span aria-hidden="true">${O.avatar(task.owner, 35)}</span>
            <span><b>${title(r.id)}</b><small>${esc(O.name(task.owner))}${status === 'planned' ? ` &nbsp; ${r.duration}m` : ` · ${status}`}</small></span>
          </span>
          <span class="op-lane"><span class="op-tape ${f.critical.includes(r.id) ? 'op-critical' : ''}" style="left:${pos(r.start)};width:${pos(r.duration)}">
            <span class="op-work" style="flex:${r.work}"></span><span class="op-wait" style="flex:${r.wait}"></span><span class="op-verify" style="flex:${r.verify}"></span>
            <b>${r.duration}m</b>${live() && ui.selected === r.id ? '<span class="op-grip" aria-hidden="true" title="Drag or use the arrow keys to adjust base work"></span>' : ''}</span></span>
        </button>`;
      }).join('');
      $('.op-board').style.setProperty('--op-unit', pos(unit));
      $('.op-board').innerHTML = `<div class="op-axis"><span>${s.tasks.length} tasks</span><div>${ticks}<strong>${f.minutes}m</strong></div></div>
        <div class="op-tracks">${wiring(s, f)}${rows}</div>`;
      const serial = f.rows.reduce((n, r) => n + r.duration, 0);
      const peak = Math.max(...f.rows.map(r => f.rows.filter(o => o.start <= r.start && o.end > r.start).length));
      const incident = f.rows.find(r => r.incident);
      $('.op-route').innerHTML = `<strong>${peak === 1 ? 'One at a time' : `Up to ${peak} in parallel`}</strong> ${serial - f.minutes} min saved vs. serial
        <div>${f.critical.map(title).join(' → ')}</div>${incident ? `<div class="op-alert">${incident.incident}</div>` : ''}`;
    }

    function drawInspector(f) {
      const task = selected(), r = f.rows.find(row => row.id === task.id), c = r.calibration;
      const locked = !live();
      const queue = r.resource && !task.deps.includes(r.resource) && r.resource === r.predecessor;
      const needs = task.deps.length ? `After ${task.deps.map(title).join(', ')}` : 'Ready at the start';
      $('.op-reading').innerHTML = `<div class="op-time">${r.start}–${r.end} min <span>${r.cost} cr</span></div>
        <h3>${title(task.id)}</h3><div>${needs}${queue ? `<br>${esc(O.name(task.owner))} finishes ${title(r.resource)} first` : ''}</div>
        <div class="op-parts"><span><b>${r.work}</b> work</span><span><b>${r.verify}</b> verify</span><span><b>${r.wait}</b> wait</span></div>
        <div>${r.low}–${r.high} min · ${percent(r.confidence)} confidence · ${task.difficulty}/5 difficulty</div>`;
      const owner = $('[data-do="owner"]');
      const choices = agents.map(id => `<option value="${id}">${esc(O.name(id))} · ${(s.completed || s).people[id].provider}${locked ? '' : ` · ${preview({ owner: id }).minutes}m finish`}</option>`).join('');
      if (owner.innerHTML !== choices) owner.innerHTML = choices;
      owner.value = task.owner;
      owner.disabled = locked;
      $('.op-fit').textContent = c.specialty ? `${c.specialty} · ${c.count} of ${c.samples.length} similar runs with ${O.name(task.owner)}.` : 'No matching history.';
      $('.op-pace').disabled = locked;
      $('.op-pace legend span').hidden = locked;
      tiers.slice(1).forEach((tier, i) => {
        const button = $(`[data-do="tier${i + 1}"]`);
        const result = locked ? f : preview({ priority: i + 1 });
        button.setAttribute('aria-pressed', task.priority === i + 1);
        button.querySelector('small').textContent = locked ? '' : `${result.minutes}m`;
        button.title = `${tier.name}: ×${tier.pace} work, ×${tier.rate} credit rate${locked ? '' : `. Plan: ${result.minutes} min, ${result.cost} cr`}`;
      });
      const slider = $('[data-do="work"]');
      slider.disabled = locked;
      slider.value = task.minutes;
      $('.op-range span').textContent = `${task.minutes} min × ${decimal(c.factor)} × ${r.pace}`;
      fork = locked ? null : bestSplit(s, task, agents);
      const cut = $('[data-do="cut"]');
      cut.disabled = !fork;
      cut.querySelector('span').innerHTML = fork ? `Split task with ${esc(O.name(fork.owner))}<small>${fork.minutes}m finish (${delta(fork.minutes - f.minutes)}m) · ${fork.cost} cr</small>` : locked ? 'Rewind to split' : 'Already split';
      cut.title = fork ? `${cuts[task.id].join(' + ')}. Each part needs verification and wait time.` : '';
      $('.op-math div').innerHTML = `<p>${task.minutes} min of base work × ${decimal(c.factor)} for ${c.samples.length} similar runs, skill, provider and difficulty × ${r.pace} for priority. ${r.incident ? r.incident + '.' : ''}</p>
        <p>Allow ±${percent(c.spread)} on work for confidence and past variation. ${r.work + r.verify} active minutes × ${r.rate} credits. Waiting reserves the owner but costs nothing.</p>
        <p>One task per agent. Higher priority wins a tie, then list order. Each split keeps both checks and waits. The longest chain sets the finish.</p>`;
    }

    function update() {
      const f = O.forecast(), focus = root.contains(document.activeElement) ? document.activeElement.dataset.do : null;
      const previous = ui.history.at(-1);
      const change = previous && live() ? f.minutes - O.calculate({ ...s, tasks: previous.tasks }).minutes : null;
      $('.op-forecast').innerHTML = `<strong>${f.minutes}<small> min</small></strong><span>${f.low}–${f.high} min range<br>${f.cost} credits</span>${change === null ? '' : `<b>${delta(change)} min</b>`}`;
      $('.op-undo').hidden = !live();
      $('.op-undo').disabled = !previous;
      $('[data-do="rewind"]').hidden = live();
      drawBoard(f);
      drawInspector(f);
      if (focus) {
        const next = $(`[data-do="${focus}"]`);
        (next?.matches(':enabled:not([hidden])') ? next : $(live() ? '[data-do="owner"]' : '[data-do="rewind"]')).focus({ preventScroll: true });
      }
    }

    function apply(tasks, merge = false) {
      if (!live()) return;
      if (!merge) ui.history.push({ tasks: s.tasks, selected: ui.selected });
      if (ui.history.length > 80) ui.history.shift();
      s.tasks = tasks;
      O.emit('tasks');
    }

    const events = new AbortController();
    const listen = (event, fn) => root.addEventListener(event, fn, { signal: events.signal });
    listen('click', e => {
      const action = e.target.closest('button')?.dataset.do;
      if (!action) return;
      if (action === 'learning') return O.open('learning');
      if (action === 'rewind') return O.seek(4);
      if (action.startsWith('row-')) {
        ui.selected = action.slice(4);
        update();
        return;
      }
      if (!live()) return;
      if (action === 'undo' && ui.history.length) {
        const before = ui.history.pop();
        ui.selected = before.selected;
        s.tasks = before.tasks;
        O.emit('tasks');
      } else if (action === 'cut' && fork) apply(fork.tasks);
      else if (action.startsWith('tier')) {
        const priority = Number(action.at(-1));
        if (selected().priority !== priority) apply(replace({ priority }));
      }
    });
    // Capture on the persistent panel: the tape itself is redrawn on every estimate.
    let drag = null;
    function resize(minutes, merge) {
      const value = Math.min(60, Math.max(2, Math.round(minutes)));
      if (selected().minutes !== value) apply(replace({ minutes: value }), merge);
    }
    function endDrag(cancel) {
      if (!drag) return;
      const { pointer, before } = drag;
      drag = null;
      if (root.hasPointerCapture(pointer)) root.releasePointerCapture(pointer);
      if (live() && s.tasks !== before && (cancel || selected().minutes === before.find(t => t.id === ui.selected)?.minutes)) {
        ui.history.pop();
        s.tasks = before;
        O.emit('tasks');
      }
    }
    listen('pointerdown', e => {
      if (drag || !live() || e.button || !e.target.closest('.op-grip')) return;
      e.preventDefault();
      const lane = e.target.closest('.op-lane');
      lane.closest('button').focus({ preventScroll: true });
      const f = O.forecast(), r = f.rows.find(row => row.id === ui.selected);
      drag = {
        pointer: e.pointerId, x: e.clientX, before: s.tasks, minutes: selected().minutes,
        perPixel: f.minutes / lane.clientWidth / (r.pace * r.calibration.factor),
      };
      root.setPointerCapture(e.pointerId);
    });
    listen('pointermove', e => {
      if (drag?.pointer !== e.pointerId || !live()) return;
      resize(drag.minutes + (e.clientX - drag.x) * drag.perPixel, s.tasks !== drag.before);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      listen(name, e => { if (drag?.pointer === e.pointerId) endDrag(name !== 'pointerup'); });
    }
    listen('keydown', e => {
      if (drag) {
        if (e.key === 'Escape') endDrag(true);
      } else if (live() && e.target.dataset.do === `row-${ui.selected}` && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        resize(selected().minutes + (e.key === 'ArrowRight' ? 1 : -1));
      }
    });
    let moving = false;
    listen('input', e => {
      if (e.target.dataset.do !== 'work' || !live()) return;
      apply(replace({ minutes: e.target.valueAsNumber }), moving);
      moving = true;
    });
    listen('change', e => {
      moving = false;
      if (e.target.dataset.do === 'owner' && agents.includes(e.target.value)) apply(replace({ owner: e.target.value }));
    });
    $('.op-math').open = ui.expanded;
    $('.op-math').addEventListener('toggle', e => { ui.expanded = e.target.open; }, { signal: events.signal });
    update();
    return { update, destroy() { events.abort(); } };
  });
})();
