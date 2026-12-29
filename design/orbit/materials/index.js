window.Orbit.register('materials', root => {
  if (!window.setDockFinish) {
    root.innerHTML = `<section class="mt-themes">
      <h2>Magnetic Dock</h2>
      <p>Try finishes on the live panels in Orbit or Instrument Lab. Each opens a separate desk.</p>
      <a href="console.html#materials" target="_blank" rel="noopener">Open Orbit themes ↗</a>
      <a href="../lab/dock/index.html#sand" target="_blank" rel="noopener">Try Sand in Instrument Lab ↗</a>
    </section>`;
    return;
  }

  // Separate forms keep arrow-key navigation local when this panel is duplicated.
  root.innerHTML = `<form class="mt-themes">
    <fieldset><legend>Dock finish</legend>
      ${Object.entries(window.dockThemes).map(([id, theme]) => `
        <label>
          <i class="swatch" data-look="${id}"></i>
          <span>${theme.name}<small>${theme.description}</small></span>
          <input type="radio" name="finish" value="${id}">
        </label>`).join('')}
    </fieldset>
  </form>`;
  const form = root.querySelector('form');
  const sync = () => { form.elements.finish.value = document.documentElement.dataset.finish; };
  form.onchange = () => window.setDockFinish(form.elements.finish.value);
  window.addEventListener('dockfinishchange', sync);
  sync();
  return { destroy: () => window.removeEventListener('dockfinishchange', sync) };
});
