(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const number = n => String(n).padStart(2, '0');
  const limit = 12;
  const agents = {
    atlas: { id: '01', name: 'Atlas', role: 'Studio head', shape: 'crown', mood: 'round', head: 'cube', paint: ['#ffffff', '#e2eaff', '#7586cd', '#84f5ff'] },
    halo: { id: '02', name: 'Halo', role: 'Creative director', shape: 'halo', mood: 'wink', head: 'dome', paint: ['#fff7ff', '#c8a2ff', '#7542d9', '#e6b7ff'], turn: 3, tilt: -5 },
    byte: { id: '03', name: 'Byte', role: 'Tech director', shape: 'fins', mood: 'bold', head: 'cube', paint: ['#dcf4ff', '#6cb1ff', '#334cda', '#8ceaff'], turn: -3, tilt: 4 },
    mochi: { id: '04', name: 'Mochi', role: 'Design lead', shape: 'cat', mood: 'smile', head: 'dome', paint: ['#ffe7ff', '#cc86ff', '#7934b5', '#f2bdff'], turn: 3, tilt: 5 },
    pip: { id: '05', name: 'Pip', role: 'Art lead', shape: 'rabbit', mood: 'smile', head: 'oval', paint: ['#fff1f5', '#ff88b1', '#cb3c79', '#ffb3d4'], tilt: -6, turn: 3 },
    volt: { id: '06', name: 'Volt', role: 'Engineering lead', shape: 'volt', mood: 'star', head: 'cube', paint: ['#eefff6', '#47efc3', '#038580', '#95ffe6'], tilt: 5, turn: -3 },
    scout: { id: '07', name: 'Scout', role: 'QA lead', shape: 'radar', mood: 'round', head: 'dome', paint: ['#ffffde', '#ffbd52', '#df6222', '#ffdf86'], tilt: -4, turn: -3 },
    kip: { id: '08', name: 'Kip', role: 'Interface', shape: 'twin', mood: 'wink', head: 'oval', paint: ['#f7e7ff', '#bba5ff', '#6f4cb7', '#e3bcff'], tilt: -5 },
    luma: { id: '09', name: 'Luma', role: 'UX', shape: 'sprout', mood: 'round', head: 'dome', paint: ['#fdf1ff', '#db85ff', '#8d2e92', '#ffb9ff'], tilt: 6 },
    fiz: { id: '10', name: 'Fiz', role: 'Props', shape: 'cap', mood: 'visor', head: 'cube', paint: ['#ffe3ea', '#ff7c84', '#aa365b', '#ffaab7'], tilt: -4 },
    dew: { id: '11', name: 'Dew', role: 'Lighting', shape: 'flower', mood: 'dots', head: 'oval', paint: ['#ffe7ff', '#f29ed3', '#a34191', '#fff1ea'], tilt: 4 },
    bo: { id: '12', name: 'Bo', role: 'Client', shape: 'bolts', mood: 'smile', head: 'dome', paint: ['#d9ffdb', '#a8eb75', '#338558', '#bbff90'], tilt: -6 },
    hex: { id: '13', name: 'Hex', role: 'Tools', shape: 'ring', mood: 'round', head: 'cube', paint: ['#e1fcff', '#56dddc', '#197e93', '#77ffec'], tilt: 4 },
    dot: { id: '14', name: 'Dot', role: 'Replay', shape: 'horn', mood: 'bold', head: 'oval', paint: ['#ffe7a8', '#ff9658', '#c25328', '#ffc973'], tilt: -4 },
    rio: { id: '15', name: 'Rio', role: 'Playtest', shape: 'star', mood: 'sleepy', head: 'dome', paint: ['#fff9da', '#ffdc72', '#c39625', '#fff4ac'], tilt: 6 }
  };
  const bot = makeRelayBots(agents);
  const tasks = [
    { from: 'pip', to: 'volt', title: 'Wire the tower lights', result: 'Tower lights follow the dusk switch.' },
    { from: 'volt', to: 'scout', title: 'Replay the first turn', result: 'The first turn stays visible on replay.' },
    { from: 'scout', to: 'mochi', title: 'Clarify the route marker', result: 'The new arrow points toward the tower.' },
    { from: 'mochi', to: 'pip', title: 'Paint the dusk sky', result: 'The sky fades from violet to blue.' }
  ];
  const leads = ['mochi', 'pip', 'volt', 'scout'];
  const crew = ['kip', 'luma', 'fiz', 'dew', 'bo', 'hex', 'dot', 'rio'];
  const names = keys => keys.map(key => agents[key].name).join(' → ');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const structure = [...document.querySelectorAll('[data-directors]')];
  const tree = $('#tree');
  const links = $('#links');
  const nodes = {};
  const mission = $('#mission');
  const advance = $('#advance');
  const newSession = $('#new-session');
  const history = $('#history');
  let state, rows, parent;

  tasks.forEach((task, index) => mission.add(new Option(task.title, index)));
  $('.cells').innerHTML = '<i></i>'.repeat(limit);
  $('#cap').textContent = `/ ${limit}`;

  function reportLines() {
    const directors = ['halo', 'byte'].slice(0, state.directors);
    rows = [['atlas'], ...(directors.length ? [directors] : []), leads, crew];
    parent = {};
    directors.forEach(key => parent[key] = 'atlas');
    leads.forEach((key, i) => parent[key] = directors[i >> 1] || directors[0] || 'atlas');
    crew.forEach((key, i) => parent[key] = leads[i >> 1]);
    if (!rows.flat().includes(state.selected)) state.selected = 'atlas';
  }

  function role(key) {
    return key === 'halo' && state.directors === 1 ? 'Studio director' : agents[key].role;
  }

  function route() {
    // Sending freezes the path. Changing the org only affects future requests.
    if (state.sent) return state.sent;
    const { from, to } = tasks[state.task];
    const chain = key => parent[key] ? [key, ...chain(parent[key])] : [key];
    const left = chain(from), right = chain(to);
    const common = left.find(key => right.includes(key));
    return left.slice(0, left.indexOf(common) + 1).concat(right.slice(0, right.indexOf(common)).reverse());
  }

  function reset() {
    state = {
      selected: 'pip', directors: 2, task: 0, serial: 1, budget: limit, phase: 'draft', sent: null,
      sessions: Object.fromEntries(Object.keys(agents).map(key => [key, 1]))
    };
    history.replaceChildren();
    reportLines();
    log('atlas', 'Studio assembled', '15 agents joined in session 01.');
    render();
  }

  function log(key, title, body) {
    const row = document.createElement('li');
    row.innerHTML = `${bot(key)}<div><strong>${title}</strong><p>${body}</p></div>`;
    history.prepend(row);
    history.scrollTop = 0;
    $('#events').textContent = history.childElementCount;
    $('#notice').textContent = `${title}. ${body} ${state.budget} budget units left.`;
  }

  function inspect(key) {
    state.selected = key;
    renderProfile();
    $('#notice').textContent = `${agents[key].name}, ${role(key)}. Session ${state.sessions[key]}.`;
  }

  for (const [key, agent] of Object.entries(agents)) {
    const button = document.createElement('button');
    button.className = leads.includes(key) ? 'node lead' : 'node';
    button.dataset.agent = key;
    button.style.setProperty('--tint', agent.paint[1]);
    button.innerHTML = `<span class="dock"></span>${bot(key)}<span class="caption"><strong>${agent.name}</strong><span></span></span><span class="pin">${icon('check')}</span>`;
    button.addEventListener('click', () => inspect(key));
    nodes[key] = button;
    tree.append(button);
  }

  tree.addEventListener('keydown', event => {
    const key = event.target.dataset.agent;
    const i = rows.findIndex(row => row.includes(key));
    if (i < 0 || event.ctrlKey || event.altKey || event.metaKey) return;
    const row = rows[i], j = row.indexOf(key);
    const next = rows[i + (event.key === 'ArrowUp' ? -1 : 1)];
    let target;
    switch (event.key) {
      case 'ArrowLeft': target = row[j - 1]; break;
      case 'ArrowRight': target = row[j + 1]; break;
      case 'ArrowUp': target = parent[key]; break;
      case 'ArrowDown': target = next?.find(child => parent[child] === key); break;
      case 'Home': target = 'atlas'; break;
      case 'End': target = crew.at(-1); break;
      default: return;
    }
    event.preventDefault();
    if (target) nodes[target].focus();
  });

  function renderProfile() {
    const key = state.selected, agent = agents[key];
    for (const [id, node] of Object.entries(nodes)) {
      const selected = key === id;
      node.setAttribute('aria-pressed', selected);
      node.tabIndex = selected ? 0 : -1;
    }
    $('#portrait').innerHTML = bot(key);
    $('#profile').style.setProperty('--tint', agent.paint[1]);
    $('#identity').textContent = agent.name;
    $('#agent-id').textContent = `AG-${agent.id}`;
    $('#position').textContent = role(key);
    $('#session').textContent = `Session ${number(state.sessions[key])}`;
    $('#keeper').textContent = parent[key] ? `Reports to ${agents[parent[key]].name}` : 'Heads the studio';
    newSession.setAttribute('aria-label', `New session for ${agent.name}, costs 1 unit`);
    const held = state.phase === 'sent' || state.phase === 'accepted' ? 2 : state.phase === 'carried' ? 1 : 0;
    const carry = state.phase === 'accepted' && key === tasks[state.task].to;
    newSession.disabled = !carry && state.budget <= held;
    newSession.title = newSession.disabled ? held ? 'Remaining units reserved for handoff and delivery' : 'Budget exhausted' : 'New session · 1 unit';
  }

  function renderRequest() {
    const task = tasks[state.task], path = route();
    const from = agents[task.from].name, to = agents[task.to].name;
    const ref = `R${number(state.serial)}`;
    const hops = path.length - 1;
    const blocked = state.phase === 'draft' && state.budget < hops + 2;
    const phases = {
      draft: ['Draft', 'Send request', 'send', hops, `${hops} hops to reach ${to}. Sending reserves 2 more units for handoff and delivery.`],
      sent: ['Received', 'Accept commitment', 'check', 0, `${ref} arrived from ${from}. Can ${to} take this on?`],
      accepted: ['Committed', 'Hand off to new session', 'session', 1, `${to} owns ${ref}. The next session keeps the commitment, not the permissions.`],
      carried: ['Carried', 'Deliver result', 'check', 1, `${to} still owns ${ref} in session ${number(state.sessions[task.to])}. Send the result back to ${from}.`],
      done: ['Delivered', 'Another request', 'plus', 0, `${to} → ${from}: ${task.result}`]
    };
    const [status, label, glyph, cost, detail] = phases[state.phase];
    $('#request').dataset.phase = state.phase;
    $('#status').textContent = status;
    mission.value = state.task;
    mission.disabled = state.phase !== 'draft';
    $('#route').innerHTML = path.map(key => `<li>${bot(key)}${agents[key].name}</li>`).join('');
    $('#detail').textContent = blocked ? `Need ${hops + 2} units including handoff and delivery. ${state.budget >= 4 ? 'Try a shorter route or reset.' : 'Reset to replenish the budget.'}` : detail;
    advance.disabled = blocked;
    advance.innerHTML = `${icon(glyph)}${label}${cost ? `<span>${icon('power')}${cost}</span>` : ''}`;
    advance.setAttribute('aria-label', cost ? `${label}, costs ${cost} ${cost === 1 ? 'unit' : 'units'}` : label);
  }

  function rollSession(key) {
    const task = tasks[state.task];
    const carries = key === task.to && ['accepted', 'carried'].includes(state.phase);
    const n = ++state.sessions[key];
    state.budget--;
    if (carries) state.phase = 'carried';
    log(key, `${agents[key].name} · Session ${number(n - 1)} → ${number(n)}`, carries ? `Carried R${number(state.serial)}: ${task.title}.` : 'Identity kept. No open commitment.');
  }

  advance.addEventListener('click', event => {
    const task = tasks[state.task];
    const ref = `R${number(state.serial)}`;
    const recipient = agents[task.to].name;
    state.selected = task.to;
    switch (state.phase) {
      case 'draft': {
        const path = route();
        if (state.budget < path.length + 1) return;
        state.sent = path;
        state.budget -= path.length - 1;
        state.phase = 'sent';
        log(task.from, `${ref} · ${task.title}`, names(path));
        break;
      }
      case 'sent':
        state.phase = 'accepted';
        log(task.to, `${recipient} committed to ${ref}`, `${task.title} · Session ${number(state.sessions[task.to])}`);
        break;
      case 'accepted': rollSession(task.to); break;
      case 'carried':
        state.phase = 'done';
        state.budget--;
        state.selected = task.from;
        log(task.to, `${ref} delivered to ${agents[task.from].name}`, task.result);
        break;
      case 'done':
        state.sent = null;
        state.task = (state.task + 1) % tasks.length;
        state.serial++;
        state.phase = 'draft';
        state.selected = tasks[state.task].from;
        break;
    }
    render();
    if (state.phase === 'sent' && event.detail && !reduced.matches) signal();
    if (advance.disabled) mission.focus({ preventScroll: true });
  });

  newSession.addEventListener('click', () => {
    rollSession(state.selected);
    render();
    if (newSession.disabled) (advance.disabled ? $('#reset') : advance).focus({ preventScroll: true });
  });
  mission.addEventListener('change', () => {
    state.task = Number(mission.value);
    state.selected = tasks[state.task].from;
    render();
    $('#notice').textContent = `${names(route())}. ${$('#detail').textContent}`;
  });
  structure.forEach(button => button.addEventListener('click', event => {
    const count = Number(button.dataset.directors);
    if (state.directors === count) return;
    state.directors = count;
    reportLines();
    render(event.detail > 0 && !reduced.matches);
    $('#notice').textContent = `${button.textContent}. ${state.sent ? 'Sent route preserved.' : $('#detail').textContent}`;
  }));
  $('#reset').addEventListener('click', reset);

  function render(move = false) {
    structure.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.directors) === state.directors));
    $('#count').textContent = `${rows.flat().length} agents`;
    $('#budget').setAttribute('aria-label', `${state.budget} of ${limit} budget units remaining`);
    $('#remaining').textContent = state.budget;
    document.querySelectorAll('.cells i').forEach((cell, i) => cell.classList.toggle('spent', i >= state.budget));
    renderProfile();
    renderRequest();
    draw(move);
  }

  function draw(move = false) {
    const width = tree.clientWidth, height = tree.clientHeight;
    if (!width || !height) return;
    const narrow = width < 600;
    const unit = Math.min(124, width / 6.5, height / (rows.length === 4 ? 5.65 : 4.6));
    const start = unit * .56 + 3, end = height - unit * .33 - (narrow ? 28 : 44);
    const gap = (end - start) / (rows.length - 1);
    const positions = {};
    rows.forEach((row, level) => row.forEach((key, j) => {
      const size = unit * (row === crew ? .63 : row === leads ? .88 : level ? .92 : 1);
      const x = width * ((j + .5) / row.length + (row === crew ? (j % 2 ? -.009 : .009) : 0));
      positions[key] = { x, y: start + gap * level, size };
    }));
    const path = route();
    const visible = path.every((key, i) => !i || parent[key] === path[i - 1] || parent[path[i - 1]] === key);
    tree.dataset.directors = state.directors;
    $('#path-key').hidden = !visible;
    $('#old-route').hidden = visible;
    $('#route').setAttribute('aria-label', visible ? 'Request route' : 'Route at time of sending, before reorganization');
    const previous = move ? Object.fromEntries(Object.entries(nodes).map(([id, node]) => [id, node.getBoundingClientRect()])) : {};
    for (const [key, node] of Object.entries(nodes)) {
      node.getAnimations().forEach(animation => animation.cancel());
      node.hidden = !positions[key];
      if (node.hidden) continue;
      const { x, y, size } = positions[key];
      node.style.cssText = `--tint:${agents[key].paint[1]};--size:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
      node.querySelector('.caption span').textContent = role(key);
      node.setAttribute('aria-label', `${agents[key].name}, ${role(key)}, session ${state.sessions[key]}`);
      node.classList.toggle('specialist', crew.includes(key));
      node.classList.toggle('owner', key === tasks[state.task].to && ['accepted', 'carried'].includes(state.phase));
    }
    drawLinks(positions, visible ? path : []);
    if (!move) return;
    // Continue from the current screen positions if another topology change interrupts this one.
    for (const key of Object.keys(positions)) {
      const before = previous[key], after = nodes[key].getBoundingClientRect();
      const from = before.width ? { transform: `translate(${before.x - after.x}px, ${before.y - after.y}px)` } : { opacity: 0 };
      nodes[key].animate([from, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.76,0,.24,1)' });
    }
    links.animate([{ opacity: .15 }, { opacity: 1 }], { duration: 220, easing: 'ease' });
  }

  function drawLinks(positions, path) {
    const edges = [];
    for (const [key, boss] of Object.entries(parent)) {
      const a = positions[boss], b = positions[key];
      const active = path.includes(key) && path.includes(boss);
      const gap = b.y - a.y;
      const straight = a.x === b.x;
      const sign = Math.sign(b.x - a.x) || 1;
      const side = Math.min(a.size * .32, Math.abs(b.x - a.x) * .48);
      const x = a.x + sign * (straight ? a.size * .28 : side), y = a.y + a.size * .14;
      const end = b.y - b.size * .25;
      const reach = straight ? a.size * .96 : Math.abs(b.x - x) * (Math.abs(a.x - b.x) > tree.clientWidth * .3 ? .72 : .54);
      const elbow = straight ? a.x + a.size * 1.18 : b.x;
      const d = `M${x} ${y} C${x + sign * reach} ${y} ${elbow} ${a.y + gap * .28} ${b.x} ${end}`;
      const color = agents[key].paint[1];
      edges.push(`<g class="wire${active ? ' active' : ''}" style="--wire:${color}">
        <path d="${d}" class="bloom"/><path d="${d}" class="trace"/>
        ${active ? `<path d="${d}" class="signal" data-link="${key}"/>` : ''}
        <circle cx="${b.x}" cy="${end}" r="3"/></g>`);
    }
    links.innerHTML = edges.join('');
  }

  function signal() {
    const path = route();
    const frames = [];
    path.slice(1).forEach((key, i) => {
      const down = parent[key] === path[i];
      const curve = links.querySelector(`[data-link="${down ? key : path[i]}"]`);
      const length = curve.getTotalLength();
      for (let step = 0; step <= 8; step++) {
        const point = curve.getPointAtLength(length * (down ? step : 8 - step) / 8);
        frames.push({ transform: `translate(${point.x}px,${point.y}px)` });
      }
    });
    const packet = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    packet.setAttribute('r', '4');
    packet.setAttribute('class', 'packet');
    links.append(packet);
    packet.animate(frames, { duration: path.length > 3 ? 380 : 270, easing: 'linear' }).onfinish = () => packet.remove();
  }

  reset();
  new ResizeObserver(() => draw()).observe(tree);
})();
