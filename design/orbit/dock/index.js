(() => {
  const GAP = 12;
  const groups = n => n.tabs ? [n] : [...groups(n.a), ...groups(n.b)];
  const owner = (n, id) => groups(n).find(g => g.tabs.includes(id));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const directions = ['Left', 'Right', 'Above', 'Below'];

  // Measure both subtrees before assigning space. Never persist a temporary clamp.
  function measure(n, sizes = new Map()) {
    let w = 260, h = 190;
    if (!n.tabs) {
      measure(n.a, sizes);
      measure(n.b, sizes);
      const a = sizes.get(n.a), b = sizes.get(n.b);
      w = n.axis === 'x' ? a.w + GAP + b.w : Math.max(a.w, b.w);
      h = n.axis === 'y' ? a.h + GAP + b.h : Math.max(a.h, b.h);
    }
    return sizes.set(n, {w, h});
  }

  function project(tree, w, h, single) {
    const sizes = measure(tree), min = sizes.get(tree);
    const compact = w < Math.max(560, min.w) || h < min.h;
    const panes = [], bars = [];
    function place(n, x, y, w, h) {
      if (n.tabs) return panes.push({n, x, y, w, h});
      const horizontal = n.axis === 'x', key = horizontal ? 'w' : 'h';
      const length = (horizontal ? w : h) - GAP;
      const low = sizes.get(n.a)[key], high = length - sizes.get(n.b)[key];
      const cut = clamp(Math.round(n.ratio * length), low, high);
      const bx = horizontal ? x + cut : x, by = horizontal ? y : y + cut;
      place(n.a, x, y, horizontal ? cut : w, horizontal ? h : cut);
      bars.push({n, horizontal, low, high, cut, length, x:bx, y:by,
        w:horizontal ? GAP : w, h:horizontal ? h : GAP});
      if (horizontal) place(n.b, bx + GAP, y, length - cut, h);
      else place(n.b, x, by + GAP, w, length - cut);
    }
    place(single || (compact ? groups(tree)[0] : tree), 0, 0, w, h);
    return {compact, panes, bars};
  }

  // Use the same operation for previews, drops and the keyboard dialog.
  function proposal(tree, id, target, action) {
    const copy = structuredClone(tree);
    const from = owner(copy, id), to = owner(copy, target);
    if (from === to && (!directions.includes(action) || from.tabs.length === 1)) return;
    if (action === 'Swap') {
      from.tabs[from.tabs.indexOf(id)] = target;
      to.tabs[to.tabs.indexOf(target)] = id;
      from.active = target;
      to.active = id;
      return copy;
    }
    const moved = action === 'Collapse' ? from.tabs.splice(0) : from.tabs.splice(from.tabs.indexOf(id), 1);
    if (from.active === id) from.active = from.tabs[0];
    function rebuild(n) {
      if (!n.tabs) {
        const a = rebuild(n.a), b = rebuild(n.b);
        return a && b ? {...n, a, b} : a || b;
      }
      if (n !== to) return n.tabs.length ? n : null;
      if (action === 'Stack' || action === 'Collapse') return {tabs:[...n.tabs, ...moved], active:id};
      const fresh = {tabs:[id], active:id};
      const first = action === 'Left' || action === 'Above';
      return {axis:directions.indexOf(action) < 2 ? 'x' : 'y', ratio:.5,
        a:first ? fresh : n, b:first ? n : fresh};
    }
    return rebuild(copy);
  }

  function node(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text != null) el.textContent = text;
    parent.append(el);
    return el;
  }
  function position(el, {x, y, w, h}) {
    Object.assign(el.style, {left:`${x}px`, top:`${y}px`, width:`${w}px`, height:`${h}px`});
  }
  function button(parent, label, icon, run) {
    const el = node(parent, 'button', 'od-key');
    el.type = 'button';
    el.title = label;
    el.setAttribute('aria-label', label);
    if (icon) el.innerHTML = window.Orbit.icon(icon, 16);
    el.onclick = run;
    return el;
  }

  window.OrbitDock = (root, {tools, layout, mount, rim, change = () => {}}) => {
    let tree = structuredClone(layout), current = owner(tree,layout.current) || groups(tree)[0], focused = false;
    let view, gesture, dialog, dead = false;
    const stage = node(root, 'div', 'od-stage');
    const live = new Map(), dividers = new Map();
    const visible = () => dead ? [] : view.panes.map(p => p.n.active);
    const snapshot = () => structuredClone({...tree,current:current.active});
    const size = () => [stage.clientWidth, stage.clientHeight];
    const focusTab = () => live.get(current.active)?.header.querySelector('[aria-selected=true]')?.focus({preventScroll:true});

    function open(id) {
      if (dead || !Object.hasOwn(tools, id)) return;
      gesture?.();
      const group = owner(tree, id) || current;
      current = group;
      if (!group.tabs.includes(id)) group.tabs.push(id);
      if (group.active === id && live.has(id)) return;
      group.active = id;
      render();
      change();
    }
    function select(id) {
      open(id);
      focusTab();
    }
    function toggle(group) {
      current = group;
      focused = !focused;
      render();
      focusTab();
      change();
    }
    function commit(next, id, impulse) {
      tree = next;
      current = owner(tree, id);
      render();
      focusTab();
      if (impulse && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        live.get(id).finish.kick(...impulse);
      }
      change();
    }
    function candidate(id, target, action) {
      const next = proposal(tree, id, target, action);
      if (!next) return;
      const projected = project(next, ...size());
      if (projected.compact) return;
      return {next, box:projected.panes.find(p => p.n.active === id)};
    }

    function arrange(group) {
      const id = group.active;
      dialog = node(stage, 'dialog', 'od-arrange');
      dialog.setAttribute('aria-label', `Arrange ${tools[id]}`);
      const top = node(dialog, 'div', 'od-title', `Arrange ${tools[id]}`);
      button(top, 'Close', 'x', () => dialog.close());
      dialog.onclose = e => {
        e.target.remove();
        if (dialog === e.target) dialog = null;
      };
      const list = node(dialog, 'div', 'od-choices');
      for (const g of groups(tree)) {
        for (const item of g.tabs) {
          const key = button(list, tools[item], item === id ? 'check' : null, () => {
            dialog.close();
            select(item);
          });
          node(key, 'span', '', tools[item]);
        }
      }
      if (!view.compact && !focused) {
        const label = node(dialog, 'label', 'od-target', 'Destination');
        const target = node(label, 'select', '');
        for (const g of groups(tree)) {
          const option = node(target, 'option', '', g === group ? 'This group' : tools[g.active]);
          option.value = g.active;
          option.disabled = g === group && g.tabs.length === 1;
        }
        const other = groups(tree).find(g => g !== group);
        target.value = other?.active || id;
        const commands = node(dialog, 'div', 'od-commands');
        const icons = ['arrow-left','arrow-right','arrow-up','arrow-down','layers','arrow-left-right','fold-horizontal'];
        const actions = [...directions, 'Stack', 'Swap', 'Collapse'];
        const keys = actions.map((action, i) => {
          const key = button(commands, action, icons[i], () => {
            const result = candidate(id, target.value, action);
            if (!result) return;
            dialog.close();
            commit(result.next, id);
          });
          node(key, 'span', '', action);
          return key;
        });
        target.onchange = () => actions.forEach((action, i) => {
          keys[i].disabled = !candidate(id, target.value, action);
        });
        target.onchange();
        node(dialog, 'p', '', 'Stack moves this tab. Collapse moves the whole group. Splits need room for both panels.');
      }
      dialog.showModal();
    }

    function header(el, group) {
      el.replaceChildren();
      const ids = view.compact ? groups(tree).flatMap(g => g.tabs) : group.tabs;
      const index = ids.indexOf(group.active);
      const cycle = step => select(ids[(index + step + ids.length) % ids.length]);
      if (view.compact && ids.length > 1) button(el, 'Previous panel', 'chevron-left', () => cycle(-1));
      const strip = node(el, 'div', 'od-tabs');
      strip.setAttribute('role', 'tablist');
      strip.setAttribute('aria-label', 'Dock panels');
      let active;
      for (const id of ids) {
        const tab = button(strip, tools[id], null, () => select(id));
        const selected = id === group.active;
        tab.classList.add('od-tab');
        tab.dataset.tool = id;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', selected);
        tab.tabIndex = selected ? 0 : -1;
        node(tab, 'span', '', tools[id]);
        if (selected) active = tab;
        tab.onkeydown = e => {
          if (e.key === 'ArrowLeft') cycle(-1);
          else if (e.key === 'ArrowRight') cycle(1);
          else if (e.key === 'Home') select(ids[0]);
          else if (e.key === 'End') select(ids.at(-1));
          else return;
          e.preventDefault();
        };
        if (!view.compact && !focused) {
          tab.title += ' · Drag to dock';
          tab.onpointerdown = e => drag(e, id);
        }
      }
      if (view.compact && ids.length > 1) {
        node(el, 'span', 'od-index', `${index + 1}/${ids.length}`);
        button(el, 'Next panel', 'chevron-right', () => cycle(1));
      }
      if (!tree.tabs && (!view.compact || focused)) {
        button(el, focused ? 'Restore layout' : 'Focus panel', focused ? 'minimize' : 'maximize', () => toggle(group));
      }
      button(el, `Arrange ${tools[group.active]}`, 'ellipsis', () => arrange(group));
      strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
    }

    function track(e, move, end) {
      if (gesture || !e.isPrimary || e.button !== 0) return;
      const handle = e.currentTarget;
      handle.setPointerCapture(e.pointerId);
      const abort = new AbortController(), options = {signal:abort.signal};
      function finish(ok) {
        abort.abort();
        gesture = null;
        if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId);
        end(ok);
      }
      gesture = () => finish(false);
      handle.addEventListener('pointermove', event => {
        if (event.pointerId === e.pointerId) move(event);
      }, options);
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        handle.addEventListener(type, event => {
          if (event.pointerId === e.pointerId) finish(type === 'pointerup');
        }, options);
      }
      window.addEventListener('blur', gesture, options);
      window.addEventListener('keydown', event => { if (event.key === 'Escape') finish(false); }, options);
    }

    function drag(e, id) {
      const bounds = stage.getBoundingClientRect();
      let preview, drop, dx, dy, lastPane, lastAction;
      track(e, event => {
        dx = event.clientX - e.clientX;
        dy = event.clientY - e.clientY;
        if (!preview && Math.hypot(dx, dy) < 7) return;
        preview ||= node(stage, 'div', 'od-preview');
        const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
        const pane = view.panes.find(p => x >= p.x - GAP/2 && x <= p.x + p.w + GAP/2 &&
          y >= p.y - GAP/2 && y <= p.y + p.h + GAP/2);
        if (!pane) {
          drop = lastPane = null;
          preview.hidden = true;
          return;
        }
        const u = (x - pane.x) / pane.w, v = (y - pane.y) / pane.h;
        const edges = [u, 1-u, v, 1-v], nearest = Math.min(...edges);
        const action = event.shiftKey ? 'Swap' : nearest < .24 ? directions[edges.indexOf(nearest)] : 'Stack';
        if (pane === lastPane && action === lastAction) return;
        lastPane = pane;
        lastAction = action;
        drop = candidate(id, pane.n.active, action);
        if (!drop) {
          preview.hidden = true;
          return;
        }
        position(preview, drop.box);
        preview.hidden = false;
        preview.replaceChildren();
        node(preview, 'span', '', `${tools[id]} · ${action}`);
      }, ok => {
        if (!preview) return;
        preview.remove();
        // Replace the originating tab even for a rejected drop, so no click leaks through.
        if (ok && drop) commit(drop.next, id, [clamp(dx,-16,16), clamp(dy,-16,16)]);
        else if (!dead) render();
      });
    }

    function separator(bar) {
      const {n, horizontal} = bar;
      let handle = dividers.get(n);
      if (!handle) {
        handle = node(stage, 'div', 'od-split');
        dividers.set(n, handle);
        handle.tabIndex = 0;
        handle.setAttribute('role', 'separator');
        handle.setAttribute('aria-label', horizontal ? 'Resize columns' : 'Resize rows');
        handle.setAttribute('aria-orientation', horizontal ? 'vertical' : 'horizontal');
      }
      position(handle, bar);
      for (const [key, value] of Object.entries({min:bar.low, max:bar.high, now:bar.cut})) {
        handle.setAttribute(`aria-value${key}`, value);
      }
      const resize = value => {
        n.ratio = clamp(value, bar.low, bar.high) / bar.length;
        render(false);
      };
      handle.onkeydown = e => {
        const step = e.shiftKey ? 48 : 12;
        if (e.key === 'Home') resize(bar.low);
        else if (e.key === 'End') resize(bar.high);
        else if (e.key === (horizontal ? 'ArrowRight' : 'ArrowDown')) resize(bar.cut + step);
        else if (e.key === (horizontal ? 'ArrowLeft' : 'ArrowUp')) resize(bar.cut - step);
        else return;
        e.preventDefault();
        change();
      };
      handle.onpointerdown = e => {
        const start = n.ratio, coord = horizontal ? 'clientX' : 'clientY';
        track(e, event => resize(bar.cut + event[coord] - e[coord]), ok => {
          if (!ok) {
            n.ratio = start;
            if (!dead) render(false);
          } else if (start !== n.ratio) change();
        });
      };
    }

    function release(entry) {
      entry.dispose?.();
      entry.finish.destroy();
      entry.el.remove();
    }
    function render(refresh = true) {
      const [w, h] = size();
      view = project(tree, w, h, focused ? current : null);
      if (view.compact) view.panes[0].n = current;
      stage.classList.toggle('od-compact', view.compact);
      const ids = visible();
      for (const [id, entry] of live) {
        if (ids.includes(id)) continue;
        release(entry);
        live.delete(id);
      }
      for (const [n, el] of dividers) {
        if (view.bars.some(b => b.n === n)) continue;
        el.remove();
        dividers.delete(n);
      }
      for (const box of view.panes) {
        const id = box.n.active;
        let entry = live.get(id);
        if (!entry) {
          const el = node(stage, 'div', 'od-group');
          position(el, box);
          const host = node(el, 'div', 'od-rim');
          host.setAttribute('aria-hidden', 'true');
          const head = node(el, 'div', 'od-header');
          const panel = node(el, 'div', 'orbit-panel');
          panel.dataset.panel = id;
          panel.setAttribute('role', 'tabpanel');
          panel.setAttribute('aria-label', tools[id]);
          panel.tabIndex = 0;
          el.onfocusin = el.onpointerdown = () => { current = owner(tree, id); };
          entry = {el, header:head, finish:rim(host)};
          live.set(id, entry);
          entry.dispose = mount(panel, id);
          header(head, box.n);
        } else {
          position(entry.el, box);
          if (refresh) header(entry.header, box.n);
        }
      }
      view.bars.forEach(separator);
      // Keep Tab traversal in reading order without disconnecting live instruments.
      if (refresh && stage.moveBefore) {
        let cursor = stage.firstElementChild;
        for (const id of ids) {
          const {el} = live.get(id);
          if (el !== cursor) stage.moveBefore(el, cursor);
          cursor = el.nextElementSibling;
        }
      }
    }

    render();
    const observer = new ResizeObserver(() => {
      if (dead) return;
      const before = view.compact;
      const compact = project(tree, ...size()).compact;
      if (before !== compact) {
        gesture?.();
        dialog?.close();
        focused = false;
        render();
        change();
      } else render(false);
    });
    observer.observe(stage);
    function destroy() {
      if (dead) return;
      dead = true;
      observer.disconnect();
      gesture?.();
      dialog?.close();
      live.forEach(release);
      live.clear();
      dividers.clear();
      stage.remove();
    }
    return {open, snapshot, destroy, visible};
  };
})();
