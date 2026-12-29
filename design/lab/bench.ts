import { nearestInDirection } from '@ui-sdk/core';
import { field, esc } from '../shared/dom';
import { studies, studyIds, isStudy, type StudyId } from './studies';

declare function icons(container: ParentNode): void;
declare function plate(id: StudyId): string;
declare const fieldNotes: [title: string, url: string, ids: string, learn: string, tryIt: string][];

const designRoot = new URL('../', document.baseURI);
const nav = field(document, 'nav');
const stage = field(document, '#stage');
const toggle = field(document, '#toggle');
const compare = field(document, '#compare');
const rack = field(document, '#rack');
const curtain = field(document, '#curtain');
const gpuFilter = field(document, '#gpu-filter');
const narrow = matchMedia('(max-width: 950px)');
const shortlist = new Map<StudyId, string>();
const drafts = new Map<StudyId, string>();
const chosen = location.hash.slice(1).split('+').filter(isStudy).slice(0, 2);
if (!chosen.length) chosen.push('widget');

icons(document);
const links = studyIds.map((id) => {
  const { name, label, ink } = studies[id];
  const link = document.createElement('a');
  link.href = '#' + id;
  link.dataset.key = id;
  link.style.setProperty('--ink', ink);
  link.innerHTML = `${plate(id)}<span>${esc(name)}<small>${esc(label)}</small></span><i aria-hidden="true"></i>`;
  link.onclick = (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    choose(id);
  };
  nav.append(link);
  return { id, link };
});

function filterRack(enabled: boolean) {
  gpuFilter.setAttribute('aria-pressed', String(enabled));
  for (const { id, link } of links) link.hidden = enabled && studies[id].group !== 'Surfaces';
  nav.scrollTop = 0;
}

function rail(open: boolean) {
  rack.hidden = !open;
  curtain.hidden = !open || !narrow.matches;
  stage.inert = !curtain.hidden;
  toggle.setAttribute('aria-expanded', String(open));
}

function choose(id: StudyId, side = 0) {
  chosen[side] = id;
  if (
    !side &&
    studies[id].group !== 'Surfaces' &&
    gpuFilter.getAttribute('aria-pressed') === 'true'
  ) {
    filterRack(false);
  }
  if (narrow.matches && !rack.hidden) {
    rail(false);
    toggle.focus();
  }
  render();
}

gpuFilter.onclick = () => filterRack(gpuFilter.getAttribute('aria-pressed') !== 'true');
filterRack(studies[chosen[0]].group === 'Surfaces');
toggle.onclick = () => rail(rack.hidden);
curtain.onclick = () => {
  rail(false);
  toggle.focus();
};
narrow.onchange = () => rail(!narrow.matches);
rail(!narrow.matches);
nav.onkeydown = (e) => {
  if (!(e.target instanceof Element) || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const boxes = links
    .filter(({ link }) => !link.hidden)
    .map(({ id, link }) => ({ key: id, rect: link.getBoundingClientRect() }));
  const next = nearestInDirection(e.target.getBoundingClientRect(), boxes, [
    0,
    e.key === 'ArrowUp' ? -1 : 1,
  ]);
  links.find(({ id }) => id === next)?.link.focus();
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !curtain.hidden && !document.querySelector('dialog[open]'))
    curtain.click();
});
compare.onclick = () => {
  if (chosen.length === 2) chosen.pop();
  else chosen.push(chosen[0]);
  render();
};

function addStudies(list: HTMLSelectElement) {
  for (const id of studyIds) list.add(new Option(studies[id].name, id));
}

const template = field<HTMLTemplateElement>(document, '#pane');
function newPane(side: number) {
  const fragment = document.importNode(template.content, true);
  const pane = field(fragment, '.bench');
  icons(pane);
  const list = field<HTMLSelectElement>(pane, 'select');
  addStudies(list);
  list.setAttribute('aria-label', side ? 'Comparison study' : 'Primary study');
  list.onchange = () => {
    if (isStudy(list.value)) choose(list.value, side);
  };
  const pick = field(pane, '.pick');
  const reset = field(pane, '.reset');
  const launch = field<HTMLAnchorElement>(pane, '.launch');
  const frame = field<HTMLIFrameElement>(pane, 'iframe');
  const instruction = field(pane, '.instruction');
  pick.onclick = () => {
    const id = chosen[side];
    const draft = shortlist.get(id);
    if (draft !== undefined) {
      drafts.set(id, draft);
      shortlist.delete(id);
    } else shortlist.set(id, drafts.get(id) ?? '');
    render();
  };
  reset.onclick = () => {
    delete pane.dataset.key;
    render();
  };
  stage.append(pane);

  function update(id: StudyId) {
    pick.setAttribute('aria-pressed', String(shortlist.has(id)));
    if (pane.dataset.key === id) return; // Keep the live frame and unsaved edits.
    pane.dataset.key = id;
    const { name, ink, hint, path } = studies[id];
    pane.style.setProperty('--ink', ink);
    list.value = id;
    instruction.textContent = hint;
    frame.title = name + (side ? ' comparison' : '');
    const url = new URL(path, designRoot);
    if (id === 'dock' && side === 1 && chosen[0] === 'dock') url.hash = 'pool';
    launch.href = frame.src = url.href;
    const labels = [
      [pick, `Shortlist ${name}`],
      [reset, `Reset ${name}`],
      [launch, `Open fresh ${name} in a new tab`],
    ] as const;
    for (const [control, text] of labels) {
      control.setAttribute('aria-label', text);
      control.title = text;
    }
  }
  return { pane, update };
}

const panes: ReturnType<typeof newPane>[] = [];
stage.replaceChildren();
function render() {
  history.replaceState(null, '', '#' + chosen.join('+'));
  for (const { id, link } of links) {
    link.setAttribute('aria-current', id === chosen[0] ? 'page' : 'false');
    link.toggleAttribute('data-flag', shortlist.has(id));
  }
  field(document, '#review span').textContent = String(shortlist.size);
  compare.setAttribute('aria-pressed', String(chosen.length === 2));
  if (panes.length > chosen.length) panes.pop()?.pane.remove();
  chosen.forEach((id, side) => {
    panes[side] ??= newPane(side);
    panes[side].update(id);
  });
}
render();

const book = field<HTMLDialogElement>(document, '#book');
const picks = field<HTMLDialogElement>(document, '#picks');
const filter = field<HTMLSelectElement>(book, 'select');
const input = field<HTMLInputElement>(book, 'input');
const copy = field<HTMLButtonElement>(book, '#copy');
const results = field(book, '.results');
addStudies(filter);
for (const dialog of [book, picks]) field(dialog, 'button').onclick = () => dialog.close();

const references = fieldNotes.map(([title, url, keys, learn, tryIt]) => {
  const ids = keys.split(' ').filter(isStudy);
  const words = [title, keys, learn, tryIt, ...ids.map((id) => studies[id].name)]
    .join(' ')
    .toLowerCase();
  return { title, url, ids, learn, tryIt, words };
});
let brief = '';
function search() {
  const query = input.value.toLowerCase().trim();
  const selected = filter.value;
  const list = references.filter(
    ({ ids, words }) => (!isStudy(selected) || ids.includes(selected)) && words.includes(query),
  );
  field(book, '#count').textContent =
    list.length === 1 ? '1 reference' : `${list.length} references`;
  results.innerHTML =
    list
      .map(
        ({ title, url, ids, learn, tryIt }) => `
    <article><h3><a href="${esc(url)}" target="_blank" rel="noreferrer" data-icon="out">${esc(title)}</a></h3>
    <p>${esc(learn)}</p><p>${esc(tryIt)}</p>
    ${ids.map((key) => `<button style="--ink:${studies[key].ink}" data-go="${key}">${esc(studies[key].name)}</button>`).join('')}</article>`,
      )
      .join('') || '<p>No matches. Try a shorter search or choose All studies.</p>';
  icons(results);
  results.scrollTop = 0;
  brief = list
    .map(({ title, url, learn, tryIt }) => `## [${title}](${url})\n${learn}\n${tryIt}`)
    .join('\n\n');
  copy.disabled = !brief;
  copy.textContent = 'Copy brief';
}
field(document, '#references').onclick = () => {
  search();
  book.showModal();
  input.focus();
};
input.oninput = filter.onchange = search;
results.onclick = (e) => {
  const id = e.target instanceof Element && e.target.closest<HTMLElement>('[data-go]')?.dataset.go;
  if (!id || !isStudy(id)) return;
  book.close();
  choose(id);
};
copy.onclick = async () => {
  const text = brief;
  copy.disabled = true;
  try {
    await navigator.clipboard.writeText(text);
    if (text === brief) copy.textContent = 'Copied';
  } catch {
    save(text, 'Reference brief');
    if (text === brief) copy.textContent = 'Downloaded';
  } finally {
    copy.disabled = !brief;
  }
};

function save(text: string, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  link.download = `${name}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
const saveNotes = field<HTMLButtonElement>(picks, '#save');
field(document, '#review').onclick = () => {
  const list = field(picks, '.results');
  list.textContent = shortlist.size ? '' : 'Flag a study to jot down what to keep or change.';
  shortlist.forEach((value, id) => {
    const label = document.createElement('label');
    label.textContent = studies[id].name;
    const note = document.createElement('textarea');
    note.value = value;
    note.placeholder = 'What should survive the next iteration?';
    note.oninput = () => shortlist.set(id, note.value);
    label.append(note);
    list.append(label);
  });
  saveNotes.disabled = !shortlist.size;
  picks.showModal();
};
saveNotes.onclick = () =>
  save(
    Array.from(
      shortlist,
      ([id, note]) => `## ${studies[id].name} (design/${studies[id].path})\n${note}`,
    ).join('\n\n'),
    'Harness shortlist',
  );
