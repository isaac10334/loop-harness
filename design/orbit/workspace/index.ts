import './desk.css';
import {
  group,
  groups,
  split,
  layout as createLayout,
  type LayoutNode,
} from '../../lab/dock/layout';
import { Desk } from './model';
import { installQuickOpen } from './quick';
import { isStudy, studies, studyIds, type StudyId } from '../../lab/studies';
import { field, icon } from './ui';
import { editor, tasks } from './prompts';
import { mount as agents } from './agents';
import { mount as timeline } from './timeline';

const desk = new Desk();
const panels = { tasks, editor, timeline, agents };
type Panel = keyof typeof panels;
type Instrument = Panel | StudyId;
const tools = { tasks: 'Tasks', editor: 'Prompt', timeline: 'Timeline', agents: 'Agents' };
const glyph = {
  tasks: 'list-checks',
  editor: 'square-pen',
  timeline: 'chart-gantt',
  agents: 'network',
};
function layout(view: string) {
  const work = split('y', 0.61, group('editor'), group('timeline'));
  let root: LayoutNode<Instrument>;
  if (view === 'studio') {
    const studies = group('workday', 'forecast', 'pixels', 'foil');
    const plan = group('editor', 'tasks', 'timeline', 'agents');
    root =
      innerWidth < 740
        ? group('workday', 'editor', 'tasks', 'timeline', 'agents', 'forecast', 'pixels', 'foil')
        : split('x', 0.66, studies, plan);
  } else if (innerWidth < 740)
    root =
      view === 'team'
        ? group('agents', 'tasks', 'editor', 'timeline')
        : view === 'planning'
          ? group('timeline', 'tasks', 'editor', 'agents')
          : group('editor', 'tasks', 'timeline', 'agents');
  else if (view === 'team')
    root = split('x', 0.6, group('editor', 'tasks', 'timeline'), group('agents'));
  else if (view === 'planning')
    root = split(
      'y',
      0.53,
      split('x', 0.32, group('tasks'), group('editor', 'agents')),
      group('timeline'),
    );
  else if (innerWidth < 1100)
    root = split(
      'x',
      0.63,
      split('y', 0.61, group('editor', 'tasks'), group('timeline')),
      group('agents'),
    );
  else root = split('x', 0.205, group('tasks'), split('x', 0.64, work, group('agents')));
  return createLayout(root);
}
type Layout = ReturnType<typeof layout>;
type View = { layout: Layout; finish: string };
interface Dock {
  load(view: View): void;
  unload(): View;
  open(key: Instrument): void;
  visible(): Instrument[];
}
declare function magneticDock(host: {
  tools: typeof tools;
  studies: true;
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
  studies: true,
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
    if (selected) {
      document.title = 'Loop Harness · ' + el.textContent;
      trigger.innerHTML =
        icon('panels-top-left') + '<span>' + el.textContent + '</span>' + icon('chevron-down', 13);
    }
  }
  dock.load(views.get(viewKey(name)) ?? { layout: layout(name), finish: 'liquid' });
  if (!views.has(viewKey(name)))
    field(document, name === 'studio' ? '[data-level="48"]' : '[data-level="8"]').click();
}
load(location.hash === '#studio' ? 'studio' : view);
// Keep deliberate cuts at each density. The same editor DOM and material
// travel with the user when a small window can only show one stack.
window.addEventListener('resize', () => {
  if (size === device()) return;
  const current = dock.unload();
  views.set(viewKey(view), current);
  size = device();
  const saved = views.get(viewKey(view));
  const next = saved ? structuredClone(saved.layout) : layout(view);
  // A user-added study can be absent from another density's default layout.
  // Keep its frame alive by giving it a tab in the new layout before parking.
  const target = groups(next);
  const present = new Set([...target, ...next.folded].flatMap((g) => g.tabs));
  const stack = target.find((g) => g.tabs.some(isStudy)) ?? target[0];
  for (const { tabs, active } of [...groups(current.layout), ...current.layout.folded]) {
    for (const key of tabs) {
      if (!isStudy(key) || present.has(key)) continue;
      stack.tabs.push(key);
      if (key === active) stack.active = key;
    }
  }
  dock.load({ ...current, layout: next });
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
desk.showChat = (id) => {
  dock.open('agents');
  get('agents').firstElementChild!.dispatchEvent(new CustomEvent('chat', { detail: id }));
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
installQuickOpen(() => [
  ...names.map((key) => ({ id: key, name: tools[key], kind: 'Panel', open: () => dock.open(key) })),
  ...desk.tasks.map((t) => ({
    id: t.id,
    name: t.title,
    kind: 'Task',
    open: () => {
      desk.select(t.id);
      dock.open('editor');
    },
  })),
  ...desk.agents.map((a) => ({
    id: a.id,
    name: a.name,
    kind: 'Agent',
    open: () => desk.showChat(a.id),
  })),
  ...studyIds.map((id) => ({
    id,
    name: studies[id].name,
    kind: 'Study',
    open: () => dock.open(id),
  })),
]);
function route() {
  const key = location.hash.slice(1);
  if (key === 'materials') get('finish').click();
  if (key === 'studio' && view !== key) field(document, '[data-view-id=studio]').click();
  const study = key.slice('study/'.length);
  if (key.startsWith('study/') && isStudy(study)) dock.open(study);
  else if (Object.hasOwn(tools, key)) dock.open(key as Panel);
}
window.addEventListener('hashchange', route);
route();
