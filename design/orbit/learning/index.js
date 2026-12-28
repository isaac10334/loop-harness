(() => {
  const O = window.Orbit;
  const family = task => task.parent || task.id;
  const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
  const rank = (sorted, fraction) => sorted[Math.ceil(fraction * sorted.length) - 1];
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const profiles = {
    trace:   ['Route traces', 'kestrel', 'atlas', 'sol', 'nova'],
    amber:   ['Lighting passes', 'mira', 'pip', 'echo', 'forge'],
    glacier: ['Shoreline edits', 'forge', 'atlas', 'mira', 'pip'],
    replay:  ['Replay setups', 'sol', 'kestrel', 'pip', 'echo'],
    compare: ['Route comparisons', 'sol', 'nova', 'atlas', 'kestrel'],
  };
  const routes = ['Reed Bank', 'East Pier', 'Salt Marsh', 'Narrows', 'Old Lock', 'North Spit'];
  // First-pass minutes and correction minutes, per 20 minutes of fitted work.
  const slips = [
    [17,0],[21,3],[14,0],[19,0],[25,0],[19,2], [22,0],[16,0],[18,7],[20,0],[21,0],[18,0],
    [20,5],[19,0],[23,0],[21,0],[17,0],[22,6], [16,0],[20,0],[19,0],[23,2],[18,0],[13,0],
    [21,0],[17,3],[20,0],[21,9],[24,0],[20,0], [15,0],[18,0],[20,3],[19,0],[22,0],[22,4],
  ];
  const history = Object.fromEntries(Object.keys(profiles).map((id, index) => {
    const samples = slips.map(([first, redo], i) => {
      const slot = (i * 5 + index) % 12;
      return {
        name: `${routes[i % 6]} ${Math.floor(i / 6) + 1}`,
        owner: profiles[id][slot < 5 ? 1 : slot < 9 ? 2 : slot < 11 ? 3 : 4],
        provider: (i + index) % 5 < 2 ? 'Finch' : 'Heron', base: 20,
        first: first + ((i + 3) * index % 5) - (index ? 2 : 0),
        redo: redo && ((i + index) % 4 || id === 'glacier') ? redo + index % 3 : 0,
      };
    });
    return [id, samples];
  }));

  function summarize(task, providerName, samples) {
    const profile = profiles[family(task)];
    const fit = profile.indexOf(task.owner);
    const skill = fit === 1 ? .86 : fit === 2 ? .95 : fit === 3 ? 1 : 1.13;
    const provider = providerName === 'Heron' ? .89 : 1;
    const count = samples.filter(r => r.owner === task.owner).length;
    const familiarity = 1.06 - Math.min(count, 20) * .008;
    const difficulty = 1 + (task.difficulty - 3) * .08;
    const ratios = samples.map(r => (r.first + r.redo) / r.base).sort((a,b) => a-b);
    const bias = mean(samples.map(r => r.first / r.base));
    const rework = samples.filter(r => r.redo).length / samples.length;
    const load = mean(ratios) - bias;
    const fitFactor = skill * provider * familiarity * difficulty;
    const factor = fitFactor * (bias + load);
    const scatter = (rank(ratios, .9) - rank(ratios, .1)) / (2 * mean(ratios));
    const spread = clamp(scatter + (1 - task.confidence) * .32, .1, .55);
    return {factor, samples, spread, skill, provider, familiarity, rework, bias, load,
      count, difficulty, fitFactor, scatter, specialty: ['Specialist','Related','General'][fit-1] || 'New field'};
  }

  function finalSample(snapshot, id) {
    const task = snapshot.tasks.find(t => t.id === id);
    const row = O.calculate(snapshot).rows.find(r => r.id === id);
    const provider = snapshot.people[task.owner].provider;
    const original = summarize(task, provider, history[family(task)]);
    const base = task.minutes * original.fitFactor * row.pace;
    const retry = family(task) === 'glacier' && snapshot.incident === 'failure';
    const first = retry ? O.calculate({...snapshot, step:4}).rows.find(r => r.id === id).work : row.work;
    return {name:'Lakeshore', owner:task.owner, provider, base, first, redo:row.work-first, final:true};
  }

  // Never train a completed run on its own outcome. The opt-in view estimates the next run.
  O.calibration = (s, task, next = false) => {
    const samples = history[family(task)];
    const add = next && s.step === 11 && s.completed;
    return summarize(task, s.people[task.owner].provider,
      add ? [...samples, finalSample(s.completed, task.id)] : samples);
  };

  const pct = x => `${Math.round(x * 100)}%`;
  const fmt = x => Number(x.toFixed(1));
  const times = x => `×${x.toFixed(2)}`;
  const delta = x => x > 0 ? `+${fmt(x)}` : x < 0 ? `−${fmt(-x)}` : '±0';
  const part = (f, task) => f.rows.find(r => r.id === task.id);
  const isPreview = v => v.owner || v.provider || v.clean;
  const option = (id, title, selected) => `<option value="${O.esc(id)}" ${selected === id ? 'selected' : ''}>${O.esc(title)}</option>`;
  const metrics = ['P10', 'Median', 'P90'];

  // A common bandwidth keeps the two densities additive. The isolines share a baseline.
  function contours(points, extent) {
    const grid = Array.from({length:201}, (_, i) => i / 200);
    function density(data) {
      return grid.map(x => data.reduce((sum, p) => sum + Math.exp(-.5 * ((x - p.work / extent) * 30) ** 2), 0));
    }
    const all = density(points);
    const clean = density(points.filter(p => !p.redo));
    const scale = 152 / Math.max(...all);
    const path = (line, k) => `M0 180 ${line.map((v,i) => `L${i * 5} ${fmt(180 - v * scale * k)}`).join(' ')} L1000 180Z`;
    function layer(line, ink, fill) {
      return `<g fill="none" stroke="${ink}">
        <path d="${path(line,1)}" fill="${fill}" stroke-width="2" vector-effect="non-scaling-stroke"/>
        ${Array.from({length:13}, (_, i) => `<path d="${path(line,(i+1)/14)}" stroke-width=".8" opacity=".62" vector-effect="non-scaling-stroke"/>`).join('')}
      </g>`;
    }
    return `<svg viewBox="0 0 1000 180" preserveAspectRatio="none" aria-hidden="true">
      ${layer(all, '#aa562b', '#ffba71')}${layer(clean, '#156562', '#78c6b1')}
    </svg>`;
  }

  function distribution(task, c, base, v, planned) {
    const points = c.samples.map(r => ({...r, work: base * (r.first + r.redo) / r.base})).sort((a,b) => a.work-b.work);
    const preview = isPreview(v);
    const extent = Math.ceil(Math.max(points.at(-1).work, planned.work * 1.25) * 1.12);
    const target = points.find(r => r.final) || rank(points, .75);
    if (v.cursor == null) v.slip = points.indexOf(target);
    v.cursor = clamp(v.cursor ?? target.work / extent, 0, 1);
    const marks = [.1,.5,.9].map(q => rank(points,q).work);
    const film = `<div class="lr-print">
      <header><h2>${profiles[family(task)][0]}</h2><span>${points.length} simulated runs</span></header>
      <div class="lr-legend">
        ${v.clean ? '<span>First passes only</span>' : `<span>Clean runs</span><span>${points.filter(p=>p.redo).length} with rework</span>`}
        <strong>${preview ? `Dashed: plan ${planned.work}m` : 'Drag to set a work budget'}</strong>
      </div>
      <div class="lr-map">
        ${contours(points, extent)}
        ${preview ? `<i class="lr-reference" style="left:${100*planned.work/extent}%"></i>` : ''}
        <div class="lr-axis" aria-hidden="true">${Array.from({length:6},(_,i)=>`<span style="left:${i*20}%">${fmt(i*extent/5)}</span>`).join('')}</div>
        <div class="lr-pin" aria-hidden="true"><b></b></div>
        <input type="range" name="work-limit" data-key="cursor" aria-label="Inspect comparable work times in minutes" min="0" max="${extent}" step="0.1">
      </div>
      <div class="lr-ranks">${marks.map((m,i)=>`<span>${metrics[i]} <b>${fmt(m)}m</b></span>`).join('')}<strong data-hit></strong></div>
      <div class="lr-slip">
        <button data-key="prev" aria-label="Previous comparable run">‹</button><span data-slip></span>
        <button data-key="next" aria-label="Next comparable run">›</button>
      </div>
    </div>`;
    return {film, points, extent};
  }

  function readTape(panel, plot, v, move = 0) {
    const {points, extent} = plot;
    const limit = v.cursor * extent;
    const nearest = points.reduce((j,p,i) => Math.abs(p.work-limit) < Math.abs(points[j].work-limit) ? i : j, points[v.slip] ? v.slip : 0);
    v.slip = move ? ((v.slip ?? nearest) + move + points.length) % points.length : nearest;
    const item = points[v.slip];
    if (move) v.cursor = item.work / extent;
    const current = v.cursor * extent;
    const input = panel.querySelector('.lr-map input');
    input.value = current;
    const hit = points.filter(p => p.work <= current + 1e-8).length;
    input.setAttribute('aria-valuetext', `${fmt(current)} minutes covers ${hit} of ${points.length} runs. Nearby: ${item.name}`);
    const pin = panel.querySelector('.lr-pin');
    pin.style.left = `${v.cursor * 100}%`;
    pin.firstElementChild.textContent = `${fmt(current)}m`;
    pin.firstElementChild.style.translate = `${v.cursor < .1 ? 50 : v.cursor > .9 ? -50 : 0}% 0`;
    panel.querySelector('[data-hit]').textContent = `${pct(hit/points.length)} within`;
    panel.querySelector('[data-slip]').innerHTML = `<b>${item.name}</b> · ${O.esc(O.name(item.owner))} / ${item.provider}
      <small>${fmt(item.first)}m${item.redo ? ` + ${item.redo}m redo` : item.omitted ? ` (${item.omitted}m redo omitted)` : ' clean'} vs ${fmt(item.base)}m fitted · ${fmt(item.work)}m here</small>`;
  }

  function adjustment(label, info, amount) {
    return `<div><dt>${label}</dt><dd>${info}</dd><dd>${amount}</dd></div>`;
  }

  function channel(s, v, task, c, work, planned) {
    const owner = v.owner || task.owner;
    const provider = v.provider || s.people[owner].provider;
    const audition = isPreview(v);
    const mode = audition ? 'Preview' : s.completed && s.step===11 ? 'Next run' : 'Fitted work';
    const agents = Object.values(s.people).filter(p=>!p.human);
    return `<section class="lr-fit">
      <div class="lr-picker">${O.avatar(owner,40)}
        <select data-key="owner" name="trial-owner" aria-label="Preview another specialist">${agents.map(p => option(p.id,O.name(p.id),owner)).join('')}</select>
        <select data-key="provider" name="trial-provider" aria-label="Preview another provider">${['Finch','Heron'].map(p=>option(p,p,provider)).join('')}</select>
      </div>
      <div class="lr-output"><span>${mode}</span><strong>${task.minutes}m <i>→</i> ${fmt(work)}m</strong><span>±${pct(c.spread)}</span></div>
      <dl>
        ${adjustment('Skill', c.specialty, times(c.skill))}
        ${adjustment('Provider', provider, times(c.provider))}
        ${adjustment('Familiarity', `${c.count} similar`, times(c.familiarity))}
        ${adjustment('Difficulty', `${task.difficulty} of 5`, times(c.difficulty))}
        ${adjustment('First pass', 'Mean ratio', times(c.bias))}
        ${adjustment('Rework', `${pct(c.rework)} of runs`, `+${pct(c.load)}`)}
        ${adjustment('Pace', ['','Economy','Normal','Urgent'][task.priority],times(planned.pace))}
      </dl>
      <div class="lr-foot"><span>${audition ? `Plan: ${planned.work}m · ${delta(work-planned.work)}m` : `Confidence ${pct(task.confidence)}`}</span>
        ${audition ? '<button data-key="clear">Reset preview</button>' : '<button data-key="plan">Open plan ↗</button>'}
      </div>
    </section>`;
  }

  const reports = {trace:60, amber:72, glacier:46, replay:85, compare:0};
  const checks = {
    trace:'Seed 72 trace: 5 of 12 found the tower.', amber:'Lighting replay: 9 of 12 found it. Daylight contrast drops.',
    glacier:'Edge check passed. Clearance is tighter on the bend.', replay:'Matched controls, water and seed across 12 routes.',
    compare:'Tower finds: original 5, Amber 9, Glacier 10 of 12.',
  };
  function progress(s, task) {
    const status = O.status(task);
    const id = family(task);
    if (status === 'verified') return {reported:100, proof:100, note:O.familyStatus(id)==='verified' ? checks[id] : 'This part passed. Waiting for the other part before the combined check.'};
    if (status === 'planned') return {reported:0, proof:0, note:'Waiting for a start signal. No checks yet.'};
    if (id === 'glacier' && s.step >= 7) {
      if (s.step===8) return {reported:96, proof:50, note:'Edge mask present. Collision replay still pending.'};
      if (s.incident==='failure') return {reported:100, proof:50, note:'Edge mask present. Collision replay failed.'};
      if (s.incident==='blocked') return {reported:76, proof:0, note:'No mask artifact. Cannot start the collision replay.'};
      return {reported:65, proof:25, note:'Near bank marked. Far bank added to scope.'};
    }
    return {reported:reports[id], proof:0, note:'Owner update only. No checks yet.'};
  }

  function tracks(s, task, forecast, baseline) {
    const proof = progress(s,task);
    const change = forecast.minutes - baseline.minutes;
    return `<section class="lr-track">
      <header><h2>Run forecast</h2><strong>${forecast.minutes}m</strong><span>${forecast.low}–${forecast.high}m</span>
        <b>${s.step>=7 ? `${delta(change)}m vs plan` : `${forecast.cost} cr`}</b>
      </header>
      <div class="lr-rails lr-caption"><span>Inspect task</span><span>Scheduled minutes</span><span>Report</span><span>Proof</span></div>
      ${s.tasks.map(t=>{
        const p = progress(s,t), r = part(forecast,t);
        const pctDone = p.proof === 100;
        return `<button data-key="task-${O.esc(t.id)}" data-task="${O.esc(t.id)}" aria-pressed="${task===t}" class="lr-rails">
          <span>${O.avatar(t.owner,24)}<span>${O.esc(t.title)}</span></span>
          <span class="lr-lane"><i style="left:${r.start / forecast.minutes * 100}%;width:${r.duration / forecast.minutes * 100}%" class="${pctDone?'lr-proven':''}"><i style="width:${p.reported}%"></i></i></span>
          <span>${p.reported}%</span><span>${p.proof}%</span>
        </button>`;
      }).join('')}
      <p>${proof.note}</p>
    </section>`;
  }

  const incidents = {blocked:'Blocked', failure:'Failure', early:'Early', revised:'Revised'};
  function eventDesk(s, forecast, task, planned) {
    const active = s.step>=7;
    const event = O.incidents[s.incident];
    const latest = forecast.rows.find(r=>r.id==='glacier');
    const ended = s.step === 11;
    const c = ended ? O.calibration(s,task,true) : planned.calibration;
    const before = planned.calibration;
    const base = task.minutes * planned.pace;
    const change = c.samples.at(-1).redo
      ? `Rework ${pct(before.rework)} → ${pct(c.rework)} · Margin ±${pct(before.spread)} → ±${pct(c.spread)}`
      : `Next work ${fmt(base * before.factor)}m → ${fmt(base * c.factor)}m`;
    const title = ended ? 'Added to history' : s.step===10 ? 'Isaac’s preference' : s.step===9 ? 'Evidence ready' : s.step===8 ? 'Forecast revised' : active ? event[0] : 'Test the forecast';
    const copy = ended ? `${O.events[11].text} ${c.samples.length} runs now inform the next estimate.`
      : s.step === 10 ? 'Which direction should Isaac explore? This records feedback, not a release.'
      : s.step === 9 ? 'Glacier: 10 of 12, less clearance. Amber: 9 of 12, lower daylight contrast.'
      : active ? event[s.step===7?1:2] : 'Try a change on the shoreline. Compare what the owner reports with what the checks prove.';
    const next = s.step<6 ? ['Inspect progress',6] : s.step===6 ? ['Simulate blocker',7] : s.step===7 ? [s.incident==='early' || s.incident==='revised' ? 'Reforecast' : 'Recover',8] : s.step===8 ? ['Verify results',9] : s.step===9 ? ['Review',10] : ['Rewind to plan',4];
    const limiting = forecast.critical.find(id=>!['trace','glacier','compare'].includes(id));
    const bottleneck = s.incident==='early' && !forecast.critical.includes('glacier') && limiting && active
      ? `. “${O.esc(s.tasks.find(t=>t.id===limiting).title)}” limits the gain.` : '';
    return `<section class="lr-events">
      <div class="lr-cuts">${Object.entries(incidents).map(([key,label])=>`<button data-key="${key}" data-event="${key}" aria-pressed="${active && s.incident===key}">${label}</button>`).join('')}</div>
      <div aria-live="polite"><h2>${title}</h2><p>${O.esc(copy)}</p></div>
      <small>${ended ? change : (latest.incident + (s.step < 9 ? bottleneck : '')) || 'Each scenario jumps to the incident.'}</small>
      <div class="lr-actions">${s.step===10 ? ['amber','glacier','neither'].map(id=>`<button data-key="${id}" data-choice="${id}">${id[0].toUpperCase()+id.slice(1)}</button>`).join('')
        : `<button data-key="advance" data-step="${next[1]}">${next[0]}</button>`}</div>
    </section>`;
  }

  O.register('learning', root => {
    const v = O.state.local.learning ??= {id:'glacier'};
    const events = new AbortController();
    const panel = document.createElement('div');
    panel.className = 'lr-console';
    root.append(panel);
    let plot;
    function resetTrial(id) {
      Object.assign(v,{id, owner:null, provider:null, clean:false, cursor:null, slip:null});
    }
    function render(reason) {
      const s = O.state;
      if (reason==='message' || reason==='play' || reason==='pause') return;
      if (s.step!==v.step && (s.step===7 || s.step===11)) resetTrial('glacier');
      v.step=s.step;
      const task = s.tasks.find(t=>t.id===v.id) || s.tasks[0];
      const forecast = O.forecast(), baseline = O.calculate({...(s.completed || s),step:4});
      const planned = part(baseline,task), row = part(forecast,task);
      const owner = v.owner || task.owner;
      const candidate = {...task,owner};
      const trial = v.provider ? {...s,people:{...s.people,[owner]:{...s.people[owner],provider:v.provider}}} : s;
      const full = O.calibration(trial,candidate,true);
      const c = v.clean ? summarize(candidate,trial.people[owner].provider,
        full.samples.map(r=>({...r, omitted:r.redo, redo:0}))) : full;
      const base = task.minutes * planned.pace;
      const work = base * c.factor;
      plot = distribution(task,c,base*c.fitFactor,v,planned);
      const focus = panel.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      const summary=s.step>=7 ? `<div class="lr-brief"><strong>${s.decision ? `Isaac chose ${s.decision} · ${c.samples.length} samples` : O.incidents[s.incident][0]}</strong>Day forecast: ${baseline.minutes} → ${forecast.minutes} min</div>` : '';
      panel.innerHTML = `${summary}<header class="lr-head">
        <select data-key="task" name="calibration-task" aria-label="Task to calibrate">${s.tasks.map(t=>option(t.id,t.title,task.id)).join('')}</select>
        <div class="lr-cuts lr-mode">
          <button data-key="full" aria-pressed="${!v.clean}">With rework</button>
          <button data-key="clean" aria-pressed="${!!v.clean}">First pass only</button>
        </div>
        <span>${row.work}m work <i>+</i> ${row.verify}m checks <i>+</i> ${row.wait}m wait</span>
        <strong>${row.low}–${row.high}m</strong>
      </header>
      <div class="lr-main">${plot.film}${channel(s,v,task,c,work,planned)}</div>
      <div class="lr-main lr-bottom">${tracks(s,task,forecast,baseline)}${eventDesk(s,forecast,task,planned)}</div>
      <details ${v.method?'open':''}><summary>How calibration works</summary>
        <p>Each strip shows simulated work for one task family. Drag the pin to test a time budget. The closest run below uses today’s fit and pace: actual ÷ fitted minutes × today’s fitted minutes. Teal marks clean runs; orange includes a correction. Curves smooth the samples; ranks and coverage count the runs directly.</p>
        <p>Multiply nominal minutes by skill, provider, familiarity, difficulty and pace. Then multiply by the mean first-pass ratio plus mean extra work. More experience reduces the familiarity factor up to 20 runs. The P10–P90 half-width relative to the mean (${pct(c.scatter)}) plus 32% of missing confidence gives the work margin, bounded to 10–55%. The plan rounds work before adding incidents, checks and waits.</p>
        <p>Reports are simulated owner claims. Proof counts only checked milestones. A failed replay gets no completion credit. At feedback the finished work joins the sample for the next estimate. Waits and checks stay separate. Changing preference alone cannot change speed. Rewinding removes this run from history.</p>
      </details>`;
      panel.querySelector('details').ontoggle = e=>{v.method=e.target.open;};
      panel.querySelector('summary').dataset.key = 'method';
      readTape(panel,plot,v);
      if (focus) {
        const fallback = focus==='clear' ? '.lr-picker select' : '.lr-actions button';
        const target = panel.querySelector(`[data-key="${CSS.escape(focus)}"]`) || panel.querySelector(fallback);
        target.focus({preventScroll:true});
      }
    }
    const on = (type,fn) => panel.addEventListener(type,fn,{signal:events.signal});
    on('input',e=>{
      if (e.target.dataset.key!=='cursor') return;
      v.cursor = e.target.valueAsNumber / plot.extent;
      readTape(panel,plot,v);
    });
    on('change', e=>{
      const key = e.target.dataset.key;
      if (key==='task') resetTrial(e.target.value);
      else if (key==='owner' || key==='provider') {
        if (key==='owner') v.provider=null;
        v[key]=e.target.value;
        v.cursor=null;
      } else return;
      render();
    });
    on('click',e=>{
      const button=e.target.closest('button');
      if (!button) return;
      const {key,step,choice,event,task} = button.dataset;
      if (key==='prev'||key==='next') return readTape(panel,plot,v,key==='next'?1:-1);
      if (key==='plan') return O.open('plan');
      if (key==='clean' || key==='full') {
        v.clean = key==='clean';
        v.cursor=null;
      }
      if (choice) return O.decide(choice);
      if (event || step==='7') {
        resetTrial('glacier');
        return O.incident(event || 'blocked');
      }
      if (step) return O.seek(Number(step));
      if (task || key==='clear') resetTrial(task || v.id);
      render();
    });
    render();
    return {update:render, destroy:()=>events.abort()};
  });
})();
