(() => {
  const $ = id => document.getElementById(id);
  const menu = $('menu'), list = $('history'), options = $('options');
  const variants = [
    { id: 1, name: 'Solar silk', petals: 7, threads: 58, palette: 'Flare' },
    { id: 2, name: 'Moon jelly', petals: 5, threads: 72, palette: 'Pool', parent: 1 },
    { id: 3, name: 'Lucid fern', petals: 9, threads: 34, palette: 'Lime', parent: 2 }
  ];
  const previous = [];
  let active = variants[0], pick = active, serial = variants.length;
  let preview = false, checked = false, trigger, point;
  document.body.classList.toggle('embedded', window !== window.top);
  if (matchMedia('(pointer:coarse)').matches) $('hint').querySelector('span').textContent = 'Fork a variant';
  const stripe = palette => `linear-gradient(120deg,${loomPlot.palettes[palette]})`;
  const number = id => String(id).padStart(2, '0');
  const press = (button, on) => button.setAttribute('aria-pressed', on);

  function output() {
    const shown = preview ? pick : active;
    $('variant').querySelector('i').style.background = stripe(shown.palette);
    $('variant').querySelector('span').textContent = (preview ? 'Preview · ' : '') + (shown.name || 'Untitled');
    loomPlot.show(shown);
  }
  function history() {
    for (const v of variants) {
      let row = list.querySelector(`[data-id="${v.id}"]`);
      if (!row) {
        row = document.createElement('button');
        row.dataset.id = v.id;
        row.innerHTML = '<b></b><i></i><span></span><em></em>';
        row.onclick = () => select(v);
        list.append(row);
      }
      row.querySelector('b').textContent = number(v.id);
      row.querySelector('i').style.background = stripe(v.palette);
      row.querySelector('span').textContent = v.name || 'Untitled';
      row.querySelector('em').textContent = v === active ? 'Active' : v.draft ? 'Draft' : v.parent ? `↳ ${number(v.parent)}` : 'Original';
      row.classList.toggle('active', v === active);
      press(row, v === pick);
    }
  }
  function status(message, error = false) {
    $('result').textContent = message;
    $('result').classList.toggle('error', error);
  }
  function refresh() {
    for (const key of ['petals', 'threads']) {
      $(key).value = pick[key];
      $(key).nextElementSibling.value = pick[key];
    }
    for (const swatch of $('swatches').children) press(swatch, swatch.title === pick.palette);
    $('preview').disabled = active === pick;
    press($('preview'), preview);
    $('check').disabled = !preview;
    $('switch').disabled = !preview || !checked;
    status(pick === active ? 'Fork to edit, or choose a version from history.' :
      !preview ? 'Preview on Loom before checking.' : 'Active on left · Preview on right. Run Check.');
    history();
    $('reference').hidden = !preview;
    if (preview) loomPlot.draw($('reference'), active);
    loomPlot.draw($('mini'), pick);
    output();
  }
  function select(v) {
    pick = v;
    preview = checked = false;
    $('name').value = v.name;
    $('name').readOnly = $('recipe').disabled = !v.draft;
    $('source').textContent = `№ ${number(v.id)} · ${v.parent ? 'From ' + number(v.parent) : 'Original'}${v.draft ? ' · Draft' : ''}`;
    $('fork').textContent = v.draft ? 'Discard' : '+ Fork';
    $('fork').classList.toggle('discard', !!v.draft);
    $('rollback').disabled = !previous.length;
    $('rollback').title = previous.length ? `Restore ${previous.at(-1).name}` : 'Switch to another version first';
    refresh();
    const row = list.querySelector('[aria-pressed=true]');
    const y = row.offsetTop - list.offsetTop;
    if (y < list.scrollTop) list.scrollTop = y;
    else if (y + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = y + row.offsetHeight - list.clientHeight;
  }
  $('fork').onclick = () => {
    if (pick.draft) {
      variants.splice(variants.indexOf(pick), 1);
      list.querySelector('[aria-pressed=true]').remove();
      select(active);
      return;
    }
    const copy = { ...pick, id: ++serial, name: `Pattern ${number(serial)}`, parent: pick.id, draft: true };
    variants.push(copy);
    select(copy);
    $('name').select();
  };
  function edit(key, value) {
    pick[key] = value;
    checked = false;
    refresh();
  }
  for (const key of ['name', 'petals', 'threads']) {
    $(key).oninput = e => edit(key, key === 'name' ? e.target.value.trim() : e.target.valueAsNumber);
  }
  for (const palette of Object.keys(loomPlot.palettes)) {
    const button = document.createElement('button');
    button.title = palette;
    button.setAttribute('aria-label', palette);
    button.append(document.createElement('i'));
    button.firstChild.style.background = stripe(palette);
    button.onclick = () => edit('palette', palette);
    $('swatches').append(button);
  }
  for (const group of [list, $('swatches')]) {
    group.onkeydown = event => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const buttons = [...group.children];
      const next = buttons[(buttons.indexOf(event.target) + step + buttons.length) % buttons.length];
      next.focus();
      next.click();
    };
  }
  $('preview').onclick = () => {
    preview = !preview;
    checked = false;
    refresh();
  };
  $('check').onclick = () => {
    if (!pick.name) return status('Name your pattern before switching.', true);
    if (variants.some(v => v !== pick && v.name.toLowerCase() === pick.name.toLowerCase())) {
      return status('Name already in use. Choose another.', true);
    }
    const cost = pick.petals * pick.threads;
    if (cost > 720) return status(`Over budget. Use ${2 * Math.floor(360 / pick.petals)} threads or fewer.`, true);
    checked = true;
    $('switch').disabled = false;
    status(`✓ Unique name · ${cost} / 720 thread loops · Ready`);
  };
  $('switch').onclick = () => {
    previous.push(active);
    active = pick;
    active.draft = false;
    select(active);
    status(`Switched to ${active.name}.`);
    $('fork').focus();
  };
  $('rollback').onclick = () => {
    active = previous.pop();
    select(active);
    status(`Restored ${active.name}.`);
    if (!previous.length) $('fork').focus();
  };

  function position() {
    if (!menu.open) return;
    const box = trigger.getBoundingClientRect();
    const x = point?.clientX ?? box.right, y = point?.clientY ?? box.top;
    const fit = (v, max) => Math.max(8, Math.min(v, max - 8));
    const left = fit(x + 8, innerWidth - menu.offsetWidth);
    const top = fit(y, innerHeight - menu.offsetHeight);
    Object.assign(menu.style, { left: `${left}px`, top: `${top}px`, transformOrigin: `${x - left}px ${y - top}px` });
  }
  function openMenu(from, target = 'fork', cursor) {
    trigger = from;
    point = cursor;
    if (target === 'preview' && pick === active) select(variants.find(v => v !== active));
    menu.show();
    position();
    options.setAttribute('aria-expanded', 'true');
    if (target === 'fork' && pick.draft) target = 'name';
    const control = target === 'history' ? list.querySelector('[aria-pressed=true]') : $(target);
    control.focus({ preventScroll: true });
    if (menu.scrollHeight > menu.clientHeight) control.scrollIntoView({ block: 'nearest' });
  }
  function closeMenu(restore = true) {
    if (!menu.open) return;
    menu.close();
    options.setAttribute('aria-expanded', 'false');
    if (restore) trigger.focus({ preventScroll: true });
    if (preview) { preview = checked = false; refresh(); }
  }
  $('close').onclick = () => closeMenu();
  for (const button of [options, $('variant'), $('hint')]) {
    button.onclick = () => menu.open ? closeMenu() : openMenu(button, button === $('variant') ? 'history' : 'fork');
  }
  $('instrument').oncontextmenu = event => {
    event.preventDefault();
    openMenu(options, 'fork', event);
  };
  window.addEventListener('resize', position);
  document.addEventListener('pointerdown', e => {
    document.body.classList.remove('keyboard');
    if (!menu.contains(e.target) && !e.target.closest('[aria-controls=menu]')) closeMenu(false);
  });
  document.addEventListener('focusin', e => {
    if (menu.open && !menu.contains(e.target) && !e.target.closest('[aria-controls=menu]')) closeMenu(false);
  });
  function guide() {
    closeMenu();
    const on = document.body.classList.toggle('guided');
    $('notes').hidden = !on;
    press($('expand'), on);
    $('expand').setAttribute('aria-label', on ? 'Close control guide' : 'Expand control guide');
    $('expand').querySelector('kbd').textContent = on ? 'Esc' : 'F1';
    $('guide').innerHTML = on ? 'Close guide <kbd>Esc</kbd>' : 'Control guide <kbd>F1</kbd>';
    $(on ? 'play' : 'expand').focus({ preventScroll: true });
  }
  $('guide').onclick = $('expand').onclick = guide;
  const jumps = document.querySelectorAll('[data-jump]');
  for (const button of jumps) {
    button.onclick = () => button.dataset.jump === 'play' ? $('play').click() : openMenu(button, button.dataset.jump);
  }
  document.addEventListener('keydown', e => {
    document.body.classList.add('keyboard');
    if (e.key === 'F1') { e.preventDefault(); if (!e.repeat) guide(); }
    else if (e.key === 'Escape') {
      if (menu.open) closeMenu();
      else if (!$('notes').hidden) guide();
    } else if (e.key === 'F10' && e.shiftKey) { e.preventDefault(); openMenu(options); }
    else if (!menu.open && !(e.altKey || e.metaKey || e.ctrlKey || e.repeat)) {
      if (!$('notes').hidden && ['1','2','3'].includes(e.key)) jumps[[0,2,3][e.key - 1]].click();
      if (e.code === 'Space' && !e.target.closest('button,a')) { e.preventDefault(); $('play').click(); }
    }
  });
  select(active);
})();
