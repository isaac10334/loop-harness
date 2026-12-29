import { switcher } from './agents';
import { Desk, estimate, type Task } from './model';
import { announce, avatar, esc, field, icon } from './ui';

const state = (desk: Desk, t: Task) => (t.done ? 'Verified' : desk.ready(t) ? 'Ready' : 'Waiting');
const label = (t: Task) => esc(t.title || 'Untitled task');
export function tasks(root: HTMLElement, desk: Desk) {
  root.innerHTML = `<div class="lh-list">
    <div class="lh-row"><strong>Workspace goal</strong><button id="edit-goal" title="Edit goal" aria-label="Edit goal">${icon('pencil', 14)}</button></div>
    <textarea id="goal" aria-label="Workspace goal" rows="3"></textarea>
    <div class="lh-row"><strong>Tasks</strong><ui-button><button id="add">${icon('plus')} New task</button></ui-button></div>
    <div class="lh-items"></div>
    <div class="lh-row"><strong>Progress</strong><small id="progress"></small></div>
    <progress aria-label="Verified prompts"></progress>
    <button id="undo-plan">${icon('undo-2')} Undo edit</button></div>`;
  const goal = field<HTMLTextAreaElement>(root, '#goal');
  goal.oninput = () => desk.setGoal(goal.value);
  field(root, '#edit-goal').onclick = () => goal.select();
  field(root, '#add').onclick = () => {
    desk.add();
    field<HTMLInputElement>(document, '#task-title').select();
  };
  field(root, '#undo-plan').onclick = () => desk.undo();
  const items = field(root, '.lh-items');
  items.onclick = (e) => {
    const id = (e.target as Element).closest<HTMLElement>('[data-task]')?.dataset.task;
    if (id) desk.select(id);
  };
  const bar = field<HTMLProgressElement>(root, 'progress');
  let last = '';
  function render() {
    field<HTMLButtonElement>(root, '#undo-plan').disabled = !desk.canUndo;
    const signature = JSON.stringify([
      desk.goal,
      desk.selected,
      desk.agents,
      desk.tasks.map((t) => [t.id, t.title, t.owner, t.minutes, t.done]),
    ]);
    if (signature === last) return;
    last = signature;
    if (goal.value !== desk.goal) goal.value = desk.goal;
    const focus =
      document.activeElement instanceof HTMLElement ? document.activeElement.dataset.task : null;
    items.innerHTML = desk.tasks
      .map((t, i) => {
        const parent = desk.parent(t);
        const group = parent && desk.tasks[i - 1]?.parent !== parent.id;
        return (
          (group ? `<div class="lh-group">${icon('git-fork', 14)} ${label(parent)}</div>` : '') +
          `<button data-task="${t.id}" class="${parent ? 'child' : ''}" aria-current="${t === desk.task}">
          <span class="lh-state" data-state="${state(desk, t)}">${icon(t.done ? 'circle-check' : desk.ready(t) ? 'circle-dashed' : 'clock-3')}</span>
          <span><b>${label(t)}</b><small>${esc(desk.owner(t).name)} · ${t.minutes} min · ${state(desk, t)}</small></span>
          ${avatar(desk.owner(t), 28)}</button>`
        );
      })
      .join('');
    if (focus)
      items.querySelector<HTMLElement>(`[data-task="${focus}"]`)?.focus({ preventScroll: true });
    bar.max = desk.tasks.length;
    bar.value = desk.tasks.filter((t) => t.done).length;
    field(root, '#progress').textContent = bar.value + ' / ' + bar.max + ' verified';
  }
  render();
  return desk.subscribe(render);
}

// Local, deterministic suggestions. The user always sees and edits the boundaries.
export function suggest(text: string, caret: number) {
  if (caret > 0 && caret < text.length && text.slice(0, caret).trim() && text.slice(caret).trim())
    return [text.slice(0, caret), text.slice(caret)];
  for (const separator of [/\n\s*\n/, /\n/, /(?<=[.!?])\s+/]) {
    const parts = text.split(separator).filter((s) => s.trim());
    if (parts.length > 32) return [...parts.slice(0, 31), parts.slice(31).join('\n\n')];
    if (parts.length > 1) return parts;
  }
  const words = text.trim().split(/\s+/);
  const middle = Math.ceil(words.length / 2);
  return [words.slice(0, middle).join(' '), words.slice(middle).join(' ')];
}

function split(desk: Desk, caret: number) {
  const dialog = field<HTMLDialogElement>(document, '#split-dialog');
  // Leave room for the goal, profile and direct inputs. Never discard text
  // if the common context alone exceeds the selected agent's window.
  const available =
    desk.owner(desk.task).context * 4 - desk.packet({ ...desk.task, prompt: '' }).length;
  const initial = suggest(desk.task.prompt, caret);
  const values: string[] = [];
  for (let part of initial) {
    while (available >= 80 && part.length > available && values.length < 31) {
      const at = part.lastIndexOf(' ', available);
      const end = at > available / 2 ? at : available;
      values.push(part.slice(0, end));
      part = part.slice(end).trimStart();
    }
    values.push(part);
  }
  const proposed = [...values];
  const parts = field(dialog, '.lh-parts');
  const apply = field<HTMLButtonElement>(dialog, '#apply-split');
  const agent = desk.owner(desk.task);
  function update() {
    apply.disabled = values.some((v) => !v.trim());
    apply.textContent = 'Split into ' + values.length + ' prompts';
    parts.querySelectorAll('output').forEach((out, i) => {
      const n = estimate(desk.packet({ ...desk.task, prompt: values[i] }));
      out.textContent = '~' + n + ' tokens';
      out.classList.toggle('over', n > agent.context);
    });
  }
  function render() {
    parts.innerHTML = values
      .map(
        (value, i) => `<div><div class="lh-row"><label for="part-${i}">Prompt ${i + 1}</label>
      <output></output><button type="button" title="Join with previous" data-join="${i}" ${i < 1 || values.length <= 2 ? 'hidden' : ''}>${icon('merge', 14)} Join</button></div>
      <textarea rows="3" required id="part-${i}">${esc(value)}</textarea></div>`,
      )
      .join('');
    parts.querySelectorAll('textarea').forEach(
      (area, i) =>
        (area.oninput = () => {
          values[i] = area.value;
          update();
        }),
    );
    update();
  }
  parts.onclick = (e) => {
    const join = (e.target as Element).closest<HTMLElement>('[data-join]');
    if (!join) return;
    const i = Number(join.dataset.join);
    values.splice(i - 1, 2, values[i - 1] + '\n\n' + values[i]);
    render();
  };
  field(dialog, '#add-part').onclick = () => {
    values.push('');
    render();
    field(dialog, '#part-' + (values.length - 1)).focus();
  };
  const flow = field<HTMLSelectElement>(dialog, 'select');
  flow.value = 'serial';
  field(dialog, 'form').onsubmit = (e) => {
    e.preventDefault();
    if (apply.disabled) return;
    dialog.close();
    desk.split(values, flow.value === 'serial', proposed);
    announce('Split into ' + values.length + ' prompts');
  };
  render();
  dialog.showModal();
}

export function editor(root: HTMLElement, desk: Desk) {
  desk.refreshChats = () => {
    field(root, '.ag-switch').outerHTML = switcher(desk);
  };
  root.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLElement>('[data-switch]');
    if (button) desk.showChat(button.dataset.switch!);
  });
  let writing = false;
  function render() {
    if (writing) return;
    const task = desk.task,
      owner = desk.owner(task),
      parent = desk.parent(task);
    root.innerHTML = `<div class="lh-edit">${switcher(desk)}
      <div class="lh-row">
        <input id="task-title" aria-label="Task title" placeholder="Untitled task" value="${esc(task.title)}">
        <span data-state="${state(desk, task)}">${state(desk, task)}</span>
      </div>
      <div class="lh-row lh-meta"><label for="owner">Assigned to</label>
        <select aria-label="Assigned agent" id="owner">${desk.agents.map((a) => `<option value="${a.id}" ${a === owner ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
        <small>${esc(owner.model)}</small>
        <output id="budget"></output>
      </div>
      ${
        task.deps.length
          ? `<div class="lh-deps">After ${desk
              .inputs(task)
              .map(
                (t) =>
                  `<button data-dep="${t.id}">${icon(t.done ? 'check' : 'clock', 13)}${label(t)}</button>`,
              )
              .join('')}</div>`
          : ''
      }
      <div class="lh-row lh-tools"><label for="instruction">Prompt</label>
        ${parent ? `<button id="merge" title="Recombine all parts of ${label(parent)}">${icon('merge')} Merge ${desk.siblings().length}</button>` : ''}
        <ui-button><button id="split" class="lh-accent" title="Split at the cursor or suggest smaller prompts">${icon('scissors')} Split prompt</button></ui-button>
      </div>
      <textarea id="instruction" spellcheck="false" placeholder="Describe one outcome and how to check it…">${esc(task.prompt)}</textarea>
      <ui-toolbar class="lh-row lh-actions" aria-label="Prompt actions">
        <ui-toolbar-button><button id="result">${icon(task.done ? 'circle-check' : 'clipboard-check')}${task.done ? 'View result' : 'Record result'}</button></ui-toolbar-button>
        <ui-toolbar-button><button id="show-packet">${icon('file-text')} Preview</button></ui-toolbar-button>
        <ui-toolbar-button><button id="copy" class="lh-accent">${icon('copy')} Copy prompt</button></ui-toolbar-button>
      </ui-toolbar></div>`;
    const input = field<HTMLTextAreaElement>(root, '#instruction');
    const title = field<HTMLInputElement>(root, '#task-title');
    const budget = field(root, '#budget');
    const copy = field<HTMLButtonElement>(root, '#copy');
    const result = field<HTMLButtonElement>(root, '#result');
    const cut = field<HTMLButtonElement>(root, '#split');
    const refresh = () => {
      const tokens = estimate(desk.packet());
      budget.textContent = '~' + tokens + ' / ' + owner.context.toLocaleString('en-US') + ' tokens';
      budget.classList.toggle('over', tokens > owner.context);
      if (tokens > owner.context) budget.textContent += ' · Over budget';
      budget.title =
        'Rough estimate including goal, role and inputs. Actual model token counts vary.';
      cut.disabled = !task.prompt.trim();
      result.disabled = copy.disabled = !desk.ready(task) || cut.disabled;
      copy.title = !desk.ready(task)
        ? 'Verify prerequisite tasks first'
        : 'Copy the goal, role, inputs and prompt';
      field(root, '[data-state]').textContent = state(desk, task);
      field(root, '[data-state]').dataset.state = state(desk, task);
      result.lastChild!.textContent = task.done ? 'View result' : 'Record result';
    };
    function edit(key: 'title' | 'prompt', value: string) {
      writing = true;
      try {
        desk.change(() => {
          task[key] = value;
          if (key === 'prompt') task.done = false;
        }, task.id + key);
      } finally {
        writing = false;
      }
      refresh();
    }
    title.oninput = () => edit('title', title.value);
    input.oninput = () => edit('prompt', input.value);
    const ownerField = field<HTMLSelectElement>(root, '#owner');
    ownerField.onchange = () => desk.assign(ownerField.value);
    root
      .querySelectorAll<HTMLElement>('[data-dep]')
      .forEach((b) => (b.onclick = () => desk.select(b.dataset.dep!)));
    cut.onclick = () => split(desk, input.selectionStart);
    if (parent)
      field(root, '#merge').onclick = () => {
        desk.merge();
        announce('Merged prompts · Undo edit to restore');
      };
    const preview = () => {
      const dialog = field<HTMLDialogElement>(document, '#preview-dialog');
      field<HTMLTextAreaElement>(dialog, 'textarea').value = desk.packet();
      dialog.showModal();
      field<HTMLTextAreaElement>(dialog, 'textarea').select();
    };
    field(root, '#show-packet').onclick = preview;
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(desk.packet());
        announce('Prompt copied');
      } catch {
        preview();
        announce('Select and copy manually');
      }
    };
    result.onclick = () => {
      const dialog = field<HTMLDialogElement>(document, '#result-dialog');
      const note = field<HTMLTextAreaElement>(dialog, 'textarea');
      note.value = task.result;
      const reopen = field<HTMLButtonElement>(dialog, '#reopen');
      reopen.hidden = !task.done;
      reopen.onclick = () => {
        dialog.close();
        desk.change(() => {
          task.done = false;
        });
      };
      field(dialog, 'form').onsubmit = (e) => {
        e.preventDefault();
        if (!note.value.trim()) return;
        dialog.close();
        desk.verify(note.value);
      };
      dialog.showModal();
    };
    refresh();
  }
  render();
  return desk.subscribe(render);
}
