import type { Desk, Task } from './model';
import { avatar, esc } from './ui';
import './timeline.css';

type Slot = { task: Task; start: number; end: number };

// Choose the earliest available prompt, breaking ties in list order. Reserving
// an owner before its inputs arrive would delay unrelated work on that model.
export function schedule(tasks: Task[]): Slot[] {
  const pending = new Set(tasks),
    slots = new Map<string, Slot>(),
    free = new Map<string, number>();
  while (pending.size) {
    let next: Slot | undefined;
    for (const task of pending) {
      if (!task.deps.every((id) => slots.has(id))) continue;
      const start = Math.max(free.get(task.owner) ?? 0, ...task.deps.map((id) => slots.get(id)!.end));
      if (!next || start < next.start) next = { task, start, end: start + task.minutes };
    }
    if (!next) throw new Error('Check prompt prerequisites for missing tasks or a cycle.');
    pending.delete(next.task);
    slots.set(next.task.id, next);
    free.set(next.task.owner, next.end);
  }
  return tasks.map((t) => slots.get(t.id)!);
}

function links(rows: Slot[], total: number, selected: string) {
  const index = new Map(rows.map((r, i) => [r.task.id, i]));
  const wires = rows.flatMap(({ task, start }, i) =>
    task.deps.map((id) => {
      const j = index.get(id)!;
      const x = (rows[j].end / total) * 1000,
        y = j * 40 + 20,
        end = (start / total) * 1000,
        bottom = i * 40 + 20;
      const bend = Math.min(10, (end - x) / 2);
      return `<path class="${id === selected || task.id === selected ? 'tl-linked' : ''}" vector-effect="non-scaling-stroke"
      d="M${x} ${y} V${bottom - Math.sign(bottom - y) * bend} Q${x} ${bottom} ${x + bend} ${bottom} H${end}"/>`;
    }),
  );
  return `<svg class="tl-wires" viewBox="0 0 1000 ${rows.length * 40}" preserveAspectRatio="none" aria-hidden="true">${wires.join('')}</svg>`;
}

// A merged task can already exceed the normal editing range. Its first
// one-minute adjustment must not discard the balance of that estimate.
const limit = (initial: number) => Math.max(240, initial);
const bounded = (n: number, initial: number) => Math.max(1, Math.min(limit(initial), Math.round(n)));

export function mount(root: HTMLElement, desk: Desk): () => void {
  const viewport = document.createElement('div');
  viewport.className = 'tl-schedule';
  root.replaceChildren(viewport);
  const events = new AbortController(),
    options = { signal: events.signal };
  let scale = 1,
    signature = '';
  let drag:
    | { id: string; pointer: number; x: number; initial: number; value: number; perPixel: number }
    | undefined;

  function render() {
    // Preserve scroll, focus and the live controls when only prompt prose changes.
    const key = JSON.stringify([
      desk.selected,
      desk.tasks.map((t) => [t.id, t.title, t.deps, t.minutes, t.owner, t.done]),
      desk.agents.map((a) => [a.id, a.name, a.body, a.color]),
    ]);
    if (key === signature) return;
    signature = key;
    drag = undefined;
    const active = document.activeElement;
    const focus = active instanceof HTMLElement && viewport.contains(active) ? active : null;
    const rows = schedule(desk.tasks);
    if (!rows.length) {
      viewport.textContent = 'No scheduled prompts';
      return;
    }
    const end = Math.max(...rows.map((r) => r.end));
    const order = 10 ** Math.floor(Math.log10(end / 6));
    const interval = Math.max(1, [1, 2, 5, 10].map((n) => n * order).find((n) => n >= end / 6)!);
    const count = Math.ceil(end / interval);
    scale = count * interval;
    const percent = (value: number) => (100 * value) / scale + '%';
    const ticks = Array.from(
      { length: count + 1 },
      (_, i) => `<span style="left:${percent(i * interval)}">${i * interval}</span>`,
    );
    viewport.innerHTML = `<div class="tl-grid" style="--tl-step:${percent(interval)}">
      <div class="tl-axis"><div class="tl-header">Estimate<strong>${end} min</strong></div>
        <div class="tl-ruler" aria-hidden="true">${ticks.join('')}</div></div>
      <div class="tl-tracks">${links(rows, scale, desk.selected)}
        ${rows
          .map(({ task, start, end }) => {
            const agent = desk.owner(task);
            const color = /^#[a-f0-9]{6}$/i.test(agent.color) ? agent.color : 'var(--accent)';
            const selected = desk.selected === task.id;
            const title = esc(task.title),
              id = esc(task.id);
            const hint = esc(
              task.deps.map((dep) => desk.tasks.find((t) => t.id === dep)!.title).join(', '),
            );
            return `<div class="tl-row${selected ? ' tl-selected' : ''}" data-id="${id}" title="${title} · ${start}–${end} min${hint ? ' · After ' + hint : ''}">
            <button class="tl-name" aria-pressed="${selected}" data-select="${id}">${avatar(agent, 26)}
              <span><b>${task.done ? '✓ ' : ''}${title}</b><small>${esc(agent.name)} · ${task.minutes} min</small></span>
            </button>
            <div class="tl-lane"><div class="tl-block" data-select="${id}" style="--tl-color:${color};left:${percent(start)};width:${percent(task.minutes)}">
              <b>${task.minutes}m</b>
              <span class="tl-grip" role="slider" tabindex="0" data-resize="${id}" aria-label="${title} duration"
                aria-valuemin="1" aria-valuemax="${limit(task.minutes)}" aria-valuenow="${task.minutes}" aria-valuetext="${task.minutes} minutes"
                title="Drag or use arrow keys to adjust minutes"></span>
            </div></div>
          </div>`;
          })
          .join('')}
      </div></div>`;
    const target = focus?.dataset.resize ?? focus?.dataset.select;
    if (target)
      viewport
        .querySelector<HTMLElement>(
          `[data-${focus?.dataset.resize ? 'resize' : 'select'}="${CSS.escape(target)}"]`,
        )
        ?.focus({ preventScroll: true });
  }
  function resize(id: string, minutes: number) {
    const task = desk.tasks.find((t) => t.id === id);
    if (task && task.minutes !== minutes)
      desk.change(() => {
        task.minutes = minutes;
      });
  }
  viewport.addEventListener(
    'click',
    (event) => {
      const el = event.target as HTMLElement;
      const id = el.closest<HTMLElement>('[data-select]')?.dataset.select;
      if (id && !el.closest('.tl-grip')) desk.select(id);
    },
    options,
  );
  viewport.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && drag) {
        stop(false);
        event.preventDefault();
        return;
      }
      const id = (event.target as HTMLElement).dataset.resize;
      const task = desk.tasks.find((t) => t.id === id);
      if (!task || drag) return;
      const step = event.shiftKey ? 5 : 1;
      const delta: Record<string, number> = {
        ArrowLeft: -step,
        ArrowDown: -step,
        ArrowRight: step,
        ArrowUp: step,
        PageUp: 10,
        PageDown: -10,
      };
      if (event.key in delta || event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        resize(
          task.id,
          event.key === 'Home'
            ? 1
            : event.key === 'End'
              ? limit(task.minutes)
              : bounded(task.minutes + delta[event.key], task.minutes),
        );
      }
    },
    options,
  );
  viewport.addEventListener(
    'pointerdown',
    (event) => {
      const grip = (event.target as HTMLElement).closest<HTMLElement>('.tl-grip');
      if (!grip || drag || event.button !== 0 || !event.isPrimary) return;
      event.preventDefault();
      grip.focus({ preventScroll: true });
      const initial = Number(grip.getAttribute('aria-valuenow'));
      drag = {
        id: grip.dataset.resize!,
        pointer: event.pointerId,
        x: event.clientX,
        initial,
        value: initial,
        perPixel: scale / grip.closest<HTMLElement>('.tl-lane')!.clientWidth,
      };
      viewport.setPointerCapture(event.pointerId);
      grip.dataset.dragging = '';
    },
    options,
  );
  // Keep the ruler fixed while dragging. Reflow all dependent bars once on
  // release so a long drag takes one Undo and cancellation changes nothing.
  viewport.addEventListener(
    'pointermove',
    (event) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      drag.value = bounded(drag.initial + (event.clientX - drag.x) * drag.perPixel, drag.initial);
      const grip = viewport.querySelector<HTMLElement>('[data-dragging]')!;
      const block = grip.parentElement!;
      block.style.width = (100 * drag.value) / scale + '%';
      block.querySelector('b')!.textContent = drag.value + 'm';
      grip.setAttribute('aria-valuenow', String(drag.value));
      grip.setAttribute('aria-valuetext', drag.value + ' minutes');
      grip.closest('.tl-row')!.querySelector('small')!.textContent = drag.value + ' min';
    },
    options,
  );
  function stop(commit: boolean) {
    if (!drag) return;
    const { id, pointer, value } = drag;
    drag = undefined;
    if (viewport.hasPointerCapture(pointer)) viewport.releasePointerCapture(pointer);
    signature = '';
    if (commit) resize(id, value);
    render();
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    viewport.addEventListener(
      name,
      (event) => {
        if (event.pointerId === drag?.pointer) stop(name === 'pointerup');
      },
      options,
    );
  }
  window.addEventListener('blur', () => stop(false), options);
  render();
  const unsubscribe = desk.subscribe(render);
  return () => {
    unsubscribe();
    events.abort();
    viewport.remove();
  };
}
