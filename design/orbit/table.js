(() => {
  const O = window.Orbit;
  const states = { planned: 'Planned', active: 'In progress', blocked: 'Blocked', verified: 'Verified' };
  const columns = [
    ['title', 'Task', 'type'],
    ['status', 'Status', 'circle-dashed'],
    ['owner', 'Assignee', 'user-round'],
    ['duration', 'Estimate', 'clock'],
    ['deps', 'Depends on', 'link-2'],
  ];

  O.register('tasks', (root) => {
    const ui = O.state.local.tasks ??= { query: '', status: '', sort: '', direction: 1 };
    const find = selector => root.querySelector(selector);
    const icon = name => O.icon(name, 15);
    root.innerHTML = `<div class="ot-view">
      <div class="ot-heading"><h2>Causeway tasks</h2>
        <button class="ot-plan">${icon('chart-gantt')} Plan</button>
      </div>
      <div class="ot-tools">
        <label>${icon('search')}<input type="search" aria-label="Search tasks or assignees" placeholder="Find a task or person"></label>
        <select aria-label="Filter by status"><option value="">All statuses</option>
          ${Object.entries(states).map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}
        </select>
      </div>
      <div class="ot-scroll">
        <table aria-label="Causeway tasks"><thead><tr>
          ${columns.map(([id, label, glyph]) => `<th scope="col"><button data-sort="${id}">${icon(glyph)}${label}</button></th>`).join('')}
        </tr></thead><tbody></tbody></table>
      </div>
      <div class="ot-summary"><output></output><button type="button">Clear filters</button></div>
    </div>`;
    const search = find('input');
    const filter = find('select');
    const body = find('tbody');
    const clear = find('.ot-summary button');
    search.value = ui.query;
    filter.value = ui.status;

    function update() {
      const { tasks } = O.state;
      const estimates = new Map(O.forecast().rows.map(row => [row.id, row.duration]));
      const query = ui.query.trim().toLowerCase();
      const rows = tasks.map(task => ({
        id: task.id,
        title: task.title,
        status: O.status(task),
        owner: O.name(task.owner),
        person: task.owner,
        duration: estimates.get(task.id),
        deps: task.deps.map(id => tasks.find(t => t.id === id)?.title ?? id).join(', '),
      })).filter(row => (!ui.status || row.status === ui.status) &&
        (row.title + ' ' + row.owner).toLowerCase().includes(query));
      if (ui.sort) {
        const key = ui.sort;
        rows.sort((a, b) => ui.direction * (key === 'duration'
          ? a.duration - b.duration : a[key].localeCompare(b[key])));
      }
      for (const button of root.querySelectorAll('[data-sort]')) {
        if (button.dataset.sort === ui.sort)
          button.parentElement.setAttribute('aria-sort', ui.direction > 0 ? 'ascending' : 'descending');
        else button.parentElement.removeAttribute('aria-sort');
      }
      const focused = body.contains(document.activeElement) ? document.activeElement.dataset : null;
      body.innerHTML = rows.map(row => `<tr>
        <th scope="row"><button data-task="${O.esc(row.id)}" title="Open in Plan">${icon('file-text')}${O.esc(row.title)}</button></th>
        <td><span data-state="${row.status}">${states[row.status]}</span></td>
        <td><button data-person="${O.esc(row.person)}" data-row="${O.esc(row.id)}" title="Open in Foundry">
          ${O.avatar(row.person, 22)}${O.esc(row.owner)}</button></td>
        <td>${row.duration} min</td>
        <td>${O.esc(row.deps || '—')}</td>
      </tr>`).join('');
      find('output').textContent = rows.length
        ? `${rows.length} of ${tasks.length} tasks · ${rows.filter(r => r.status === 'verified').length} verified`
        : 'No matching tasks';
      clear.hidden = !ui.query && !ui.status;
      if (focused) {
        const key = focused.task ? 'task' : 'row';
        const next = [...body.querySelectorAll('button')].find(b => b.dataset[key] === focused[key]);
        (next ?? search).focus({ preventScroll: true });
      }
    }
    find('.ot-plan').onclick = () => O.open('plan');
    search.oninput = () => { ui.query = search.value; update(); };
    filter.onchange = () => { ui.status = filter.value; update(); };
    clear.onclick = () => {
      ui.query = search.value = '';
      ui.status = filter.value = '';
      search.focus();
      update();
    };
    find('thead').onclick = event => {
      const key = event.target.closest('button')?.dataset.sort;
      if (!key) return;
      ui.direction = ui.sort === key ? -ui.direction : 1;
      ui.sort = key;
      update();
    };
    body.onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      const { task, person } = button.dataset;
      if (person) {
        O.state.selected = person;
        O.open('foundry');
      } else if (task) {
        O.open('plan');
        O.state.local.plan.selected = task;
        O.emit('selection');
      }
    };
    update();
    return { update };
  });
})();
