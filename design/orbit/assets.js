(() => {
  const O = window.Orbit;
  const root = document.getElementById('or-assets');
  const compact = matchMedia('(max-width: 640px), (max-height: 580px)');
  const scenes = ['original', 'amber', 'glacier'];
  const bars = Array.from({length: 31}, (_, i) =>
    '<i style="height:' + (12 + 73 * Math.abs(Math.sin(i * 1.8) * Math.sin(i * .34))) + '%"></i>'
  ).join('');
  const items = [
    ['original', 'Lakeshore', 'Open original scene'],
    ['amber', 'Amber', 'Compare Amber with the original'],
    ['glacier', 'Glacier', 'Compare Glacier with the original'],
    ['bodies', 'Characters', 'Browse agent bodies'],
    ['materials', 'Finishes', 'Inspect materials'],
    ['sound', 'Audio cues', 'Open sound cues'],
    ['icons', 'Glyphs', 'Browse icons'],
  ];
  root.innerHTML = `
    <div class="oa-header">
      <button type="button" aria-controls="oa-browser" id="oa-toggle">${O.icon('chevron-down',14)} Assets <span>${items.length}</span></button>
      <div class="oa-filters" role="group" aria-label="Filter assets">
        <button aria-pressed="true">All</button><button aria-pressed="false">Scenes</button><button aria-pressed="false">Studio kit</button>
      </div>
    </div>
    <div id="oa-browser">${items.map(([id, label, title]) =>
      `<button data-asset="${id}" title="${title}" aria-label="${title}">
        <span aria-hidden="true"></span>${label}</button>`).join('')}
    </div>`;
  const drawer = root.querySelector('#oa-browser');
  const toggle = root.querySelector('#oa-toggle');
  const filters = root.querySelector('.oa-filters');
  const entries = [...drawer.children];
  function populate() {
    const previews = {
      bodies: () => O.avatar('atlas', 30) + O.avatar('pip', 30),
      materials: () => '<i></i><i></i><i></i>',
      sound: () => bars,
      icons: () => ['scene', 'sparkles', 'headphones'].map(key => O.icon(key, 15)).join(''),
    };
    for (const entry of entries) {
      const key = entry.dataset.asset;
      entry.firstElementChild.innerHTML = scenes.includes(key) ? O.scene(key) : previews[key]();
    }
  }
  function expand(open) {
    if (open && !entries[0].firstElementChild.childElementCount) populate();
    toggle.setAttribute('aria-expanded', String(open));
    drawer.hidden = filters.hidden = !open;
  }
  toggle.onclick = () => expand(drawer.hidden);
  compact.onchange = () => expand(!compact.matches);
  expand(!compact.matches);

  [...filters.children].forEach((filter, index) => {
    filter.onclick = () => {
      for (const button of filters.children) button.setAttribute('aria-pressed', String(button === filter));
      for (const entry of entries) {
        const scene = scenes.includes(entry.dataset.asset);
        entry.hidden = index === 1 ? !scene : index === 2 && scene;
      }
      drawer.scrollLeft = 0;
    };
  });
  drawer.onclick = event => {
    const key = event.target.closest('button')?.dataset.asset;
    if (!key) return;
    if (scenes.includes(key)) O.openScene(key);
    else O.open(key);
    if (compact.matches) {
      expand(false);
      document.getElementById('work').focus({preventScroll:true});
    }
  };
  drawer.onkeydown = event => {
    const visible = entries.filter(entry => !entry.hidden);
    const current = visible.indexOf(event.target);
    const next = {ArrowLeft:current-1, ArrowRight:current+1, Home:0, End:visible.length-1}[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    visible[next]?.focus();
  };
})();
