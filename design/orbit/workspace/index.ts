import './desk.css';
import { Desk } from './model';
import { esc, field, icon } from './ui';
import { editor, tasks } from './prompts';
import { mount as agents } from './agents';
import { mount as timeline } from './timeline';

const desk = new Desk();
const panels = { tasks, editor, timeline, agents };
type Panel = keyof typeof panels;
const tools = { tasks: 'Tasks', editor: 'Prompt', timeline: 'Timeline', agents: 'Agents' };
const glyph = { tasks: 'list-checks', editor: 'square-pen', timeline: 'chart-gantt', agents: 'network' };
const group = (id: Panel, ...more: Panel[]) => ({ id, active: id, tabs: [id, ...more] });
type Node = ReturnType<typeof group> | { axis: 'x' | 'y'; f: number; a: Node; b: Node };
const split = (axis: 'x' | 'y', f: number, a: Node, b: Node): Node => ({ axis, f, a, b });
function layout(view: string) {
  const work = split('y', 0.61, group('editor'), group('timeline'));
  let root: Node;
  if (innerWidth < 740)
    root =
      view === 'team'
        ? group('agents', 'tasks', 'editor', 'timeline')
        : view === 'planning'
          ? group('timeline', 'tasks', 'editor', 'agents')
          : group('editor', 'tasks', 'timeline', 'agents');
  else if (view === 'team')
    root = split('x', 0.43, group('agents'), group('editor', 'tasks', 'timeline'));
  else if (view === 'planning')
    root = split(
      'y',
      0.53,
      split('x', 0.32, group('tasks', 'agents'), group('editor')),
      group('timeline'),
    );
  else if (innerWidth < 1100) root = split('x', 0.32, group('tasks', 'agents'), work);
  else root = split('x', 0.205, group('tasks'), split('x', 0.68, work, group('agents')));
  return { root, floats: [], folded: [], next: 0 };
}
type Layout = ReturnType<typeof layout>;
type View = { layout: Layout; finish: string };
interface Dock {
  load(view: View): void;
  unload(): View;
  open(key: Panel): void;
  visible(): Panel[];
}
declare function magneticDock(host: {
  tools: typeof tools;
  icon: (key: Panel) => string;
  inset: number;
  gap: number;
  minWidth: number;
  minHeight: (height: number) => number;
  layout: () => Layout;
  attach: (slot: HTMLElement, key: Panel) => void;
}): Dock;
const get = (id: string) => field(document, '#' + id);
const views = new Map<string, View>();
let view = 'workspace';
const device = () => (innerWidth < 740 ? 'phone' : innerWidth < 1100 ? 'compact' : 'wide');
let size = device();
const viewKey = (name: string) => name + '-' + size;
const names = Object.keys(tools) as Panel[];
for (const key of names) {
  const slot = document.createElement('section');
  slot.id = key;
  get('rack').append(slot);
}
// Keep one live editor per instrument. Moving or parking its section retains
// selections, unsaved profile fields and scroll positions for this document.
const dock = magneticDock({
  tools,
  icon: (key) => icon(glyph[key]),
  inset: 5,
  gap: 10,
  minWidth: 208,
  minHeight: (h) => Math.min(205, h),
  layout: () => layout(view),
  attach(slot, key) {
    if (slot.childElementCount) return;
    const root = document.createElement('div');
    root.className = 'orbit-panel lh-panel';
    slot.append(root);
    panels[key](root, desk);
  },
});
function load(name: string) {
  view = name;
  const trigger = get('project');
  for (const el of document.querySelectorAll<HTMLElement>('[data-view-id]')) {
    const selected = el.dataset.viewId === name;
    el.setAttribute('aria-pressed', String(selected));
    if (selected)
      trigger.innerHTML =
        icon('panels-top-left') + '<span>' + el.textContent + '</span>' + icon('chevron-down', 13);
  }
  dock.load(views.get(viewKey(name)) ?? { layout: layout(name), finish: 'liquid' });
  if (!views.has(viewKey(name))) field(document, '[data-level="8"]').click();
}
load(view);
// Keep deliberate cuts at each density. The same editor DOM and material
// travel with the user when a small window can only show one stack.
window.addEventListener('resize', () => {
  if (size === device()) return;
  const current = dock.unload();
  views.set(viewKey(view), current);
  size = device();
  const saved = views.get(viewKey(view));
  dock.load({ ...current, layout: saved?.layout ?? layout(view) });
});
get('views').onclick = (e) => {
  const name = (e.target as Element).closest<HTMLElement>('[data-view-id]')?.dataset.viewId;
  if (!name) return;
  get('views').hidePopover();
  if (name !== view) {
    views.set(viewKey(view), dock.unload());
    load(name);
  }
};
desk.showTask = () => {
  if (!dock.visible().includes('editor') || innerWidth < 740) dock.open('editor');
};
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-cancel-dialog]')) {
  button.onclick = () => button.closest('dialog')!.close();
}
const fresh = field<HTMLDialogElement>(document, '#new-dialog');
get('new-plan').onclick = () => {
  get('views').hidePopover();
  field<HTMLFormElement>(fresh, 'form').reset();
  fresh.showModal();
};
field(fresh, 'form').onsubmit = (e) => {
  e.preventDefault();
  const goal = field<HTMLTextAreaElement>(fresh, 'textarea').value.trim();
  if (!goal) return;
  fresh.close();
  desk.start(goal, field<HTMLTextAreaElement>(fresh, '#first-prompt').value.trim() || goal);
  field<HTMLInputElement>(document, '#task-title').select();
};
const quick = field<HTMLDialogElement>(document, '#quick-dialog');
const query = field<HTMLInputElement>(quick, 'input');
const matches = field(quick, 'div');
function search() {
  const entries = [
    ...names.map((key) => ({ name: tools[key], kind: 'Panel', open: () => dock.open(key) })),
    ...desk.tasks.map((t) => ({
      name: t.title,
      kind: 'Task',
      open: () => {
        desk.select(t.id);
        dock.open('editor');
      },
    })),
    ...desk.agents.map((a) => ({
      name: a.name,
      kind: 'Agent',
      open: () => {
        desk.inspect(a.id);
        dock.open('agents');
      },
    })),
  ].filter((x) => x.name.toLowerCase().includes(query.value.trim().toLowerCase()));
  matches.innerHTML =
    entries.map((x) => `<button>${esc(x.name)} <small>${x.kind}</small></button>`).join('') ||
    '<p>No matches</p>';
  matches.querySelectorAll('button').forEach(
    (b, i) =>
      (b.onclick = () => {
        quick.close();
        entries[i].open();
      }),
  );
}
query.oninput = search;
quick.onkeydown = (e) => {
  const buttons = [...matches.querySelectorAll('button')];
  const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (e.key === 'Enter' && e.target === query) buttons[0]?.click();
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const n = i + (e.key === 'ArrowDown' ? 1 : -1);
    (buttons[n] ?? query).focus();
  }
};
get('quick').innerHTML = icon('search', 15) + '<span>Quick open</span><kbd>Ctrl K</kbd>';
get('quick').onclick = () => {
  query.value = '';
  search();
  quick.showModal();
  query.focus();
};
document.addEventListener('keydown', (e) => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === 'k' &&
    !document.querySelector('dialog[open]')
  ) {
    e.preventDefault();
    get('quick').click();
  }
});
function route() {
  const key = location.hash.slice(1);
  if (key === 'materials') get('finish').click();
  if (names.includes(key as Panel)) dock.open(key as Panel);
}
window.addEventListener('hashchange', route);
route();
