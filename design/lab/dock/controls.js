(() => {
  'use strict';
  const guide = document.getElementById('guide');
  const rail = document.getElementById('rail');
  const bindings = [
    ['default', 'No key', 'auto'],
    ['shift', 'Shift', 'stack'],
    ['ctrl', 'Ctrl / ⌘', 'swap'],
    ['alt', 'Alt', 'float'],
  ];
  const operations = {
    auto: ['Auto', 'Aim for the center to stack or an edge to split.'],
    stack: ['Stack', 'Add the tab to the target panel.'],
    swap: ['Swap', 'Exchange positions with the target.'],
    float: ['Float', 'Place a floating window under the pointer.'],
    split: ['Split', 'Make a new panel at the nearest edge.'],
    group: ['Group', 'Move the whole group instead of one tab.'],
  };
  const ratios = [0.33, 0.5, 0.67];
  const options = selected => Object.entries(operations).map(([op, [title]]) =>
    `<option value="${op}" ${selected === op ? 'selected' : ''}>${title}</option>`).join('');

  guide.innerHTML = `
    <form method="dialog">
      <h2 id="guide-title">Dock guide</h2>
      <p>Drag a tab to place it, or the grip to move a group. Center stacks, edges split. Hold before dragging to swap. Middle-click a tab or press Delete to close it.</p>
      <div class="drag-profile">
        <div class="drag-bindings">
          ${bindings.map(([id, key, initial]) => `
            <label data-binding="${id}">
              <kbd>${key}</kbd><select id="drag-${id}" aria-label="${key} drag">${options(initial)}</select>
            </label>`).join('')}
        </div>
        <div id="drag-example">
          <div class="drag-map" aria-hidden="true">
            <div class="drag-scope"><svg viewBox="0 0 104 34" preserveAspectRatio="none"><path d="M0 21C17-31 34 66 52 15S87 60 104 12"/></svg></div>
            <div class="drag-stack"></div>
            <div class="drag-meter"><svg viewBox="0 0 90 34" preserveAspectRatio="none"><path d="M0 30V18h6v12zm12 0V6h6v24zm12 0V0h6v30zm12 0V13h6v17zm12 0V7h6v23zm12 0V18h6v12zm12 0V10h6v20zm12 0V22h6v8z"/></svg></div>
          </div>
          <div aria-live="polite" aria-atomic="true"><strong></strong> <span></span></div>
        </div>
      </div>
      <div class="drag-ratios" role="radiogroup" aria-label="Starting split size">
        <strong>Split size</strong>
        ${ratios.map(n => `<label><input type="radio" name="drag-ratio" value="${n}" ${n === .5 ? 'checked' : ''}><span style="--size:${Math.round(n*100)}%">${Math.round(n*100)}%</span></label>`).join('')}
      </div>
      <label class="zone-switch"><input id="show-zones" type="checkbox" aria-keyshortcuts="z">Show drop zones while dragging <kbd>Z</kbd></label>
      <details id="guide-keys">
        <summary>Gestures &amp; shortcuts</summary>
        <dl>
          <dt>Inspect</dt><dd>Press <kbd>I</kbd> to flip the panels. Set the size each instrument likes, then try a divider. Shift skips guides, not limits. Set a maximum axis, finish or close lock per instrument. Pinning a split or pressing 1/2/3 overrides the suggestion. Escape flips back.</dd>
          <dt>Pin &amp; pull</dt><dd>Over a panel, tap <kbd>Space</kbd>, right-click or tap a second finger. Pull from that point to cut a split. Pull farther to grow it, or return to the pin to stack. Repeat to unpin. <kbd>Enter</kbd> drops, <kbd>Esc</kbd> cancels.</dd>
          <dt>Splice</dt><dd>Trace a divider along its length to open a channel between both sides. Cross it normally to target just one panel.</dd>
          <dt>Stack view</dt><dd>Use the layers button on a stack for Tabs, Keys, Fan or Drum. In either carousel, use the chevrons or scroll over the header. Arrow keys switch tabs without motion.</dd>
          <dt>Desk edge</dt><dd>Push to any window edge to split the whole desk. Look for the gold Desk marker. Stay on the header or footer to fold or float instead.</dd>
          <dt>Scroll</dt><dd>Hold just inside the top or bottom of a scrolling desk.</dd>
          <dt>Split</dt><dd>Pin a side with the arrow keys. Scroll or press <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> to resize. Double-click a seam for equal sizes.</dd>
          <dt>Extend</dt><dd>Pull either end to snap at the junction. Move toward the divider you want to keep, or choose a side of a T. Check the footer and release to commit. Return to the start or press <kbd>Esc</kbd> to cancel. On a focused divider, press <kbd>Enter</kbd> or <kbd>Shift + Enter</kbd> for the other side.</dd>
          <dt>Tabs</dt><dd>Drop anywhere on a header to insert. To split your own stack, leave it and come back, or press an arrow while dragging. <kbd>Ctrl + Shift + ← / →</kbd> reorders. <kbd>Shift + F10</kbd> opens Arrange.</dd>
          <dt>Shelf</dt><dd>Drag up to the top strip to fold, or double-click a panel header to fold its group. Click a shelf tab to restore, or drag it out to relocate.</dd>
          <dt>Float</dt><dd>Use Float (<kbd>Alt</kbd> by default) to place at the pointer, or drop on the bottom rail. Hold <kbd>Shift</kbd> to skip edge magnets when moving or resizing a window.</dd>
          <dt>Dock</dt><dd>Push a floating grip to a window edge to dock there, press <kbd>Space</kbd> over a panel to pin it, or double-click to dock. Drag the grip or a shelf tab to the top strip to return home.</dd>
          <dt>Layout history</dt><dd><kbd>Ctrl + Z</kbd> undo <span>·</span> <kbd>Ctrl + Shift + Z</kbd> redo</dd>
        </dl>
      </details>
      <div class="drag-actions"><button type="button" id="drag-reset">Restore defaults</button><button class="primary" id="guide-done">Done</button></div>
    </form>`;

  const zones = guide.querySelector('#show-zones');
  const hint = document.querySelector('#hint span'), originalHint=hint.textContent;
  function zoneHint() {
    hint.textContent=zones.checked?'Drop zones on · Z to hide':originalHint;
  }
  document.addEventListener('keydown',event=>{
    if (event.key.toLowerCase()!=='z' || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        event.target.closest('input,select,textarea,[contenteditable]')) return;
    zones.checked=!zones.checked;
    zoneHint();
    document.getElementById('notice').textContent=zones.checked?'Drag to see drop zones':'Drop zones hidden';
  });
  const form = guide.querySelector('form');
  const example = guide.querySelector('#drag-example');
  const choice = key => form.elements[`drag-${key}`].value;
  const modifier = e => e.altKey ? 'alt' : e.ctrlKey || e.metaKey ? 'ctrl' : e.shiftKey ? 'shift' : 'default';
  const ratio = () => Number(form.elements['drag-ratio'].value);

  function preview(key = 'default', op = choice(key)) {
    for (const row of form.querySelectorAll('[data-binding]')) {
      row.toggleAttribute('data-lit', row.dataset.binding === key);
    }
    if (example.dataset.mode === op) return;
    example.dataset.mode = op;
    example.querySelector('strong').textContent = operations[op][0];
    example.querySelector('span').textContent = operations[op][1];
  }

  // Key preview is local to the open guide. Native select and dialog shortcuts
  // are left alone, including arrow navigation, Escape and Shift+Tab.
  form.querySelectorAll('[data-binding]').forEach(row => {
    const highlight = () => preview(row.dataset.binding);
    row.onpointerenter = highlight;
    row.addEventListener('focusin', highlight);
  });
  guide.onkeydown = guide.onkeyup = event => {
    if (['Shift','Control','Meta','Alt'].includes(event.key)) preview(modifier(event));
  };
  form.onchange = event => {
    if (event.target===zones) return zoneHint();
    const key = event.target.closest('[data-binding]')?.dataset.binding;
    if (key) preview(key);
    else preview('', 'split');
    refresh();
  };
  guide.querySelector('#drag-reset').onclick = () => {
    form.reset();zoneHint();
    preview();
    refresh();
  };
  guide.addEventListener('close', () => {
    guide.querySelector('#guide-keys').open = false;
    preview();
  });

  // The rail remains one drop target. Keep the same nodes for every pointer
  // sample; only change a label when the intent or split size actually changes.
  rail.innerHTML = `
    <strong class="drag-mode"></strong>
    ${bindings.slice(1).map(([id,key]) => `<span class="drag-mod" data-key="${id}"><kbd>${key}</kbd> <span></span></span>`).join('')}
    <span class="drag-steer"><kbd>Space</kbd><span> / right-click</span> Pin &amp; pull</span>
    <span class="drag-enter"><kbd>Enter</kbd> Drop</span>
    <span class="drag-size"><span>Split </span><b></b></span>
    <strong class="drag-float">Float ↓</strong>`;
  const modeText = rail.querySelector('.drag-mode');
  const sizeText = rail.querySelector('.drag-size b');
  const chips = [...rail.querySelectorAll('[data-key]')];
  let pressed = 'default';
  function action(event) {
    pressed = modifier(event);
    return choice(pressed);
  }
  const destinations = {fold:'Fold', restore:'Restore', insert:'Insert', splice:'Splice', steer:'Pinned',
    west:'Split ←', east:'Split →', top:'Split ↑', bottom:'Split ↓'};
  function legend(mode = choice('default'), size = ratio()) {
    const name = operations[mode]?.[0] || destinations[mode] || 'Split';
    const percent = `${Math.round(size*100)}%`;
    if (modeText.textContent !== name) modeText.textContent = name;
    if (sizeText.textContent !== percent) sizeText.textContent = percent;
    if (rail.dataset.modifier !== pressed) {
      rail.dataset.modifier = pressed;
      for (const chip of chips) chip.toggleAttribute('data-lit', chip.dataset.key === pressed);
    }
  }
  function refresh() {
    pressed = 'default';
    example.style.setProperty('--share', ratio());
    for (const chip of chips) chip.querySelector('span').textContent = operations[choice(chip.dataset.key)][0];
    legend();
  }
  preview();
  refresh();
  window.dragControls = { action, ratio, legend };
})();
