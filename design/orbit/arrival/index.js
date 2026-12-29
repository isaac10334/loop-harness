(() => {
  // Nightline owns document-level weather listeners. Give it a disposable document.
  const artwork = new URL('../../lab/forecast/nightline.js', document.currentScript.src);
  window.OrbitArrival = (root, launch) => {
    const O = window.Orbit;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const narrow = matchMedia('(max-width:820px)');
    const stop = new AbortController();
    const listen = (node, name, fn) => node.addEventListener(name, fn, {signal:stop.signal});
    let paused = motion.matches, weather = 'rain', scene;
    const intro = document.createElement('section');
    intro.className = 'arrival';
    intro.setAttribute('aria-label', 'Forecast introduction');
    intro.innerHTML = `<div class="arrival-trip">
      <iframe class="arrival-view" title="A commuter train crossing the city at dusk" tabindex="-1"></iframe>
      <div class="arrival-sky">
        <div class="arrival-weather" role="group" aria-label="Weather outside the train">
          ${[['clear','sun','Clear'],['rain','cloud-rain','Rain'],['snow','snowflake','Snow']].map(([key,icon,label]) =>
            `<button type="button" data-sky="${key}" aria-label="${label}" title="${label}">${O.icon(icon,18)}<span>${label}</span></button>`).join('')}
          <button type="button" data-precip></button>
        </div>
        <h1>Loop Harness</h1>
      </div>
      <div class="arrival-brief">
        <h2>Next stop, Lakeshore.</h2>
        <p>Players lose sight of the tower at the first bend in the causeway. Brief your team from the train or pick up the same work at your desk.</p>
        <div class="arrival-actions">
          <button type="button" data-arrival-launch>${O.icon('monitor',20)}Open desktop</button>
          <button type="button" data-arrival-phone>${O.icon('smartphone',18)}Use phone</button>
        </div>
        <small>Offline simulation</small>
      </div>
    </div>
    <div class="arrival-device">
      <div class="orbit-panel" data-panel="mobile"></div>
      <button type="button" data-return>${O.icon('arrow-left',17)}Back to train</button>
    </div>`;
    const $ = selector => intro.querySelector(selector);
    const frame = $('iframe');
    const toggle = $('[data-precip]');
    function refresh() {
      scene?.setWeather(weather, paused || (narrow.matches && intro.classList.contains('arrival-connected')));
      for (const button of intro.querySelectorAll('[data-sky]')) {
        button.setAttribute('aria-pressed', String(button.dataset.sky === weather));
      }
      toggle.disabled = weather === 'clear';
      toggle.title = paused ? 'Play weather' : 'Pause weather';
      toggle.setAttribute('aria-label', toggle.title);
      toggle.innerHTML = O.icon(paused ? 'play' : 'pause', 17);
    }
    listen(frame, 'load', () => {
      const w = frame.contentWindow;
      const doc = frame.contentDocument;
      scene = w.nightline(...doc.querySelectorAll('canvas, div'));
      refresh();
    });
    frame.srcdoc = `<!doctype html><style>body{margin:0}canvas{position:absolute;inset:0;width:100%;height:100%}div{position:absolute;top:30%;height:35%}</style>
      <canvas></canvas><canvas></canvas><div></div><script src="${O.esc(artwork.href)}"></script>`;
    root.append(intro);
    const phone = O.panels.get('mobile')($('.orbit-panel'), O);
    listen(motion, 'change', () => { paused = motion.matches; refresh(); });
    listen(toggle, 'click', () => { paused = !paused; refresh(); });
    for (const button of intro.querySelectorAll('[data-sky]')) {
      listen(button, 'click', () => { weather = button.dataset.sky; refresh(); });
    }
    listen($('[data-arrival-launch]'), 'click', () => launch());
    listen(narrow, 'change', refresh);
    listen($('[data-arrival-phone]'), 'click', () => {
      intro.classList.add('arrival-connected');
      refresh();
      $('[data-return]').focus();
    });
    listen($('[data-return]'), 'click', () => {
      intro.classList.remove('arrival-connected');
      refresh();
      $('[data-arrival-phone]').focus();
    });
    refresh();
    function dispose() {
      if (stop.signal.aborted) return;
      stop.abort();
      phone?.destroy?.();
      scene = null;
      intro.remove();
    }
    dispose.update = reason => { if (!stop.signal.aborted) phone?.update?.(reason); };
    return dispose;
  };
})();
