import type { Agent, Desk, Task } from './model';
import { avatar, esc, icon } from './ui';
import './agents.css';

const shapes: Record<Agent['body'], string> = {
  character: 'Skipper',
  machine: 'Gimbal',
  glyph: 'Pleat',
  bloom: 'Drift',
};

// Recompute on submit as the rest of the workspace stays editable.
function managers(team: Agent[], id: string) {
  const branch = new Set([id]);
  for (const parent of branch) {
    for (const agent of team) if (agent.manager === parent) branch.add(agent.id);
  }
  return team.filter((agent) => !branch.has(agent.id));
}

function hierarchy(desk: Desk, manager: string | null = null): string {
  const children = desk.agents.filter((agent) => agent.manager === manager);
  if (!children.length) return '';
  return `<ul>${children
    .map((agent) => {
      const count = desk.tasks.filter((t) => t.owner === agent.id && !t.done).length;
      return `<li>
      <button data-agent-id="${esc(agent.id)}" aria-pressed="${desk.agent === agent.id}">
        ${avatar(agent, 30)}
        <span><strong>${esc(agent.name)}</strong><small>${esc(agent.role)}</small></span>
        <span class="ag-count" aria-label="${count} open tasks">${count || '–'}</span>
      </button>
      ${hierarchy(desk, agent.id)}
    </li>`;
    })
    .join('')}</ul>`;
}

function assignment(task: Task, current: string) {
  return `<button data-agent-task="${esc(task.id)}" aria-current="${task.id === current}">
    ${icon(task.done ? 'circle-check' : 'circle', 14)}
    <span>${esc(task.title)}</span>${icon('chevron-right', 14)}
  </button>`;
}

function profile(desk: Desk, agent: Agent) {
  const tasks = desk.tasks.filter((t) => t.owner === agent.id);
  return `<div class="ag-heading">
      <strong>Reporting lines</strong>
      <ui-button><button data-new-agent>${icon('plus', 15)} New agent</button></ui-button>
    </div>
    <div class="ag-tree" role="group" aria-label="Reporting lines">${hierarchy(desk)}</div>
    <div class="ag-profile">
      <div class="ag-identity">
        ${avatar(agent, 64)}
        <div><strong>${esc(agent.name)}</strong><small>${esc(agent.role)}</small></div>
        <ui-button><button data-edit-agent>${icon('pencil', 14)} Edit</button></ui-button>
      </div>
      <dl>
        <dt>Local model</dt><dd>${esc(agent.model)}</dd>
        <dt>Context</dt><dd>${agent.context.toLocaleString('en-US')} tokens</dd>
      </dl>
      <strong>Instructions</strong>
      <p>${esc(agent.instruction) || 'No agent instructions.'}</p>
      <strong>Assigned tasks <span class="ag-count">${tasks.length}</span></strong>
      <div class="ag-tasks">${tasks.map((t) => assignment(t, desk.selected)).join('') || '<p>No tasks assigned.</p>'}</div>
    </div>`;
}

function editor(desk: Desk, agent: Agent, create: boolean) {
  const option = (key: string, text: string, current: string | null) =>
    `<option value="${esc(key)}" ${key === current ? 'selected' : ''}>${esc(text)}</option>`;
  return `<form id="lh-agent-form">
    <div class="ag-heading"><strong>${create ? 'New agent' : 'Edit agent'}</strong>
      <button type="button" data-cancel>Cancel</button>
    </div>
    <div class="ag-fields">
      <div class="ag-look">
        <div data-portrait>${avatar(agent, 76)}</div>
        <label>Appearance<select name="body">
          ${Object.entries(shapes)
            .map(([key, text]) => option(key, text, agent.body))
            .join('')}
        </select></label>
        <label>Color<input type="color" name="color" value="${esc(agent.color)}"></label>
      </div>
      <label>Name<input name="name" required value="${esc(agent.name)}" autocomplete="off"></label>
      <label>Role<input name="role" required value="${esc(agent.role)}"></label>
      <label>Reports to<select name="manager">
        <option value="">No manager</option>
        ${managers(desk.agents, agent.id)
          .map((a) => option(a.id, a.name, agent.manager))
          .join('')}
      </select></label>
      <label>Local model<input name="model" required value="${esc(agent.model)}"></label>
      <label>Context window (tokens)<input type="number" name="context" min="1" max="${Number.MAX_SAFE_INTEGER}" required value="${agent.context}"></label>
      <label>Instructions<textarea name="instruction" rows="4">${esc(agent.instruction)}</textarea></label>
      <div role="alert"></div>
      <button type="submit">${create ? 'Create agent' : 'Save changes'}</button>
    </div>
  </form>`;
}

export function mount(root: HTMLElement, desk: Desk): () => void {
  const panel = document.createElement('div');
  panel.className = 'lh-agents';
  root.replaceChildren(panel);
  let editing = false;
  let last = '';

  function render() {
    if (editing) return;
    const agent = desk.agents.find((a) => a.id === desk.agent) ?? desk.agents[0];
    // Typing in another panel should leave the selected row and tree scroll alone.
    const stamp = JSON.stringify([
      agent.id,
      desk.agents,
      desk.selected,
      desk.tasks.map((t) => [t.id, t.owner, t.title, t.done]),
    ]);
    if (stamp === last) return;
    last = stamp;
    const treeTop = panel.querySelector('.ag-tree')?.scrollTop ?? 0;
    const focusRow =
      document.activeElement?.hasAttribute('data-agent-id') && panel.contains(document.activeElement);
    panel.innerHTML = profile(desk, agent);
    const tree = panel.querySelector<HTMLElement>('.ag-tree')!;
    tree.scrollTop = treeTop;
    const row = panel.querySelector<HTMLButtonElement>('[data-agent-id][aria-pressed=true]')!;
    if (focusRow) row.focus({ preventScroll: true });
    // Scroll only our list. The dock may itself have scrollable rows on phones.
    const bounds = tree.getBoundingClientRect(),
      target = row.getBoundingClientRect();
    if (target.top < bounds.top) tree.scrollTop += target.top - bounds.top;
    else if (target.bottom > bounds.bottom) tree.scrollTop += target.bottom - bounds.bottom;
    panel.querySelector<HTMLButtonElement>('[data-edit-agent]')!.onclick = () => edit(agent, false);
    panel.querySelector<HTMLButtonElement>('[data-new-agent]')!.onclick = () =>
      edit(
        {
          ...agent,
          id: crypto.randomUUID(),
          name: '',
          role: '',
          manager: agent.id,
          instruction: '',
          body: 'character',
          color: '#f5ac70',
        },
        true,
      );
  }

  function edit(agent: Agent, create: boolean) {
    editing = true;
    const original = JSON.stringify(agent);
    panel.innerHTML = editor(desk, agent, create);
    const form = panel.querySelector('form')!;
    const field = (key: string) =>
      form.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    const finish = () => {
      editing = false;
      last = '';
      render();
      panel.querySelector<HTMLButtonElement>('[data-agent-id][aria-pressed=true]')?.focus();
    };
    form.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick = finish;
    form.onkeydown = (event) => {
      if (event.key === 'Escape' && !event.isComposing) finish();
    };
    const look = () => ({ color: field('color').value, body: field('body').value as Agent['body'] });
    form.oninput = (event) => {
      const input = event.target as HTMLInputElement;
      input.setCustomValidity('');
      if (input.name === 'color' || input.name === 'body') {
        form.querySelector('[data-portrait]')!.innerHTML = avatar({ ...agent, ...look() }, 76);
      }
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      const text = (key: string) => field(key).value.trim();
      for (const key of ['name', 'role', 'model']) {
        if (!text(key)) {
          field(key).setCustomValidity('Enter a value.');
          field(key).reportValidity();
          return;
        }
      }
      const manager = text('manager') || null;
      const current = desk.agents.find((a) => a.id === agent.id);
      if (
        (!create && JSON.stringify(current) !== original) ||
        (manager && !managers(desk.agents, agent.id).some((a) => a.id === manager))
      ) {
        form.querySelector('[role=alert]')!.textContent =
          'The team changed. Cancel and reopen this profile to review it.';
        return;
      }
      const next = {
        ...agent,
        ...look(),
        name: text('name'),
        role: text('role'),
        model: text('model'),
        context: Number(text('context')),
        instruction: text('instruction'),
        manager,
      };
      desk.change(() => {
        if (current) Object.assign(current, next);
        else desk.agents.push(next);
      });
      desk.inspect(next.id);
      finish();
    };
    field('name').focus();
  }

  panel.onclick = (event) => {
    const button = (event.target as Element).closest('button');
    if (button?.dataset.agentId) desk.inspect(button.dataset.agentId);
    if (button?.dataset.agentTask) desk.select(button.dataset.agentTask);
  };
  render();
  const unsubscribe = desk.subscribe(render);
  return () => {
    unsubscribe();
    panel.remove();
  };
}
