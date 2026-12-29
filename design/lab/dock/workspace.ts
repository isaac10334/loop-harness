import { $, clamp } from './context';
import { isStudy, studies, studyIds, studyUrl, type StudyId } from '../studies';

// append() navigates an iframe again, destroying a live child desk on every split.
export function dockMove(host: HTMLElement, node: HTMLElement) {
  if (host.moveBefore && node.isConnected && host.isConnected) host.moveBefore(node, null);
  else host.append(node);
}

function catalogGroups(names: Record<string, string>, host: DockHost | undefined, level: number) {
  const instruments = Object.keys(names);
  const groups: Record<string, string[]> = host ? { Plan: instruments } : {};
  const frames = new Set<StudyId>();
  if (!host || host.studies) {
    groups.Surfaces = [];
    groups.Studies = [];
    for (const id of studyIds) {
      if (id === 'dock' && level >= 2) continue;
      if (Object.hasOwn(names, id) || document.getElementById(id)) continue;
      const study = studies[id];
      names[id] = !host && id === 'dock' ? 'Sub-dock' : study.name;
      groups[study.group].push(id);
      frames.add(id);
      paths[id] ??= paths.arrange;
      const section = document.createElement('section');
      section.id = id;
      section.className = 'subsurface';
      $('rack').append(section);
    }
  }
  if (!host) groups.Sound = instruments;
  return { groups, isFrame: (key: string): key is StudyId => isStudy(key) && frames.has(key) };
}

function connectSkin(nested: boolean, local: Workspace['local'], host?: DockHost) {
  const root = document.documentElement;
  const inset = $('inset');
  const margins = new Map<string, number>();
  const finish = () => root.dataset.finish || 'liquid';
  let parentSkin = { material: finish(), inset: 6 };
  let follow = nested;

  function skin(frame: Element | null) {
    if (!(frame instanceof HTMLIFrameElement) || !frame.parentElement) return;
    const material = local.get(frame.parentElement.id) ?? finish();
    frame.contentWindow?.postMessage(
      { type: 'dock-skin', material, inset: inset.valueAsNumber },
      '*',
    );
  }

  function sync() {
    const fallback = follow
      ? parentSkin.inset
      : (host?.inset ?? window.dockThemes[finish()]?.inset ?? 6);
    inset.valueAsNumber = margins.get(finish()) ?? fallback;
    if (inset.nextElementSibling) inset.nextElementSibling.textContent = inset.value + ' px';
    root.style.setProperty('--panel-inset', inset.value + 'px');
    document.querySelectorAll('.subsurface iframe').forEach(skin);
  }

  function restore(saved?: Map<string, number>) {
    margins.clear();
    saved?.forEach((value, key) => margins.set(key, value));
    sync();
  }

  inset.oninput = () => {
    margins.set(finish(), inset.valueAsNumber);
    if (nested) $('inherit').hidden = false;
    sync();
  };
  addEventListener('dockfinishchange', sync);
  if (nested) {
    root.dataset.nested = '';
    $('surfaces').addEventListener(
      'click',
      (event) => {
        if (event.target instanceof Element && event.target.closest('[data-material]')) {
          follow = false;
          $('inherit').hidden = false;
        }
      },
      true,
    );
    $('inherit').onclick = () => {
      follow = true;
      $('inherit').hidden = true;
      margins.clear();
      setDockFinish(parentSkin.material);
      sync();
    };
    addEventListener('message', ({ source, data }) => {
      if (source !== parent || parent === window || data?.type !== 'dock-skin') return;
      const { material, inset } = data;
      if (typeof material !== 'string' || !Object.hasOwn(window.dockThemes, material)) return;
      if (!Number.isFinite(inset) || inset < 0 || inset > 22) return;
      parentSkin = { material, inset };
      if (follow) {
        setDockFinish(material);
        sync();
      }
    });
  }
  sync();
  return { skin, margins, restore };
}

export function dockWorkspace(
  names: Record<string, string>,
  open: (key: string) => void,
  host?: DockHost,
): Workspace {
  const query = new URLSearchParams(location.search);
  const level = host ? 0 : clamp(Math.trunc(Number(query.get('level'))) || 0, 0, 2);
  const designRoot = new URL(host ? '../' : '../../', document.baseURI);
  const nested = level > 0;
  const rack = $('rack');
  const catalog = $('catalog');
  const { groups, isFrame } = catalogGroups(names, host, level);
  const local = new Map<string, string>();
  const { skin, margins, restore } = connectSkin(nested, local, host);
  const glyph = (key: string) => (host && !isFrame(key) ? host.icon(key) : icon(key));

  function button(key: string) {
    const ink = isFrame(key) ? studies[key].ink : 'var(--dock-accent)';
    const mark = isFrame(key) ? plate(key) : glyph(key);
    return `<ui-button><button data-instrument="${key}" style="--ink:${ink}" title="Open ${names[key]}">${mark}${names[key]}</button></ui-button>`;
  }
  $('catalog-items').innerHTML = Object.entries(groups)
    .map(([label, keys]) => `<h3>${label}</h3><div>${keys.map(button).join('')}</div>`)
    .join('');
  catalog.onclick = (event) => {
    const item = event.target instanceof Element && event.target.closest('button');
    if (item && item.dataset.instrument) {
      catalog.hidePopover();
      open(item.dataset.instrument);
    }
  };
  catalog.addEventListener('beforetoggle', () => {
    const rect = $('instruments').getBoundingClientRect();
    catalog.style.top = rect.bottom + 8 + 'px';
    catalog.style.left = clamp(rect.left - 100, 8, innerWidth - 420) + 'px';
  });

  function attach(panel: HTMLElement, key: string) {
    const surface = $(key);
    const material = local.get(key);
    if (material) panel.dataset.finish = material;
    else delete panel.dataset.finish;
    if (!isFrame(key)) return host?.attach(surface, key);
    if (surface.firstElementChild) return skin(surface.firstElementChild);
    const frame = document.createElement('iframe');
    frame.title = names[key];
    frame.onload = () => skin(frame);
    frame.src = studyUrl(key, designRoot, level);
    surface.append(frame);
  }

  function park(keys: Set<string>) {
    for (const key of Object.keys(names)) {
      const node = $(key);
      const present = keys.has(key);
      if (isFrame(key) && !present) node.replaceChildren();
      if (node.parentElement !== rack) dockMove(rack, node);
      const item = catalog.querySelector(`[data-instrument="${key}"]`);
      if (!(item instanceof HTMLButtonElement)) continue;
      item.toggleAttribute('data-present', present);
      item.title = present ? 'Show ' + names[key] : 'Open or drag ' + names[key] + ' into place';
    }
  }

  return {
    attach,
    park,
    local,
    nested,
    glyph,
    margins,
    restore,
    description: (key) => (isFrame(key) ? studies[key].label : names[key]),
    lab: query.has('lab'),
  };
}
