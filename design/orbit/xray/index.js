(() => {
  const O = window.Orbit;
  const { esc } = O;
  const filters = { all: 'All paths', crew: 'Delegation', inputs: 'Inputs', proof: 'Evidence' };
  const inks = { crew: '#96e5d5', provider: '#c9b5ff', inputs: '#93d2ff', proof: '#edd396', stop: '#ff956b' };
  const plates = {
    trace: ['First turn', 'Route reader', 'Reproduce the approach under identical conditions.', 'original'],
    amber: ['Amber', 'Light meter', 'Check the center lights against daylight. Contrast drops in bright light.', 'amber'],
    glacier: ['Glacier', 'Collision check', 'Check clearance at the inside turn. A stronger edge leaves less room.', 'glacier'],
    replay: ['Replay', 'Replay rig', 'Keep the viewpoint, water and route identical across all three studies.', 'original'],
    compare: ['Comparison', 'Route counter', 'Count tower finds across 12 synthetic runs per route.', 'original']
  };
  const symbols = {
    provider: 'M4 8 12 4l8 4-8 4zM4 12l8 4 8-4M4 16l8 4 8-4',
    mask: 'M3 5h18v14H3zM3 16l6-5 4 2 8-6M8 13v5m4-6v6m4-7v7',
    trace: 'M5 18c15 0 16-10 7-8-6 2-8-5 4-6M3 18a2 2 0 1 1 4 0 2 2 0 1 1-4 0M15 2l3 2-3 3',
    compare: 'M3 4h18v16H3zM12 2v20M5 15l3-4 2 2m4-4 2-2 3 4',
    check: 'M9 7H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5M8 13l3 3 5-6',
    proof: 'M6 3h9l4 4v14H6zM14 3v5h5M9 17v-3m3 3v-5m3 5v-7',
    phone: 'M7 2h10v20H7zM11 19h2M9 10l2 2 4-4',
    paused: 'M8 5v14m8-14v14', play: 'M7 4l12 8-12 8z',
    out: 'M5 19 19 5M7 5h12v12', back: 'M20 12H4m6-6-6 6 6 6',
    task: 'M4 4h16v16H4zM8 12l3 3 6-6', stop: 'M12 6v8m0 3v1',
  };
  const icon = (key, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="${symbols[key]}"/></svg>`;

  // Route coordinates are percentages of the glass, with a separate portrait projection.
  function exposure(task) {
    const { step, people, incident, tasks } = O.state;
    const key = task.parent || task.id;
    const [label, tool, check, look] = plates[key];
    const glacier = task.id === 'glacier';
    const atFault = glacier && step === 7;
    const missing = atFault && incident === 'blocked';
    const failed = atFault && incident === 'failure';
    const status = O.status(task);
    const ready = step >= 9;
    const nodes = new Map(), edges = [];
    function node(id, type, title, note, art, xy, narrow, details = {}) {
      nodes.set(id, { id, type, title, note, art, xy, narrow, ...details });
    }
    function link(from, to, verb, ink, stopped = false, waiting = false) {
      const group = ink === 'provider' ? 'crew' : ink;
      edges.push({ from, to, verb, group, stopped, waiting, color: inks[stopped ? 'stop' : ink] });
    }
    const owner = people[task.owner];
    const chain = O.delegation(task).map(id=>people[id]);
    chain.forEach((person, i) => {
      const u = chain.length === 1 ? 1 : i / (chain.length - 1);
      const { id, human, role } = person;
      node(id, human ? 'Human' : 'Agent', O.name(id), role, O.avatar(id, human ? 37 : 48),
        [8 + u * 42, 11], [12 + u * 76, 6], { person, open: ['org', 'View team'] });
      if (i) link(chain[i - 1].id, id, 'delegates to', 'crew');
    });
    if (!owner.human) {
      node('provider', 'Provider', owner.provider, `Simulated provider for ${O.name(owner.id)}. No connection or credentials.`, icon('provider'), [25, 31], [26, 19], { hue: inks.provider });
      link('provider', owner.id, 'supports', 'provider');
    }
    const row = O.forecast().rows.find(r => r.id === task.id);
    const intro = {
      trace: 'Reproduce the first turn at the pinned viewpoint before testing either route.',
      amber: 'Use warm center lights to guide the player. Check contrast in daylight.',
      glacier: 'Use the shoreline mask to mark the turn, then check that the player still has room to pass.',
      replay: 'Prepare one approach so both studies use the same camera, seed and water level.',
      compare: 'Compare tower finds after both variants and the replay pass their checks.'
    }[key];
    let note = intro, warning;
    if (glacier && step >= 7) {
      const [title, why, fix] = O.incidents[incident];
      warning = atFault ? title : `${title} · ${ready ? 'verified' : 'forecast revised'}`;
      note = atFault ? why : fix;
      if (missing) note = `${O.name(owner.id)} needs the mask before marking the turn. Comparison waits for Glacier. Atlas can restore the mask from the pinned scene.`;
      if (failed) note = `${O.name(owner.id)} must inset the edge and rerun the check before comparison.`;
    }
    node('focus', 'Task', task.title, note, O.scene(look), [50, 49], [56, 39], {
      label, status, warning, incident: glacier && step >= 7 ? row.incident : '', owner, open: ['plan', 'Open plan']
    });
    link(owner.id, 'focus', 'owns', 'crew');
    node('source', 'Source asset', 'Lakeshore', 'Original causeway. Seed 72, water 6, step 6. The first turn is pinned for every study.', O.scene(), [10, 80], [16, 61], {
      label: 'Seed 72', still: true, open: ['scene', 'Open original']
    });
    // Parallel A/B cuts share a station. Each cut remains separately selectable.
    const dependencies = tasks.filter(t => !t.parent && task.deps.includes(t.id));
    const onHold = O.status(tasks.find(t => t.id === 'glacier')) === 'blocked';
    if (key === 'glacier') {
      node('mask', 'Asset', 'Shoreline mask', missing ? 'Missing from the work package. Atlas can restore it from the pinned scene.' : 'Isolates the shoreline in the pinned scene for the edge pass.', icon('mask'), [31, 80], [47, 64], { label: 'Shore mask', fault: missing });
      link('source', 'mask', 'supplies', 'inputs');
      link('mask', 'focus', 'defines edges for', 'inputs', missing);
    }
    if (!dependencies.length) link('source', 'focus', 'anchors', 'inputs');
    dependencies.forEach((dep, i) => {
      const branch = dep.id;
      const cuts = tasks.filter(t => t === dep || t.parent === dep.id);
      const offset = i - (dependencies.length - 1) / 2;
      const name = plates[branch][0];
      const note = cuts.map(t => `${t.title}: ${O.name(t.owner)} (${O.status(t)})`).join('. ');
      node(dep.id, 'Input task', cuts.length > 1 ? `${name} · two parts` : dep.title, note, branch === 'trace' ? icon('trace') : O.scene(plates[branch][3]),
        [dependencies.length > 1 ? 30 : 11, 49 + offset * 21], [15, 39 + offset * 13], {
          label: name, task: dep.id, cuts, still: branch !== 'trace', fault: O.status(dep) === 'blocked'
        });
      link('source', dep.id, branch === 'trace' ? 'anchors' : 'is the baseline for', 'inputs');
      link(dep.id, 'focus', 'feeds', 'inputs', false, O.status(dep) === 'blocked');
    });
    node('check', 'Tool', tool, failed ? O.incidents.failure[1] : check, icon('check'), [72, 80], [85, 61], { fault: failed });
    link('focus', 'check', 'runs', 'proof', false, missing);
    const compare = tasks.find(t => t.id === 'compare');
    if (key !== 'compare') {
      node('compare', 'Task', compare.title, `${O.name(compare.owner)} compares both variants against the original using the same replay.`, icon('compare'), [90, 49], [84, 78], { task: 'compare', label: 'Compare' });
      link('check', 'compare', 'validates for', 'proof', failed, missing);
    }
    node('proof', 'Evidence', 'Tower finds', ready ? '12 synthetic runs per route. Glacier improves visibility but leaves less clearance. Amber loses contrast in daylight.' : 'Comparison pending. The report will count tower finds in 12 synthetic runs per route.', icon('proof'), [72, 21], [50, 85], { label: ready ? '12 trials' : 'Report', open: ['scene', 'View causeway'] });
    link(key === 'compare' ? 'check' : 'compare', 'proof', 'produces', 'proof', false, onHold);
    node('phone', 'Panel', 'Companion', 'Isaac reviews the evidence here. Recording a preference never replaces the original.', icon('phone'), [90, 11], [15, 85], { open: ['mobile', 'Open companion'] });
    link('proof', 'phone', 'informs', 'proof', false, onHold);
    if (key === 'compare') {
      nodes.get('provider').xy = [11, 29];
      nodes.get('provider').narrow = [49, 18];
      nodes.get('source').narrow = [15, 66];
      nodes.get('source').xy = [9, 53];
    }
    return { nodes, edges, chain, look, atFault, status };
  }

  // One measured path supplies the engraved channel, the direction marker and its moving signal.
  function channel(a, b, edge) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const bend = Math.abs(dx) > Math.abs(dy) ? [dx * .48, dy * .06] : [dx * .06, dy * .48];
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const [x, y] = bend;
    path.setAttribute('d', `M${a.x} ${a.y} C${a.x+x} ${a.y+y} ${b.x-x} ${b.y-y} ${b.x} ${b.y}`);
    const size = path.getTotalLength();
    const start = Math.min(a.r + 3, size * .47), end = Math.max(size - b.r - 3, size * .53);
    const stop = start + (end - start) * (edge.stopped ? .62 : 1);
    const sample = d => path.getPointAtLength(d);
    const d = edge.stopped ? stop : start + (end - start) * .62;
    const p = sample(d), q = sample(d - 1);
    const angle = Math.atan2(p.y - q.y, p.x - q.x) * 180 / Math.PI;
    const sign = edge.stopped ? `<circle r="11" fill="#552c22" stroke="currentColor" stroke-width="1.6"/><path d="M-4 -4 4 4M-4 4 4 -4" stroke="currentColor" stroke-width="2.4"/>` :
      `<path d="M-5-4 1 0-5 4" stroke="currentColor" stroke-width="2.1" transform="rotate(${angle})"/>`;
    const points = [];
    for (let i = start; i < stop; i++) points.push(sample(i));
    return {
      ...edge, points,
      svg: `<g style="color:${edge.color}" class="ox-wire${edge.waiting ? ' ox-wait' : ''}${edge.stopped ? ' ox-cut' : ''}${edge.hot ? ' ox-hot' : ''}"><path d="${path.getAttribute('d')}" stroke="currentColor"/><g transform="translate(${p.x} ${p.y})">${sign}</g></g>`
    };
  }

  function sparks(canvas) {
    const ctx = canvas.getContext('2d');
    let wires = [], visible = false, frame, then = 0, running = false;
    const clear = () => ctx?.clearRect(0, 0, canvas.width, canvas.height);
    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (now - then < 32) return;
      then = now;
      clear();
      wires.forEach(({ points, color, waiting, hot }, index) => {
        if (waiting || points.length < 14) return;
        const head = Math.floor((now * .065 + index * 83) % (points.length + 45));
        ctx.fillStyle = color;
        for (let i = 0; i <= 27; i++) {
          const p = points[head - i];
          if (!p) continue;
          ctx.globalAlpha = (1 - i / 28) * (hot ? .8 : .45);
          ctx.beginPath(); ctx.arc(p.x, p.y, hot ? 2 : 1.4, 0, Math.PI * 2); ctx.fill();
        }
        const p = points[head];
        if (p) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#fffce6';
          ctx.shadowColor = color;
          ctx.shadowBlur = hot ? 10 : 5;
          ctx.beginPath(); ctx.arc(p.x, p.y, hot ? 2.75 : 2, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }
      });
    }
    function sync() {
      cancelAnimationFrame(frame);
      clear();
      if (ctx && running && visible) frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(entries => {
      visible = entries.at(-1).intersectionRatio >= .1;
      sync();
    }, { threshold: .1 });
    observer.observe(canvas);
    return {
      draw(next, width, height) {
        const dpr = Math.min(2, devicePixelRatio || 1);
        canvas.width = Math.ceil(width * dpr); canvas.height = Math.ceil(height * dpr);
        ctx?.scale(dpr, dpr);
        wires = next;
      },
      play(on) { running = on; sync(); },
      destroy() { observer.disconnect(); running = false; sync(); }
    };
  }

  O.register('xray', root => {
    const s = O.state;
    const ui = s.local.xray ??= { task: 'glacier', selected: 'focus', group: 'all', still: false };
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    root.innerHTML = `<div class="ox-desk">
      <div class="ox-tools">
        <select aria-label="Inspect task"></select>
        <div class="ox-filters" role="group" aria-label="Filter paths">${Object.entries(filters).map(([key, text]) => `<button data-filter="${key}">${text}</button>`).join('')}</div>
        <button class="ox-motion" data-act="motion"></button>
      </div>
      <button class="ox-peek" data-act="inspect"></button>
      <div class="ox-view">
        <div class="ox-map" role="group" aria-label="Workspace relationships">
          <svg class="ox-lines" fill="none" aria-hidden="true"></svg><canvas aria-hidden="true"></canvas>
          <div class="ox-nodes"></div>
        </div>
        <aside class="ox-detail" aria-label="Relationship inspector"></aside>
      </div>
    </div>`;
    const $ = sel => root.querySelector(sel);
    const select = $('select'), glass = $('.ox-map'), detail = $('.ox-detail'), flow = sparks($('canvas'));
    let graph, lastStep, lastIncident, paths;
    function showTask(id) {
      ui.task = id;
      ui.group = 'all';
      ui.selected = 'focus';
    }
    function animate() {
      const button = $('.ox-motion');
      const on = !reduce.matches && !ui.still;
      button.hidden = reduce.matches;
      button.title = on ? 'Pause path motion' : 'Resume path motion';
      button.setAttribute('aria-label', button.title);
      button.innerHTML = icon(on ? 'paused' : 'play', 17);
      flow.play(on);
    }
    function draw() {
      const w = glass.clientWidth, h = glass.clientHeight;
      if (!w || !h) return;
      const portrait = w < 560;
      const coords = new Map();
      const crew = ui.group === 'crew';
      const count = graph.chain.length;
      const long = count > 4;
      glass.classList.toggle('ox-long', long);
      for (const button of glass.querySelectorAll('button')) {
        const n = graph.nodes.get(button.dataset.pick);
        let [x, y] = portrait ? n.narrow : n.xy;
        if (crew) {
          if (n.person) { x = 12 + graph.chain.indexOf(n.person) / (count - 1) * 76; y = 17; }
          if (n.id === 'provider') [x, y] = [22, 52];
          if (n.id === 'focus') [x, y] = [64, 64];
        }
        if (long) {
          if (n.person) {
            const i = graph.chain.indexOf(n.person);
            const pivot = Math.ceil(count / 2);
            const span = portrait || crew ? 77 : 50;
            x = 10 + span * (i < pivot ? 1 - i / (pivot - 1) : (i - pivot) / (count - pivot - 1));
            y = i < pivot ? 6 : 19;
          }
          if (!crew && n.id === 'provider') [x, y] = portrait ? [60, 26] : [64, 33];
        }
        if (ui.group === 'inputs' && !portrait) {
          if (n.id === 'focus') [x, y] = [73, 48];
          else if (n.id === 'source') [x, y] = [12, 48];
          else if (n.id === 'mask') [x, y] = [42, 69];
          else [x, y] = [42, graph.nodes.has('mask') ? 27 : y];
        }
        button.style.left = `${x}%`; button.style.top = `${y}%`;
        coords.set(n.id, { x: x * w / 100, y: y * h / 100, r: button.offsetHeight / 2 + (n.id === 'focus' ? 13 : 0) });
      }
      const wires = paths.map(edge => channel(coords.get(edge.from), coords.get(edge.to), {
        ...edge, hot: edge.from === ui.selected || edge.to === ui.selected
      }));
      $('.ox-lines').innerHTML = wires.map(e => e.svg).join('');
      flow.draw(wires, w, h);
    }
    function inspect(n) {
      const isTask = n.id === 'focus';
      const open = n.open && `<button data-act="open">${n.open[1]} ${icon('out', 15)}</button>`;
      const pairs = graph.edges.filter(e => e.to === n.id || e.from === n.id);
      const links = pairs.map(({ from, to, verb, stopped, waiting, color }) => {
        const upstream = to === n.id;
        const neighbor = graph.nodes.get(upstream ? from : to);
        const incoming = { 'delegates to': 'Delegated by', owns: 'Owner', supports: 'Supported by', supplies: 'Supplied by', 'validates for': 'Checked by', produces: 'Produced by', runs: 'Run by', informs: 'Evidence from' };
        const direction = stopped ? 'Interrupted' : waiting ? 'Waiting' : upstream ? incoming[verb] || 'Input from' : verb[0].toUpperCase() + verb.slice(1);
        const sentence = `${graph.nodes.get(from).title} ${verb} ${graph.nodes.get(to).title}`;
        return `<button data-hop="${neighbor.id}" style="--wire:${color}" aria-label="${esc(`${direction}: ${sentence}`)}" title="${esc(sentence)}">
          <span aria-hidden="true">${upstream ? '←' : '→'}</span>
          <span>${esc(neighbor.title)}<small>${direction} · ${neighbor.type}</small></span></button>`;
      }).join('');
      const scores = n.id === 'proof' ? `<div class="ox-scores">${[['Original', 5], ['Amber', 9], ['Glacier', 10]].map(([name, count], i) => `<span>${name}<b>${s.step >= (i ? 9 : 6) ? count + '/12' : '—'}</b></span>`).join('')}</div>` : '';
      const owner = isTask ? `<button class="ox-owner" data-hop="${n.owner.id}">${O.avatar(n.owner.id, 34)} ${esc(O.name(n.owner.id))}</button>` : '';
      const trail = ['proof', 'compare', 'check', 'focus', graph.nodes.has('mask') ? 'mask' : graph.nodes.has('trace') ? 'trace' : null, 'source']
        .filter(id => graph.nodes.has(id)).map(id => graph.nodes.get(id));
      const trace = ui.group === 'proof' && n.id === 'source' && !graph.nodes.has('amber')
        ? `<div class="ox-trail">${trail.map(t => `<button data-hop="${t.id}">${esc(t.label || t.title)}</button>`).join(' ← ')}</div>` : '';
      $('.ox-peek').innerHTML = `<span>${esc(n.warning || n.title)}</span> Inspect ↓`;
      detail.innerHTML = `<div class="ox-title" aria-live="polite" tabindex="-1">
        <div><span>${n.type}${n.status ? ` · <strong>${n.status}</strong>` : ''}</span>${owner}</div>
        <h2>${esc(n.warning || n.title)}</h2>
        ${n.id === 'source' ? `<div class="ox-still">${O.scene()}</div>` : ''}
        <p>${esc(n.note)}</p>${n.incident ? `<b class="ox-cost">${esc(n.incident)}</b>` : ''}${scores}
      </div>
      <div class="ox-actions">
        ${isTask && graph.atFault ? `<button class="ox-main" data-act="next">${graph.status === 'blocked' ? 'See recovery' : 'See revision'}</button>` : ''}
        ${n.cuts?.length > 1 ? n.cuts.map(t => `<button data-task="${t.id}">${esc(t.title)}</button>`).join('') : n.task ? '<button class="ox-main" data-act="task">Inspect task</button>' : ''}
        ${n.id === 'proof' ? '<button class="ox-main" data-act="trace">Trace to source</button>' : ''}
        ${open || ''}
      </div>
      ${trace}<div class="ox-list">${links}</div>
      ${!isTask ? `<button class="ox-return" data-hop="focus">${icon('back', 16)} ${esc(graph.nodes.get('focus').title)}</button>` : ''}`;
    }
    function render() {
      const focus = root.contains(document.activeElement) ? document.activeElement : null;
      const focusKey = focus && [...focus.attributes].find(a => a.name.startsWith('data-'));
      const scroll = detail.scrollTop;
      if (s.step === 7 && (lastStep !== 7 || lastIncident !== s.incident)) showTask('glacier');
      if (!s.tasks.some(t => t.id === ui.task)) showTask('glacier');
      lastStep = s.step; lastIncident = s.incident;
      graph = exposure(s.tasks.find(t => t.id === ui.task));
      const options = s.tasks.map(t => `<option value="${t.id}">${esc(t.title)}</option>`).join('');
      if (select.innerHTML !== options) select.innerHTML = options;
      select.value = ui.task;
      for (const btn of root.querySelectorAll('[data-filter]')) btn.setAttribute('aria-pressed', btn.dataset.filter === ui.group);
      paths = graph.edges.filter(e => ui.group === 'all' || e.group === ui.group || (ui.group === 'proof' && e.group === 'inputs'));
      const visible = new Set(paths.flatMap(e => [e.from, e.to]));
      if (!visible.has(ui.selected)) ui.selected = 'focus';
      const selected = graph.nodes.get(ui.selected);
      glass.dataset.status = graph.status;
      glass.dataset.group = ui.group;
      $('.ox-nodes').innerHTML = [...graph.nodes.values()].filter(n => visible.has(n.id)).map(n => {
        const color = n.fault || n.status === 'blocked' ? inks.stop : n.person?.color || n.hue || paths.find(e => e.to === n.id || e.from === n.id)?.color || inks.crew;
        return `<button class="ox-node${n.still ? ' ox-photo' : ''}${n.fault ? ' ox-fault' : ''}" data-pick="${n.id}" style="--accent:${esc(color)}" aria-pressed="${n === selected}" aria-label="${esc(`${n.type}: ${n.title}${n.status ? ', ' + n.status : ''}`)}" title="${esc(n.title)}">
          <span class="ox-art">${n.art}</span><span class="ox-label">${esc(n.label || n.title)}${n.status ? `<small>${n.status}</small>` : ''}</span></button>`;
      }).join('');
      draw();
      inspect(selected);
      detail.scrollTop = scroll;
      if (focusKey && !focus.isConnected) {
        const next = $(`[${focusKey.name}="${CSS.escape(focusKey.value)}"]`) || $(`[data-pick="${ui.selected}"]`);
        next?.focus({ preventScroll: true });
      }
    }
    select.onchange = () => { showTask(select.value); render(); detail.scrollTop = 0; };
    root.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const { filter, pick, hop, act } = btn.dataset;
      const selected = graph.nodes.get(ui.selected);
      if (act === 'motion') { ui.still = !ui.still; animate(); return; }
      if (act === 'inspect') {
        $('.ox-title').focus({ preventScroll: true });
        detail.scrollIntoView({ block: 'start' });
        return;
      }
      if (act === 'next') return O.seek(8);
      if (btn.dataset.task) showTask(btn.dataset.task);
      if (act === 'open') {
        if (selected.id === 'source') return O.openScene('original');
        if (selected.id === 'proof') return O.openScene(graph.look);
        return O.open(selected.open[0]);
      }
      if (act === 'task') showTask(selected.task);
      if (act === 'trace') { ui.selected = 'source'; ui.group = 'proof'; }
      if (filter) {
        ui.group = filter;
        ui.selected = ({ all: 'focus', crew: graph.chain[0].id, inputs: graph.nodes.has('mask') ? 'mask' : 'source', proof: 'proof' })[filter];
      }
      if (hop || pick) {
        ui.selected = hop || pick;
        if (!$(`[data-pick="${ui.selected}"]`)) ui.group = 'all';
      }
      render();
      detail.scrollTop = 0;
    };
    const observer = new ResizeObserver(draw);
    render(); animate(); observer.observe(glass);
    reduce.addEventListener('change', animate);
    return {
      update(reason) { if (!['play', 'pause', 'message'].includes(reason)) render(); },
      destroy() { flow.destroy(); observer.disconnect(); reduce.removeEventListener('change', animate); root.onclick = null; }
    };
  });
})();
