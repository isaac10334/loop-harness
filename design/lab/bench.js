const studies = {
  widget: ['Live widget', 'Fork in place', '#c39fff', 'Right-click the instrument to fork it. Press F1 inside the study for a live guide.'],
  library: ['Asset browser', 'One source, many views', '#66cdff', 'Shift-select a range, then open a record and change the way it appears.'],
  dock: ['Magnetic dock', 'DAW · Liquid seams', '#7cdbc8', 'Drag a tab into an edge or trace a divider to open a channel. Tap Space and pull to size a split. Remap keys in Dock guide.'],
  flux: ['Flux', 'Magnetic liquid', '#81c6ff', 'Pull the two magnets apart. Tune the spikes, then draw the pools back together.'],
  pixels: ['Pocket Reef', 'Interactive pixels', '#ff93bc', 'Steer the axolotl. Tap the reef and change its pixel size.'],
  swarm: ['Swarm', 'Particle fields', '#ffb260', 'Bend the particle field. Change its shape and try the vortex.'],
  foil: ['Foil', 'Diffraction platter', '#8ebcff', 'Turn the record, change the machining and compare its reflective finishes.'],
  filament: ['Filament', 'Tension & light', '#84efd4', 'Move a pin and pluck the strands. Compare woven gold with phosphor.'],
  relief: ['Relief', 'Sculpted surfaces', '#ec927d', 'Build up a ridge, carve into it and move the light across the surface.'],
  pulse: ['Live activity', 'Motion & drift', '#ff8da8', 'Run a job, expand it and interrupt it. Test the shift detector with the deliberate glitch.'],
  patch: ['Patch bay', 'Properties & bindings', '#95df61', 'Bind a parameter to a signal. Round-trip the patch as JSON or try a broken reference.'],
  relay: ['Team relay', 'People & handoffs', '#ffd76a', 'Change the reporting structure, then follow an assignment into a fresh session.'],
  liquid: ['Liquid layout', 'VGPU materials', '#67e1d5', 'Drag a tile and tune the material. Check the renderer indicator before comparing performance.'],
  forecast: ['Forecast', 'Landing page', '#afbeff', 'Brief the team, change the weather and compare the two proposals in the scene.'],
};
const $ = (s, root = document) => root.querySelector(s);
const nav = $('nav'), stage = $('#stage'), toggle = $('#toggle'), compare = $('#compare');
const narrow = matchMedia('(max-width: 950px)');
const shortlist = new Map(), drafts = new Map();
const options = Object.entries(studies).map(([id, [name]]) => `<option value="${id}">${name}</option>`).join('');
const chosen = location.hash.slice(1).split('+').filter(id => Object.hasOwn(studies, id)).slice(0, 2);
if (!chosen.length) chosen.push('widget');
icons(document);
nav.innerHTML = Object.entries(studies).map(([id, [name, label, ink]]) => `
  <a href="#${id}" data-key="${id}" style="--ink:${ink}">
    ${plate(id)}<span>${name}<small>${label}</small></span><i aria-hidden="true"></i>
  </a>`).join('');
const gpuStudies = new Set(['dock','flux','pixels','swarm','foil','filament','relief','liquid']);
const gpuFilter = $('#gpu-filter');
function filterRack(enabled) {
  gpuFilter.setAttribute('aria-pressed', enabled);
  for (const a of nav.children) a.hidden = enabled && !gpuStudies.has(a.dataset.key);
  nav.scrollTop = 0;
}
gpuFilter.onclick = () => filterRack(gpuFilter.getAttribute('aria-pressed') !== 'true');
filterRack(gpuStudies.has(chosen[0]));
function rail(open) {
  $('#rack').hidden = !open;
  $('#curtain').hidden = !open || !narrow.matches;
  stage.inert = !$('#curtain').hidden;
  toggle.setAttribute('aria-expanded', open);
}
function choose(id, side = 0) {
  chosen[side] = id;
  if (!side && !gpuStudies.has(id) && gpuFilter.getAttribute('aria-pressed') === 'true') filterRack(false);
  if (narrow.matches && !$('#rack').hidden) {
    rail(false);
    toggle.focus();
  }
  render();
}
toggle.onclick = () => rail($('#rack').hidden);
$('#curtain').onclick = () => { rail(false); toggle.focus(); };
narrow.onchange = () => rail(!narrow.matches);
rail(!narrow.matches);
nav.onclick = e => {
  const item = e.target.closest('a');
  if (!item || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  choose(item.dataset.key);
};
nav.onkeydown = e => {
  if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const boxes = Array.from(nav.querySelectorAll('a:not([hidden])'), a => ({ key: a.dataset.key, rect: a.getBoundingClientRect() }));
  const next = nearestInDirection(e.target.getBoundingClientRect(), boxes, [0, e.key === 'ArrowUp' ? -1 : 1]);
  if (next) $(`[data-key="${next}"]`).focus();
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#curtain').hidden && !$('dialog[open]')) $('#curtain').click();
});
compare.onclick = () => {
  if (chosen.length === 2) chosen.pop(); else chosen.push(chosen[0]);
  render();
};
function newPane(side) {
  const pane = $('#pane').content.firstElementChild.cloneNode(true);
  icons(pane);
  const list = $('select', pane);
  list.innerHTML = options;
  list.setAttribute('aria-label', side ? 'Comparison study' : 'Primary study');
  list.onchange = () => choose(list.value, side);
  $('.pick', pane).onclick = () => {
    const id = chosen[side];
    if (shortlist.has(id)) {
      drafts.set(id, shortlist.get(id));
      shortlist.delete(id);
    } else shortlist.set(id, drafts.get(id) || '');
    render();
  };
  $('.reset', pane).onclick = () => { delete pane.dataset.key; render(); };
  stage.append(pane);
  return pane;
}
function render() {
  history.replaceState(null, '', '#' + chosen.join('+'));
  for (const link of nav.children) {
    link.setAttribute('aria-current', link.dataset.key === chosen[0] ? 'page' : 'false');
    link.toggleAttribute('data-flag', shortlist.has(link.dataset.key));
  }
  $('#review span').textContent = shortlist.size;
  compare.setAttribute('aria-pressed', chosen.length === 2);
  if (stage.children.length > chosen.length) stage.lastElementChild.remove();
  chosen.forEach((id, side) => {
    const pane = stage.children[side] || newPane(side);
    const [name,, ink, hint] = studies[id];
    $('.pick', pane).setAttribute('aria-pressed', shortlist.has(id));
    if (pane.dataset.key === id) return; // Keep the live frame, including any unsaved edits.
    pane.dataset.key = id;
    pane.style.setProperty('--ink', ink);
    $('select', pane).value = id;
    $('.instruction', pane).textContent = hint;
    const frame = $('iframe', pane);
    frame.title = name + (side ? ' comparison' : '');
    const finish = id === 'dock' && side === 1 && chosen[0] === 'dock' ? '#opal' : '';
    $('.launch', pane).href = frame.src = `${id}/index.html${finish}`;
    for (const [key, text] of [['pick', `Shortlist ${name}`], ['reset', `Reset ${name}`], ['launch', `Open fresh ${name} in a new tab`]]) {
      const el = $('.' + key, pane);
      el.setAttribute('aria-label', text);
      el.title = text;
    }
  });
}
render();

const book = $('#book'), filter = $('select', book), input = $('input', book), copy = $('#copy');
filter.insertAdjacentHTML('beforeend', options);
for (const dialog of [book, $('#picks')]) {
  $('button', dialog).onclick = () => dialog.close();
}
let brief = '';
function search() {
  const list = fieldNotes.filter(([title,, ids, learn, tryIt]) => {
    const words = [title, ids, learn, tryIt, ...ids.split(' ').map(id => studies[id][0])].join(' ').toLowerCase();
    return (!filter.value || ids.split(' ').includes(filter.value)) && words.includes(input.value.toLowerCase().trim());
  });
  $('#count').textContent = list.length === 1 ? '1 reference' : `${list.length} references`;
  const results = $('.results', book);
  results.innerHTML = list.map(([title, url, ids, learn, tryIt]) => `
    <article><h3><a href="${url}" target="_blank" rel="noreferrer" data-icon="out">${title}</a></h3>
    <p>${learn}</p><p>${tryIt}</p>
    ${ids.split(' ').map(key => `<button style="--ink:${studies[key][2]}" data-go="${key}">${studies[key][0]}</button>`).join('')}</article>`).join('') || '<p>No matches. Try a shorter search or choose All studies.</p>';
  icons(results);
  results.scrollTop = 0;
  brief = list.map(([title, url,, learn, tryIt]) => `## [${title}](${url})\n${learn}\n${tryIt}`).join('\n\n');
  copy.disabled = !brief;
  copy.textContent = 'Copy brief';
}
$('#references').onclick = () => { search(); book.showModal(); input.focus(); };
input.oninput = filter.onchange = search;
$('.results', book).onclick = e => {
  if (!e.target.dataset.go) return;
  book.close();
  choose(e.target.dataset.go);
};
async function copyBrief() {
  const text = brief;
  copy.disabled = true;
  try {
    await navigator.clipboard.writeText(text);
    if (text === brief) copy.textContent = 'Copied';
  } catch {
    save(text, 'Reference brief');
    if (text === brief) copy.textContent = 'Downloaded';
  } finally { copy.disabled = !brief; }
}
copy.onclick = copyBrief;
function save(text, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  link.download = `${name}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
$('#review').onclick = () => {
  const list = $('.results', $('#picks'));
  list.textContent = shortlist.size ? '' : 'Flag a study to jot down what to keep or change.';
  shortlist.forEach((value, id) => {
    const label = document.createElement('label');
    label.textContent = studies[id][0];
    const note = document.createElement('textarea');
    note.value = value;
    note.placeholder = 'What should survive the next iteration?';
    note.oninput = () => shortlist.set(id, note.value);
    label.append(note);
    list.append(label);
  });
  $('#save').disabled = !shortlist.size;
  $('#picks').showModal();
};
$('#save').onclick = () => save(Array.from(shortlist, ([id, note]) =>
  `## ${studies[id][0]} (design/lab/${id})\n${note}`).join('\n\n'), 'Harness shortlist');
