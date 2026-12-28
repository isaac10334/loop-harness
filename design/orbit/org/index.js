(() => {
  'use strict';
  const O = window.Orbit;
  const esc = O.esc;
  // Departments anchor the chart. A change of manager moves a route, never an island.
  const sites = {
    isaac: [358, 106], alex: [643, 99], nova: [500, 216],
    mira: [213, 305], pip: [97, 450], echo: [292, 482],
    atlas: [789, 305], kestrel: [706, 480], forge: [903, 444], sol: [500, 444]
  };
  const islands = [
    ['isaac', 500, 146, 500, 46, '#34776a', '#9ee5b2', 'M260 76Q274 51 327 48T412 17Q483 -6 540 18T646 22Q721 31 726 78T758 135Q765 177 703 185T623 224Q589 272 510 285T392 252Q371 199 309 196T229 165Q204 132 242 115Z'],
    ['mira', 192, 392, 143, 217, '#756188', '#e7bcf7', 'M30 400Q78 377 62 329T87 252Q110 236 160 249T214 220Q265 207 289 253T331 303Q384 329 360 365T378 456Q403 506 359 529T295 577Q243 599 209 551T144 539Q110 568 53 524T30 400Z'],
    ['atlas', 814, 388, 843, 217, '#326793', '#93d4f3', 'M637 407Q663 371 651 331T707 266Q759 256 779 224T861 240Q884 259 924 247T969 285Q985 314 942 351T973 417Q1006 472 957 501T858 505Q832 498 810 546T732 579Q672 566 676 526T638 490Q593 454 637 407Z'],
    ['sol', 501, 455, 500, 551, '#94603f', '#ffd194', 'M397 438Q425 409 410 376T465 343Q498 363 535 344T596 375Q578 407 602 434T583 490Q565 504 576 530T523 580Q464 591 437 544T401 502Q377 474 397 438Z']
  ];
  const at = ([x, y]) => `left:${x / 10}%;top:${y / 6}%`;
  const icons = {
    map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
    tree: 'M9 3h6v5H9zm3 5v5M5 16v-3h14v3M2 16h6v5H2zm14 0h6v5h-6z',
    reports: 'M4 19L20 4M8 4h12v12',
    direct: 'M5 4h14q2 0 2 2v9q0 2-2 2h-9l-5 4v-4q-2 0-2-2V6q0-2 2-2zm2 5h10M7 12h6',
    groups: 'M9 2a4 4 0 1 0 .01 0M2 21v-2a7 6 0 0 1 14 0v2M16 3a4 4 0 0 1 0 7.8M18 14q4 1 4 6',
    key: 'M8 12a5 5 0 1 0 4 4L22 6l-4-4-3 3 2 2-2 2-2-2z',
    work: 'M4 5h16v16H4zm5 0V2h6v3M8 13l3 3 5-6',
    undo: 'M9 5l-6 6 6 6M4 11h10q7 0 7 8'
  };
  function icon(id) {
    return `<svg class="org-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[id]}"/></svg>`;
  }

  function chart() {
    let seed = 72;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const waves = Array.from({length: 250}, () => {
      const x = Math.round(rnd() * 1000), y = Math.round(rnd() * 600);
      return `<path d="M${x} ${y}h${Math.round(rnd() * 18 + 4)}m-11 4h5" opacity="${(.1 + rnd() * .23).toFixed(2)}"/>`;
    }).join('');
    const shelves = islands.map(([, x, y, , , fill, edge, d], i) => {
      const level = (scale, rise, attr) => `<use href="#org-reef-${i}" transform="translate(${x} ${y + rise}) scale(${scale}) translate(${-x} ${-y})" ${attr}/>`;
      return `<defs><path id="org-reef-${i}" d="${d}"/></defs>
        ${level(1.12, 12, 'fill="#428a93" fill-opacity=".14" stroke="#4f979c" stroke-opacity=".32"')}
        ${level(1.06, 9, 'fill="#3a8185" fill-opacity=".26" stroke="#629da1" stroke-opacity=".54"')}
        <g fill="${fill}" stroke="${edge}">
          ${level(1, 10, 'stroke-opacity=".35"')}${level(1, 9, 'fill="#04151f" fill-opacity=".62" stroke="none"')}
          ${level(1, 0, 'stroke-width="1.8"')}${level(1, 0, 'fill="url(#org-hill)" stroke="none"')}
          ${[.92,.83,.71,.59,.46].map(k => level(k, -3, 'fill="none" stroke-opacity=".24"')).join('')}
        </g>`;
    }).join('');
    const pines = [[273,145],[414,73],[578,89],[678,146],[117,302],[310,366],[170,487],[255,421],[896,304],[801,423],[713,351],[763,529],[538,390],[457,497]].map(([x,y]) =>
      `<g transform="translate(${x} ${y})">${[[0,0,1],[-12,6,.7],[15,3,.78],[6,10,.53]].map(([u,v,z]) => `<use href="#org-fir" transform="translate(${u},${v}) scale(${z})"/>`).join('')}</g>`).join('');
    return `<svg class="org-sea" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="org-hill" x2=".22" y2="1"><stop stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#001720" stop-opacity=".6"/></linearGradient>
        <pattern id="org-grid" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M0 80V0H80" stroke="#83bdcd" stroke-opacity=".15" fill="none"/><path d="M37 40h6m-3-3v6" stroke="#83bdcd" opacity=".35"/></pattern>
        <g id="org-fir"><path d="M0 0l20 5-16-9" fill="#051b29" opacity=".45"/><path d="M0 -25L-8 -2 0 1 8 -2Z" fill="#0d3137"/><path d="M0 -25L-8 -2 0 -5" fill="#91c4b1"/></g>
      </defs>
      <path fill="url(#org-grid)" d="M0 0H1000V600H0z"/><g stroke="#77bac0">${waves}</g>${shelves}${pines}
      <g fill="#487981" stroke="#88b2b1" stroke-width="1.5"><path d="M328 182l25 5-4 8-28-3zM301 202l16 4-4 7-12-2zM625 285l13-9 11 9-14 7zM944 562l-32 9-9-10 28-13zM866 556l13 5-10 5-13-6z"/></g>
    </svg>`;
  }

  O.register('org', root => {
    const s = O.state, people = s.people, ids = Object.keys(sites);
    const local = s.local.org ??= {
      view: 'map', layer: 'reports', history: [], group: 0,
      groups: [{name: 'First turn review', members: ['mira', 'forge', 'sol']}]
    };
    const name = id => esc(O.name(id));
    const members = () => local.groups[local.group]?.members || [];
    const children = id => ids.filter(key => people[key].manager === id);
    let active = s.selected, previous = s.selected;
    let dest, drag, skipClick, snapshot, ledgerKey, groupDraft = false;
    const desk = document.createElement('div');
    desk.className = 'org-desk';
    root.append(desk);
    const $ = selector => desk.querySelector(selector);
    const all = selector => [...desk.querySelectorAll(selector)];
    const buttons = (key, items) => items.map(([id,label]) => `<button data-${key}="${id}">${icon(id)}${label}</button>`).join('');
    desk.innerHTML = `<section class="org-main" aria-label="Organization explorer">
      <div class="org-tools">
        <div role="group" aria-label="View">${buttons('view', [['map','Map'],['tree','Hierarchy']])}</div>
        <div role="group" aria-label="Connections">${buttons('layer', [['reports','Reporting'],['direct','Messages'],['groups','Groups']])}</div>
      </div>
      <div class="org-field">
        <div class="org-map" aria-label="Departments" role="group">
          ${chart()}
          ${islands.map(([id,,,x,y]) => `<span class="org-region" style="${at([x,y])}">${esc(people[id].department)}</span>`).join('')}
          <svg class="org-routes" aria-hidden="true"></svg>
          <div class="org-pins"></div>
        </div>
        <div class="org-tree" aria-label="Reporting hierarchy" role="group" hidden></div>
        <svg class="org-drag-line" aria-hidden="true"></svg>
      </div>
      <div class="org-bar"><span class="org-key"></span><span class="org-hint" role="status"></span><button data-undo hidden>${icon('undo')} Undo</button><button data-inspect></button></div>
    </section>
    <aside class="org-details" aria-label="Responsibilities">
      <div class="org-identity"></div><div class="org-action"></div><div class="org-ledger"></div>
    </aside>`;
    const field = $('.org-field'), map = $('.org-map'), tree = $('.org-tree');
    const notice = text => $('.org-hint').textContent = text;
    const allowMove = (id, to) => people[id].manager !== to && O.canReport(id, to);
    const last = () => local.history.at(-1);
    function updateHint() {
      const move = last();
      $('[data-undo]').hidden = local.layer !== 'reports' || !move || people[move.id].manager !== move.to || !allowMove(move.id, move.from);
      $('[data-inspect]').textContent = local.layer === 'groups' ? 'Edit groups ↓' : local.layer === 'direct' ? 'Write ↓' : `Inspect ${O.name(active)} ↓`;
      const mapView = local.view === 'map';
      if (local.layer === 'reports') notice('Drag an agent onto a manager or select an agent and press M.');
      if (local.layer === 'direct') notice(mapView ? 'Dashed line: proposed message. Solid lines: direct messages sent.' : 'Select a sender. A message never changes the reporting tree.');
      if (local.layer === 'groups') notice('Temporary membership only. Managers and permissions stay the same.');
    }

    function routes() {
      const svg = $('.org-routes');
      if (map.hidden) return;
      const w = map.clientWidth, h = map.clientHeight;
      const point = id => [sites[id][0] * w / 1000, sites[id][1] * h / 600];
      const links = [];
      function wire(a, b, kind, curve = .12) {
        const [x, y] = point(a), [u, v] = point(b);
        const dx = u - x, dy = v - y;
        const cx = (x + u) / 2 + curve * dy, cy = (y + v) / 2 - curve * dx;
        const midX = (x + 2 * cx + u) / 4, midY = (y + 2 * cy + v) / 4;
        const d = `M${x} ${y}Q${cx} ${cy} ${u} ${v}`;
        links.push(`<g class="org-${kind}"><path d="${d}" class="org-case"/><path d="${d}" class="org-thread"/>${kind === 'tie' ? '' : `<path d="M6 0L-4 -5V5Z" transform="translate(${midX} ${midY}) rotate(${Math.atan2(dy, dx) * 180 / Math.PI})"/>`}</g>`);
      }
      if (local.layer === 'reports') {
        const edges = ids.filter(id => people[id].manager);
        const lit = id => id === active || people[id].manager === active;
        edges.sort((a,b) => lit(a) - lit(b)).forEach(id => wire(id, people[id].manager, lit(id) ? 'hot' : 'normal'));
      } else if (local.layer === 'direct') {
        const seen = new Set();
        for (const {from, to} of s.messages) {
          if (!ids.includes(from) || !ids.includes(to) || from === to || seen.has(from + ':' + to)) continue;
          seen.add(from + ':' + to);
          wire(from, to, from === active || to === active ? 'sent' : 'normal', .25);
        }
        if (dest && !seen.has(active + ':' + dest)) wire(active, dest, 'draft', .25);
      } else {
        const list = members();
        if (list.length > 1) {
          const center = [0,1].map(k => list.reduce((n, id) => n + point(id)[k], 0) / list.length);
          const angle = id => Math.atan2(point(id)[1] - center[1], point(id)[0] - center[0]);
          const ring = [...list].sort((a,b) => angle(a) - angle(b));
          if (ring.length === 2) wire(...ring, 'tie');
          else ring.forEach((id,i) => wire(id, ring[(i+1) % ring.length], 'tie'));
        }
      }
      svg.innerHTML = links.join('');
    }

    function portrait(id, size) {
      return `<span class="org-portrait" aria-hidden="true">${O.avatar(id, size)}</span>`;
    }
    function person(id, detail, row) {
      const p = people[id], manager = p.manager ? `Reports to ${name(p.manager)}` : 'Human lead';
      const desc = `${name(id)}, ${esc(p.role)}. ${manager}.`;
      return `<button data-person="${id}" aria-label="${desc}" title="${desc}" ${row ? '' : `style="${at(sites[id])}"`}>
        ${portrait(id, row ? 32 : 54)}<span class="org-name">${name(id)}</span>${detail}</button>`;
    }
    function hierarchy(id) {
      const p = people[id], reports = children(id);
      const detail = `<span class="org-role">${esc(p.role)}</span><span class="org-unit">${esc(p.department)}</span>`;
      return `<li>${person(id,detail,true)}${reports.length ? `<ul>${reports.map(hierarchy).join('')}</ul>` : ''}</li>`;
    }
    function drawPeople() {
      map.hidden = local.view !== 'map';
      tree.hidden = !map.hidden;
      if (!map.hidden) {
        $('.org-pins').innerHTML = ids.map(id => person(id,'',false)).join('');
        tree.innerHTML = '';
      } else {
        $('.org-pins').innerHTML = '';
        tree.innerHTML = `<ul>${ids.filter(id => !people[id].manager).map(hierarchy).join('')}</ul>`;
      }
    }
    function sync() {
      desk.dataset.layer = local.layer;
      for (const prop of ['view','layer']) {
        all(`button[data-${prop}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset[prop] === local[prop]));
      }
      for (const b of all('[data-person]')) {
        const id = b.dataset.person;
        b.setAttribute('aria-pressed', id === active);
        b.toggleAttribute('data-drag', local.layer === 'reports' && !people[id].human);
        b.toggleAttribute('data-member', local.layer === 'groups' && members().includes(id));
        b.toggleAttribute('data-to', local.layer === 'direct' && id === dest);
      }
      routes();
      updateHint();
    }

    function options(values, selected) {
      return values.map(id => `<option value="${id}" ${id === selected ? 'selected' : ''}>${name(id)} · ${esc(people[id].department)}</option>`).join('');
    }
    function jump(id) {
      return `<button data-jump="${id}">${portrait(id,24)}${name(id)}</button>`;
    }
    function reporting() {
      const p = people[active], reports = children(active);
      const candidates = ids.filter(id => p.manager === id || allowMove(active,id));
      return `${p.human ? '<p>Human lead · no manager</p>' : `<form class="org-move">
          <label for="org-manager">Reports to</label>
          <div class="org-row"><select id="org-manager">${options(candidates,p.manager)}</select><button disabled>Move</button></div>
        </form>`}
        <div class="org-reports"><h3>Direct reports <small>${reports.length}</small></h3>${reports.length ? `<div class="org-links">${reports.map(jump).join('')}</div>` : ''}</div>`;
    }
    function thread() {
      const conversations = s.messages.filter(m => m.from === active && m.to === dest || m.from === dest && m.to === active);
      $('.org-messages').innerHTML = conversations.length ? conversations.slice(-3).map(m => `<p><b>${name(m.from)}</b> ${esc(m.text)}</p>`).join('') : '<p>No direct messages between these two yet.</p>';
    }
    function direct() {
      const recipients = ids.filter(id => id !== active);
      if (!dest || dest === active) dest = recipients.find(id => !people[id].human && people[id].department !== people[active].department);
      return `<form class="org-send">
        <label for="org-dest">Direct message to</label><select id="org-dest">${options(recipients,dest)}</select>
        <div class="org-messages"></div>
        <textarea rows="2" maxlength="360" placeholder="Ask about the first turn…" aria-label="Message from ${name(active)}" required></textarea>
        <div class="org-row"><small>No change to authority</small><button disabled>Send</button></div>
      </form>`;
    }
    function groups() {
      const list = local.groups;
      if (groupDraft || !list.length) return `<form class="org-new">
        <label for="org-title">New temporary group</label><input id="org-title" placeholder="Group name" maxlength="40" required>
        <p>Starts with ${name(active)}. Add others after creating the group.</p>
        <div class="org-row">${list.length ? '<button type="button" data-cancel>Cancel</button>' : ''}<button disabled>Create group</button></div>
      </form>`;
      return `<label for="org-group">Temporary group</label>
        <div class="org-row"><select id="org-group">${list.map((g,i) => `<option value="${i}" ${local.group === i ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select><button data-add>New</button></div>
        <div class="org-members">${ids.map(id => `<label><input type="checkbox" value="${id}" ${members().includes(id) ? 'checked' : ''}>${name(id)}</label>`).join('')}</div>
        <div class="org-row"><small>Until ended or reset</small><button data-end>End group</button></div>`;
    }
    function action() {
      $('.org-action').innerHTML = {reports:reporting, direct, groups}[local.layer]();
      if (local.layer === 'direct') thread();
    }
    function ledger() {
      const p = people[active], owned = s.tasks.filter(t => t.owner === active);
      const key = JSON.stringify([active, p.grants, owned.map(t => [t.title, O.status(t)])]);
      if (key === ledgerKey) return;
      ledgerKey = key;
      const title = {isaac:'Records the creative preference.', alex:'Can interrupt and inspect engineering.'};
      $('.org-ledger').innerHTML = `<h3>${icon('work')}Task ownership <small>${owned.length}</small><button data-open="plan">Plan</button></h3>
        ${owned.length ? `<ul>${owned.map(t => `<li>${esc(t.title)} <small>${esc(O.status(t))}</small></li>`).join('')}</ul>` : '<p>No tasks assigned in this plan.</p>'}
        <h3>${icon('key')}Permissions</h3>
        ${p.grants.length ? `<ul>${p.grants.map(g => `<li>${esc(g)}</li>`).join('')}</ul>` : '<p>No permissions granted.</p>'}
        <p>${title[active] || 'Changing managers transfers neither tasks nor permissions.'}</p>`;
    }
    function inspect() {
      const p = people[active];
      $('.org-identity').innerHTML = `${portrait(active,66)}<div><h2 tabindex="-1">${name(active)}</h2><p>${esc(p.role)}</p><small>${esc(p.department)} · ${p.human ? 'Human' : 'Agent'}</small></div><button data-back>Team ↑</button>`;
      action();
      ledger();
      sync();
    }
    function focusPerson(id) {
      $(`[data-person="${id}"]`)?.focus({preventScroll: !map.hidden});
    }
    function select(id) {
      if (id === active) return;
      active = id;
      if (!people[id].human) previous = s.selected = id;
      dest = null;
      inspect();
      $('.org-details').scrollTop = 0;
      if (!people[id].human) O.emit('people');
    }
    function move(id, to, undo = false) {
      const from = people[id].manager;
      if (!to || !allowMove(id, to) || !O.report(id, to)) {
        notice(!to ? 'Move canceled.' : to === from ? 'Already reports there.' : 'That move would create a reporting loop.');
        return;
      }
      if (undo) local.history.pop();
      else local.history.push({id, from, to});
      select(id);
      sync();
      focusPerson(id);
      notice(`${O.name(id)} reports to ${O.name(to)}. Tasks and permissions unchanged.`);
    }
    function update() {
      const key = JSON.stringify(ids.map(id => {
        const p = people[id];
        return [O.name(id),p.manager,p.role,p.department,p.grants,p.color,p.body,p.style];
      }));
      if (snapshot !== key || previous !== s.selected) {
        const focus = document.activeElement?.closest('[data-person]')?.dataset.person;
        if (previous !== s.selected) {
          previous = active = s.selected;
          dest = null;
        }
        snapshot = key;
        drawPeople();
        inspect();
        if (focus) focusPerson(focus);
      } else {
        ledger();
        if (local.layer === 'direct') {
          thread();
          routes();
        }
      }
    }

    desk.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if ('inspect' in d) {
        $('.org-identity h2').focus({preventScroll:true});
        $('.org-details').scrollIntoView({block:'start'});
      } else if ('back' in d) {
        focusPerson(active);
        desk.scrollIntoView({block:'start'});
      } else if (d.view) {
        local.view = d.view;
        drawPeople();
        sync();
      } else if (d.layer && local.layer !== d.layer) {
        local.layer = d.layer;
        groupDraft = false;
        action();
        sync();
      } else if (d.person) {
        if (!skipClick || !e.detail) select(d.person);
      } else if (d.jump) {
        select(d.jump);
        focusPerson(d.jump);
      } else if ('undo' in d && last()) {
        move(last().id, last().from, true);
      } else if ('add' in d || 'cancel' in d || 'end' in d) {
        groupDraft = 'add' in d;
        if ('end' in d) {
          local.groups.splice(local.group,1);
          local.group = 0;
        }
        action();
        sync();
        $('#org-title, #org-group').focus();
      } else if (d.open) O.open(d.open);
    });
    desk.addEventListener('input', e => {
      const input = e.target;
      if (input.matches('#org-manager')) $('.org-move button').disabled = !allowMove(active,input.value);
      if (input.matches('textarea, #org-title')) input.form.querySelector('button:not([type=button])').disabled = !input.value.trim();
    });
    desk.addEventListener('change', e => {
      const input = e.target;
      if (input.id === 'org-dest') {
        dest = input.value;
        thread();
        sync();
      } else if (input.id === 'org-group') {
        local.group = Number(input.value);
        action();
        sync();
        $('#org-group').focus();
      } else if (input.matches('.org-members input')) {
        local.groups[local.group].members = all('.org-members :checked').map(el => el.value);
        sync();
      }
    });
    desk.addEventListener('submit', e => {
      e.preventDefault();
      if (e.target.matches('.org-move')) move(active, $('#org-manager').value);
      if (e.target.matches('.org-send')) {
        const input = $('textarea');
        if (!input.value.trim()) return;
        if (!people[active].human && !O.roomSpend(active)) {
          notice('Message not sent. Check the Room hold, reply budget and evidence access.');
          return;
        }
        O.say(active,dest,input.value.trim());
        input.value = '';
        $('.org-send button').disabled = true;
        input.focus();
        notice(`Sent directly from ${O.name(active)} to ${O.name(dest)}.`);
      }
      if (e.target.matches('.org-new')) {
        const label = $('#org-title').value.trim();
        if (!label) return;
        local.group = local.groups.push({name:label, members:[active]}) - 1;
        groupDraft = false;
        action();
        sync();
        $('#org-group').focus();
      }
    });
    desk.addEventListener('keydown', e => {
      if (e.key === 'Escape' && drag) {
        e.preventDefault();
        endDrag(false);
        return;
      }
      const id = e.target.closest('[data-person]')?.dataset.person;
      if (!id || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key.toLowerCase() === 'm' && !people[id].human) {
        e.preventDefault();
        $('[data-layer="reports"]').click();
        select(id);
        $('#org-manager').focus();
      }
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const order = all('[data-person]').map(b => b.dataset.person);
        const dir = ['ArrowUp','ArrowLeft'].includes(e.key) ? -1 : 1;
        focusPerson(order[(order.indexOf(id) + dir + order.length) % order.length]);
      }
    });

    field.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-person]');
      skipClick = false;
      if (!b?.hasAttribute('data-drag') || drag || !e.isPrimary || e.button !== 0) return;
      const r = b.querySelector('.org-portrait').getBoundingClientRect();
      drag = {id:b.dataset.person, pointer:e.pointerId, x:e.clientX, y:e.clientY, ox:r.x+r.width/2, oy:r.y+r.height/2};
      b.setPointerCapture(e.pointerId);
    });
    field.addEventListener('pointermove', e => {
      if (!drag || drag.pointer !== e.pointerId) return;
      const x = e.clientX, y = e.clientY;
      if (!drag.moving && Math.hypot(x-drag.x, y-drag.y) < 5) return;
      drag.moving = true;
      const target = document.elementFromPoint(x,y)?.closest('[data-person]');
      drag.to = field.contains(target) ? target.dataset.person : null;
      const valid = drag.to && allowMove(drag.id, drag.to);
      const rect = field.getBoundingClientRect();
      $('.org-drag-line').innerHTML = `<path d="M${drag.ox-rect.x} ${drag.oy-rect.y}L${x-rect.x} ${y-rect.y}"/><circle cx="${x-rect.x}" cy="${y-rect.y}" r="6"/>`;
      all('[data-person]').forEach(b => {
        b.toggleAttribute('data-drop', b === target && valid);
        b.toggleAttribute('data-invalid', b === target && !valid);
      });
      notice(valid ? `Release to have ${O.name(drag.id)} report to ${O.name(drag.to)}.` : 'Choose a different manager. Escape cancels.');
    });
    function endDrag(commit) {
      if (!drag) return;
      const {id,to,moving,pointer} = drag;
      drag = null;
      const source = $(`[data-person="${id}"]`);
      if (source?.hasPointerCapture(pointer)) source.releasePointerCapture(pointer);
      if (!moving) return;
      skipClick = true;
      $('.org-drag-line').innerHTML = '';
      all('[data-person]').forEach(b => {
        b.removeAttribute('data-drop');
        b.removeAttribute('data-invalid');
      });
      move(id, commit ? to : null);
    }
    field.addEventListener('pointerup', e => { if (e.pointerId === drag?.pointer) endDrag(true); });
    field.addEventListener('lostpointercapture', e => { if (e.pointerId === drag?.pointer) endDrag(false); });
    field.addEventListener('pointercancel', e => { if (e.pointerId === drag?.pointer) endDrag(false); });
    const resize = new ResizeObserver(routes);
    resize.observe(map);
    update();
    return {update, destroy() { resize.disconnect(); desk.remove(); }};
  });
})();
