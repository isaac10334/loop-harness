import { dockMove } from './workspace';
import { $, clamp } from './context';
// Reuse live tab panels: cloning a canvas loses its picture, and cloning an iframe restarts the study.
export function dockStacks(change: (id: string, mode: string) => void) {
  const picker = $('stack-modes');
  const choices = picker.querySelectorAll('button');
  const running = new Map<HTMLElement, () => void>();
  const wheels = new WeakMap<HTMLElement, { sum: number; time: number; locked: boolean }>();
  const rolls = (panel: HTMLElement) =>
    panel.dataset.view === 'fan' || panel.dataset.view === 'drum';
  for (const button of choices) {
    button.insertAdjacentHTML('afterbegin', '<i aria-hidden="true"><i></i><i></i><i></i></i>');
    button.onclick = () => {
      picker.hidePopover();
      if (picker.dataset.group && button.dataset.view)
        change(picker.dataset.group, button.dataset.view);
    };
  }
  function choose(panel: HTMLElement, trigger: HTMLButtonElement) {
    picker.dataset.group = panel.dataset.group;
    picker.dataset.dockFinish = panel.dataset.finish || document.documentElement.dataset.finish;
    for (const b of choices) b.ariaPressed = String(b.dataset.view === panel.dataset.view);
    trigger.setAttribute('aria-controls', picker.id);
    picker.showPopover();
    trigger.ariaExpanded = 'true';
    picker.addEventListener(
      'beforetoggle',
      () => {
        trigger.ariaExpanded = 'false';
      },
      { once: true },
    );
    const r = trigger.getBoundingClientRect(),
      w = picker.offsetWidth,
      h = picker.offsetHeight;
    picker.style.left = clamp(r.right - w, 6, innerWidth - w - 6) + 'px';
    picker.style.top =
      clamp(r.bottom + h + 8 < innerHeight ? r.bottom + 6 : r.top - h - 6, 6, innerHeight - h - 6) +
      'px';
    for (const b of choices) if (b.ariaPressed === 'true') b.focus({ preventScroll: true });
  }
  function stop(panel?: HTMLElement) {
    if (panel) running.get(panel)?.();
    else for (const finish of running.values()) finish();
  }
  function reset() {
    stop();
    if (picker.matches(':popover-open')) picker.hidePopover();
  }
  function turn(panel: HTMLElement, old: HTMLElement, current: HTMLElement, direction: number) {
    if (!rolls(panel)) return;
    const drum = panel.dataset.view === 'drum';
    const tilt = (t = 0) =>
      drum
        ? `perspective(950px) translateY(${t * 94}%) rotateX(${-t * 76}deg) scale(${1 - Math.abs(t) * 0.12})`
        : `perspective(1100px) translateX(${t * 96}%) rotateY(${-t * 48}deg) rotateZ(${t * 5}deg) scale(${1 - Math.abs(t) * 0.22})`;
    const timing = {
      duration: drum ? 290 : 320,
      easing: 'cubic-bezier(.25,.65,.23,1)',
      fill: 'both' as const,
    };
    const outgoing = document.createElement('div');
    outgoing.className = 'turn-away';
    outgoing.inert = true;
    outgoing.style.top = current.offsetTop + 'px';
    panel.append(outgoing);
    dockMove(outgoing, old);
    const exit = old.animate(
      [{ transform: tilt(0) }, { transform: tilt(-direction), opacity: 0 }],
      timing,
    );
    const enter = current.animate(
      [
        { transform: tilt(direction), opacity: 0.22 },
        { transform: tilt(0), opacity: 1 },
      ],
      timing,
    );
    const finish = () => {
      if (running.get(panel) !== finish) return;
      running.delete(panel);
      exit.cancel();
      enter.cancel();
      dockMove($('rack'), old);
      outgoing.remove();
    };
    running.set(panel, finish);
    enter.onfinish = finish;
  }
  function scroll(panel: HTMLElement, event: WheelEvent, cycle: (direction: number) => void) {
    if (!rolls(panel)) return false;
    const d = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!d) return false;
    event.preventDefault();
    const now = performance.now(),
      wheel = wheels.get(panel) || { sum: 0, time: 0, locked: false };
    if (now - wheel.time > 150 || wheel.sum * d < 0) {
      wheel.sum = 0;
      wheel.locked = false;
    }
    wheel.time = now;
    wheel.sum += d * (event.deltaMode ? 32 : 1);
    if (Math.abs(wheel.sum) >= 32 && !wheel.locked) {
      wheel.locked = true;
      cycle(Math.sign(d));
    }
    wheels.set(panel, wheel);
    return true;
  }
  return { choose, reset, stop, turn, scroll };
}
