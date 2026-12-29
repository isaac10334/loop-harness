import { voices } from './model';
import type { Agent, Desk, Task, Thread } from './model';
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

function assignment(task: Task, current: string) {
  return `<button data-agent-task="${esc(task.id)}" aria-current="${task.id === current}">
    ${icon(task.done ? 'circle-check' : 'circle', 14)}
    <span>${esc(task.title)}</span>${icon('chevron-right', 14)}
  </button>`;
}

function profile(desk: Desk, agent: Agent) {
  const tasks = desk.tasks.filter((t) => t.owner === agent.id);
  return `
    <div class="ag-profile">
      <div class="ag-identity">
        ${portrait(agent, 64)}
        <div><strong>${esc(agent.name)}</strong><small>${esc(agent.role)}</small></div>
        <ui-button><button data-edit-agent>${icon('pencil', 14)} Edit</button></ui-button>
      </div>
      <dl>
        <dt>Personality</dt><dd>${agent.personality}</dd>
        <dt>Reports to</dt><dd>${esc(desk.agents.find((a) => a.id === agent.manager)?.name ?? 'Nobody')}</dd>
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
      <label>Personality<select name="personality">
        ${Object.keys(voices)
          .map((v) => option(v, v, agent.personality))
          .join('')}
      </select></label>
      <output data-sample>${voices[agent.personality]}</output>
      <label>Instructions<textarea name="instruction" rows="3">${esc(agent.instruction)}</textarea></label>
      <details><summary>Reporting &amp; model</summary>
      <label>Reports to<select name="manager">
        <option value="">No manager</option>
        ${managers(desk.agents, agent.id)
          .map((a) => option(a.id, a.name, agent.manager))
          .join('')}
      </select></label>
      <label>Local model<input name="model" required value="${esc(agent.model)}"></label>
      <label>Context window (tokens)<input type="number" name="context" min="1" max="${Number.MAX_SAFE_INTEGER}" required value="${agent.context}"></label>
      </details>
      <div role="alert"></div>
      <button type="submit">${create ? 'Create agent' : 'Save changes'}</button>
    </div>
  </form>`;
}

const portrait = (a: Agent, size: number) =>
  `<span class="ag-face" data-face="${a.id}">${avatar(a, size)}</span>`;
const heading = (title: string) =>
  `<div class="ag-heading"><button data-back type="button" aria-label="Back">${icon('arrow-left')}</button><strong>${esc(title)}</strong></div>`;

function reply(a: Agent, message: string, task?: Task) {
  if (/what are you working on/i.test(message))
    return task ? 'My next task is “' + task.title + '”. ' + task.prompt : 'I have no open tasks.';
  if (/how do you work/i.test(message)) return voices[a.personality] + ' ' + a.instruction;
  if (/^(hi|hello|hey)\b/i.test(message))
    return (
      'Hi, I’m ' +
      a.name +
      '. ' +
      (task ? 'I’m on “' + task.title + '”.' : 'What should we tackle?')
    );
  const topic = task ? '“' + task.title + '”' : 'this request';
  return {
    Curious: `What would a good result for ${topic} look like?`,
    Direct: `First step for ${topic} — ${a.instruction || 'agree on a concrete deliverable.'}`,
    Warm: `Let’s work through ${topic} together. What part should we start with?`,
    Analytical: `For ${topic}, which edge case should we check first?`,
  }[a.personality];
}

export function switcher(desk: Desk, active = '') {
  const items = [
    ...[...desk.chats.values()]
      .filter((t) => t.title && t.members.every((id) => desk.agents.some((a) => a.id === id)))
      .map((t) => ({ id: t.id, name: t.title!, art: icon('users') })),
    ...desk.agents.map((a) => ({ id: a.id, name: a.name, art: avatar(a, 26) })),
  ];
  return `<div class="ag-switch" role="group" aria-label="Switch conversation">
 <button data-switch="" title="All chats and new agents">${icon('messages-square')} Chats</button>
 <div>${items.map((item) => `<button data-switch="${item.id}" aria-label="Chat with ${esc(item.name)}" title="${esc(item.name)}" aria-pressed="${active === item.id}">${item.art}<span>${esc(item.name)}</span></button>`).join('')}</div>
 </div>`;
}

export function mount(root: HTMLElement, desk: Desk) {
  const panel = document.createElement('div');
  panel.className = 'lh-agents';
  root.replaceChildren(panel);
  // Conversation history is independent of planning undo.
  const threads = desk.chats;
  let screen: 'list' | 'chat' | 'profile' | 'edit' | 'group' = 'list';
  let current: Thread | undefined;
  let listTop = 0;
  let stamp = '';
  const agent = (id: string) => desk.agents.find((a) => a.id === id)!;
  const faces = (members: string[]) =>
    `<span class="ag-stack">${members
      .slice(0, 3)
      .map((id) => portrait(agent(id), 28))
      .join('')}</span>`;
  const names = (members: string[]) => members.map((id) => agent(id).name).join(', ');
  const label = (a: Agent, preview = a.role) =>
    `<span class="ag-label"><strong>${esc(a.name)}</strong><small>${esc(preview)}</small></span>`;

  function paint(html: string, focus?: string, moving?: string) {
    const face = () => panel.querySelector<HTMLElement>(`[data-face="${moving}"]`);
    const before = moving && face()?.getBoundingClientRect();
    panel.innerHTML = html;
    root.scrollTop = 0;
    if (focus) panel.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
    if (screen === 'list') root.scrollTop = listTop;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const next = face();
    if (before && next && before.width) {
      const after = next.getBoundingClientRect();
      if (after.width)
        next.animate(
          [
            {
              transformOrigin: 'top left',
              transform: `translate(${before.x - after.x}px,${before.y - after.y}px) scale(${before.width / after.width})`,
            },
            { transformOrigin: 'top left', transform: 'none' },
          ],
          { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
    }
    panel.animate([{ opacity: 0.85 }, { opacity: 1 }], 150);
  }

  function directory(focus?: string) {
    const previous = current;
    current = undefined;
    screen = 'list';
    const groups = [...threads.values()].filter((t) => t.title);
    paint(
      `<div class="ag-directory">
    <div class="ag-actions">
      <button data-new-agent>${icon('user-plus')} New agent</button>
      <button data-new-group>${icon('users')} New group</button>
    </div>
    <strong>Direct chats</strong>
    ${desk.agents
      .map((a) => {
        const thread = threads.get(a.id);
        const preview = thread?.draft ? 'Draft · ' + thread.draft : thread?.messages.at(-1)?.text;
        return `<button class="ag-row" data-agent-id="${a.id}" aria-pressed="${desk.agent === a.id}">
        ${portrait(a, 40)}${label(a, preview)}${icon('chevron-right', 14)}</button>`;
      })
      .join('')}
    ${
      groups.length
        ? `<strong>Group chats</strong>${groups
            .map(
              (t) => `<button class="ag-row" data-group-id="${t.id}">
      ${faces(t.members)}<span class="ag-label"><strong>${esc(t.title!)}</strong><small>${esc(t.draft ? 'Draft · ' + t.draft : names(t.members))}</small></span>${icon('chevron-right', 14)}</button>`,
            )
            .join('')}`
        : ''
    }
    </div>`,
      focus,
      previous?.id,
    );
    if (focus) panel.querySelector(focus)?.scrollIntoView({ block: 'nearest' });
  }

  function openChat(id: string) {
    if (screen === 'list') listTop = root.scrollTop;
    const t: Thread = threads.get(id) ?? { id, members: [id], draft: '', messages: [] };
    threads.set(id, t);
    current = t;
    screen = 'chat';

    chat(t, true);
  }

  function chat(t: Thread, focus = false) {
    screen = 'chat';
    const a = agent(t.members[0]);
    paint(
      `<div class="ag-chat">${switcher(desk, t.id)}
    <div class="ag-heading">
     <button data-back aria-label="Back to chats">${icon('arrow-left')}</button>
     ${
       t.title
         ? `${faces(t.members)}<div class="ag-label"><strong>${esc(t.title)}</strong><small title="${esc(names(t.members))}">${esc(names(t.members))}</small></div>`
         : `<button data-profile title="View profile">${portrait(a, 38)}${label(a)}${icon('chevron-right', 14)}</button>`
     }
     <button data-prompt title="Return to prompt">${icon('square-pen', 15)}<span>Prompt</span></button>
    </div>
    <div data-log role="log" aria-label="Messages"></div>
    <form class="ag-compose">
      <textarea name="message" rows="2" aria-label="Message" placeholder="Message ${esc(t.title ?? a.name)}…"></textarea>
      <button type="submit" aria-label="Send message">${icon('arrow-up', 18)}</button>
    </form>
    <small>Simulated replies · Resets on reload</small>
   </div>`,
      focus ? 'textarea' : undefined,
      t.id,
    );
    const form = panel.querySelector('form')!;
    const input = form.querySelector('textarea')!;
    const send = form.querySelector('button')!;
    const log = panel.querySelector<HTMLElement>('[data-log]')!;
    function draw() {
      log.innerHTML =
        t.messages
          .map((m) =>
            m.author
              ? `<div class="ag-reply">${portrait(agent(m.author), 26)}<div><strong>${esc(agent(m.author).name)}</strong><p>${esc(m.text)}</p></div></div>`
              : `<p class="ag-mine">${esc(m.text)}</p>`,
          )
          .join('') ||
        `<div class="ag-welcome">${t.title ? faces(t.members) : avatar(a, 84)}<strong>${esc(t.title ?? a.name)}</strong>
     <small>${esc(t.title ? names(t.members) : a.personality + ' · ' + a.role)}</small>
     ${t.title ? '' : `<p>${esc(a.instruction)}</p>`}
      <div class="ag-starters"><button>What are you working on?</button><button>How do you work?</button></div></div>`;
      log.scrollTop = log.scrollHeight;
    }
    panel
      .querySelector('.ag-switch [aria-pressed=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    draw();
    input.value = t.draft;
    const sync = () => {
      t.draft = input.value;
      send.disabled = !input.value.trim();
      log.classList.toggle('has-draft', !!input.value);
    };
    sync();
    input.oninput = sync;
    log.onclick = (e) => {
      const starter = (e.target as Element).closest('button');
      if (!starter) return;
      input.value = starter.textContent;
      sync();
      input.focus();
    };
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        form.requestSubmit();
      }
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      t.messages.push({ author: '', text: input.value.trim() });
      for (const author of t.members)
        t.messages.push({
          author,
          text: reply(
            agent(author),
            input.value,
            desk.tasks.find((task) => task.owner === author && !task.done),
          ),
        });
      input.value = '';
      sync();
      draw();
      input.focus();
    };
  }

  function group() {
    screen = 'group';
    paint(
      `<form>${heading('New group')}<div class="ag-fields">
     <label>Group name<input name="group" required autocomplete="off" placeholder="Design review"></label>
     <strong>Choose at least two agents</strong>
     <div>${desk.agents.map((a) => `<label class="ag-row">${portrait(a, 36)}${label(a)}<input type="checkbox" name="member" value="${a.id}"></label>`).join('')}</div>
     <button type="submit" disabled>Create group</button>
   </div></form>`,
      '[name=group]',
    );
    const form = panel.querySelector('form')!;
    const submit = form.querySelector('button[type=submit]') as HTMLButtonElement;
    const title = () => form.querySelector('input')!.value.trim();
    const members = () =>
      new FormData(form)
        .getAll('member')
        .map(String)
        .filter((id) => agent(id));
    form.oninput = () => {
      submit.disabled = !title() || members().length < 2;
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const ids = members();
      if (!title() || ids.length < 2) return;
      const id = crypto.randomUUID();
      threads.set(id, { id, title: title(), members: ids, draft: '', messages: [] });
      desk.refreshChats();
      openChat(id);
    };
  }

  function showProfile() {
    screen = 'profile';
    paint(heading('Profile') + profile(desk, agent(current!.id)), '[data-edit-agent]', current!.id);
  }

  function back() {
    if (screen === 'edit' && current && agent(current.id)) showProfile();
    else if (screen === 'profile' && current) chat(current, true);
    else
      directory(
        current
          ? `[data-${current.title ? 'group' : 'agent'}-id="${current.id}"]`
          : screen === 'group'
            ? '[data-new-group]'
            : '[data-new-agent]',
      );
  }

  function edit(agent: Agent, create: boolean) {
    screen = 'edit';
    const original = JSON.stringify(agent);
    paint(editor(desk, agent, create));
    const form = panel.querySelector('form')!;
    const field = (key: string) =>
      form.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    form.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick = back;
    form.addEventListener(
      'invalid',
      (e) => {
        const details = (e.target as HTMLElement).closest('details');
        if (details) details.open = true;
      },
      true,
    );
    const look = () => ({
      color: field('color').value,
      body: field('body').value as Agent['body'],
    });
    form.oninput = (event) => {
      const input = event.target as HTMLInputElement;
      input.setCustomValidity('');
      if (input.name === 'personality')
        form.querySelector('output')!.textContent = voices[input.value as Agent['personality']];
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
        personality: text('personality') as Agent['personality'],
        model: text('model'),
        context: Number(text('context')),
        instruction: text('instruction'),
        manager,
      };
      desk.change(() => {
        if (current) Object.assign(current, next);
        else desk.agents.push(next);
      });
      if (create) openChat(next.id);
      else back();
    };
    field('name').focus();
  }

  panel.onclick = (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('switch' in d) {
      if (d.switch) openChat(d.switch);
      else back();
    } else if ('prompt' in d) desk.showTask();
    else if (d.agentId || d.groupId) openChat((d.agentId || d.groupId)!);
    else if (d.agentTask) desk.select(d.agentTask);
    else if ('back' in d) back();
    else if ('profile' in d) showProfile();
    else if ('editAgent' in d) edit(agent(current!.id), false);
    else if ('newAgent' in d || 'newGroup' in d) {
      listTop = root.scrollTop;
      if ('newGroup' in d) group();
      else
        edit(
          {
            ...agent(desk.agent),
            id: crypto.randomUUID(),
            name: '',
            role: '',
            manager: desk.agent,
            instruction: '',
            body: 'character',
            color: '#f5ac70',
            personality: 'Curious',
          },
          true,
        );
    }
  };
  panel.onkeydown = (e) => {
    if (e.key === 'Escape' && !e.isComposing && screen !== 'list') {
      e.preventDefault();
      back();
    }
  };
  const navigate = (e: Event) => {
    if (screen === 'edit' || screen === 'group') {
      const form = panel.querySelector('form')!;
      let note = form.querySelector('output[role=status]');
      if (!note) {
        note = document.createElement('output');
        note.setAttribute('role', 'status');
        note.textContent = 'Save or cancel this form to switch chats.';
        form.prepend(note);
      }
      root.scrollTop = 0;
      panel.querySelector('input')?.focus({ preventScroll: true });
      return;
    }
    const id = (e as CustomEvent<string>).detail;
    if (id) openChat(id);
    else directory('[data-new-agent]');
  };
  root.addEventListener('chat', navigate);
  function refresh() {
    const next = JSON.stringify(desk.agents);
    const changed = stamp !== next;
    stamp = next;
    for (const [id, t] of threads) if (t.members.some((m) => !agent(m))) threads.delete(id);
    if (screen === 'group' && changed) {
      directory('[data-new-group]');
      panel.insertAdjacentHTML(
        'afterbegin',
        '<p role="status">The team changed. Choose group members again.</p>',
      );
      return;
    }
    if (screen === 'edit' || screen === 'group') return;
    if (current && !threads.has(current.id)) {
      directory();
      return;
    }
    if (screen === 'list') {
      if (changed) {
        listTop = root.scrollTop;
        directory();
      }
      for (const b of panel.querySelectorAll<HTMLElement>('[data-agent-id]'))
        b.setAttribute('aria-pressed', String(b.dataset.agentId === desk.agent));
    } else if (screen === 'profile')
      panel.querySelector('.ag-profile')!.outerHTML = profile(desk, agent(current!.id));
    else if (changed && current) chat(current);
  }
  refresh();
  const unsubscribe = desk.subscribe(refresh);
  return () => {
    unsubscribe();
    root.removeEventListener('chat', navigate);
    panel.remove();
  };
}
