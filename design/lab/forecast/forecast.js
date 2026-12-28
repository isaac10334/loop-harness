const byId = id => document.getElementById(id);
const landscape = byId('landscape');
const scene = nightline(landscape, byId('weather'), byId('stage'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const instrument = byId('instrument');
// Create just the requested offline demo. Closing releases its audio and timers
// while the train, comparison and preference stay exactly where they were.
for (const button of document.querySelectorAll('[data-demo]')) {
  button.onclick = () => {
    const frame = document.createElement('iframe');
    frame.title = button.textContent;
    frame.src = `../${button.dataset.demo}/index.html`;
    byId('instrument-title').textContent = frame.title;
    instrument.append(frame);
    instrument.showModal();
    scene.setWeather(weather, true);
    instrument.onclose = () => {
      frame.remove();
      scene.setWeather(weather, paused);
    };
  };
}
const climate = document.querySelectorAll('[data-weather]');
const previews = document.querySelectorAll('[data-view]');
const versions = {
  original: { name: 'Original', detail: 'Blue paint and warm window light.' },
  mira: { name: 'Mira', detail: 'Mira repainted the cars in signal gold.' },
  ren: { name: 'Ren', detail: 'Ren added ice-blue running lights.' }
};
let weather = 'rain';
let paused = reduced.matches;
let preview = 'original';

function describe() {
  landscape.setAttribute('aria-label', `A commuter train crossing the city at dusk. ${weather === 'clear' ? 'Clear skies' : weather === 'snow' ? 'Snow' : 'Rain'}. ${versions[preview].detail}`);
}
function updateWeather() {
  scene.setWeather(weather, paused);
  climate.forEach(button => button.setAttribute('aria-pressed', button.dataset.weather === weather));
  const motion = byId('motion');
  motion.disabled = weather === 'clear';
  motion.title = motion.disabled ? 'Clear skies are still' : paused ? 'Play weather' : 'Pause weather';
  motion.setAttribute('aria-label', motion.title);
  motion.querySelector('use').setAttribute('href', paused ? '#play' : '#pause');
  describe();
}
climate.forEach(button => button.onclick = () => {
  weather = button.dataset.weather;
  updateWeather();
});
byId('motion').onclick = () => {
  paused = !paused;
  updateWeather();
};
reduced.onchange = () => {
  paused = reduced.matches;
  updateWeather();
};
updateWeather();

function show(view) {
  preview = view;
  scene.preview(view);
  previews.forEach(button => button.setAttribute('aria-pressed', button.dataset.view === view));
  byId('change').textContent = versions[view].detail;
  byId('prefer').disabled = view === 'original';
  byId('prefer').textContent = view === 'original' ? 'Pick a fix' : `Prefer ${versions[view].name}`;
  describe();
}
function step(panel, title, focus) {
  document.querySelectorAll('.work').forEach(work => work.hidden = work.id !== panel);
  byId('step').textContent = title;
  byId('reset').disabled = panel === 'brief';
  focus.focus({ preventScroll: true });
}
function compare(view) {
  show(view);
  step('compare', 'Compare', document.querySelector(`[data-view="${view}"]`));
}
previews.forEach((button, i) => {
  button.onclick = () => show(button.dataset.view);
  button.onkeydown = event => {
    const dir = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    event.preventDefault();
    const next = previews[(i + dir + previews.length) % previews.length];
    next.focus();
    show(next.dataset.view);
  };
});
function decide(view) {
  const decision = byId('decision');
  decision.textContent = view === 'original' ? 'Neither fix works. The brief stays open.' : `You preferred ${versions[view].name}’s version.`;
  byId('revisit').onclick = () => compare(view);
  show('original');
  decision.tabIndex = -1;
  step('receipt', 'Feedback', decision);
}
byId('send-brief').onclick = () => compare('mira');
byId('neither').onclick = () => decide('original');
byId('prefer').onclick = () => decide(preview);
byId('reset').onclick = () => {
  show('original');
  step('brief', 'Brief', byId('send-brief'));
};
