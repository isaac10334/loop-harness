const el = id => document.getElementById(id);
const canvas = el('water');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const palettes = {
  lagoon: ['64f4ef','187bb4','131d52','29dbac','ff657d','ffdc7c'],
  sorbet: ['ffc881','c34985','37154f','ee87aa','ff8059','fff0a5'],
  lunar:  ['9269eb','2b317b','0c0a31','48c6ee','be72ff','70ffda']
};
const buttons = document.querySelectorAll('[data-palette]');
const data = Array.from({length:16}, () => [0,0,0,0]);
let engine, raf, last, time, count, pico, gesture, phase, visible = true;
let paused = reduced.matches;

function draw() {
  if (!engine || document.hidden || !visible) return;
  const cols = el('pixels').valueAsNumber;
  data[0] = [time,cols,cols/2,count];
  data[1] = [...pico,0];
  engine.draw(data);
}
function tick(now) {
  if (now-last >= 40) {
    time += Math.min(.1, (now-last)/1000);
    last = now;
    draw();
  }
  if (engine && !paused && !document.hidden && visible) raf = requestAnimationFrame(tick);
}
function playback() {
  cancelAnimationFrame(raf);
  el('play').querySelector('span').textContent = paused ? 'Play' : 'Pause';
  el('play').querySelector('path').setAttribute('d',paused ? 'M6 4 19 12 6 20Z' : 'M8 5v14m8-14v14');
  last = performance.now();
  draw();
  if (engine && !paused && !document.hidden && visible) raf = requestAnimationFrame(tick);
}
function resolution() {
  const cols = el('pixels').valueAsNumber;
  const label = `${cols} × ${cols/2}`;
  el('resolution').textContent = label;
  el('pixels').setAttribute('aria-valuetext', label);
  // Render at the selected resolution rather than shading every screen pixel.
  canvas.style.width = `${cols}px`;
  canvas.style.height = `${cols/2}px`;
  canvas.style.transform = `scale(${el('display').getBoundingClientRect().width/cols})`;
  draw();
}
function palette(name) {
  buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.palette === name));
  palettes[name].forEach((hex,i) => {
    data[i+2] = [...hex.match(/../g).map(v => parseInt(v,16)/255), 1];
  });
  draw();
}
function census() {
  el('count').textContent = `${count} / 8`;
  el('count').style.setProperty('--used',`${count*12.5}%`);
}
const clamp = (x,min,max) => Math.min(max, Math.max(min,x));
// Opt-in, short resonant plastic clicks; no samples or persistent audio graph.
const sound = document.createElement('button');
sound.id = 'reef-sound';
sound.setAttribute('aria-label','Reef sound');
sound.setAttribute('aria-pressed','false');
sound.title = 'Reef sound';
sound.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l6-5v16l-6-5H3z"/><path d="M17 9l5 6m-5 0 5-6"/></svg>';
let audio;
function clickTone(hz, duration = .05) {
  if (!audio) return;
  const t = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.setValueAtTime(hz,t);
  oscillator.frequency.exponentialRampToValueAtTime(hz * .64,t+duration);
  gain.gain.setValueAtTime(.045,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(t);
  oscillator.stop(t+duration);
}
function silence() {
  audio?.close();
  audio = null;
  sound.setAttribute('aria-pressed','false');
  sound.querySelector('path:last-child').setAttribute('d','M17 9l5 6m-5 0 5-6');
}
sound.onclick = () => {
  if (audio) return silence();
  audio = new AudioContext();
  sound.setAttribute('aria-pressed','true');
  sound.querySelector('path:last-child').setAttribute('d','M16 9q3 3 0 6m3-9q6 6 0 12');
  clickTone(880,.13);
};
window.addEventListener('pagehide',silence);
document.querySelector('fieldset').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (button && button.id !== 'hatch') clickTone(button.dataset.palette ? 570 : 390);
});
function hatch(x,y) {
  // Release beside Pico rather than burying a new jelly behind its face.
  if (Math.abs(x-pico[0]) < 25 && Math.abs(y-pico[1]) < 19) x = pico[0] + (x<100 ? 38 : -38);
  // Eight voices: the ninth release takes the oldest one's place.
  if (count === 8) { data.copyWithin(8,9); count--; }
  const jelly = [clamp(x,8,192),clamp(y,10,78),time,((x+y)%29)/29];
  data[8+count++] = jelly;
  clickTone(1050-jelly[1]*6,.18);
  if (!reduced.matches && document.activeElement?.matches(':focus-visible') !== true) {
    const splash = document.createElement('i');
    splash.className = 'reef-splash';
    splash.style.left = `${jelly[0]/2}%`;
    splash.style.top = `${jelly[1]}%`;
    el('display').append(splash);
    splash.animate([{transform:'scale(.3)'},{transform:'scale(1.4)',opacity:0}],
      {duration:310,easing:'ease-out'}).onfinish = () => splash.remove();
  }
  census();
  draw();
}
function guide(x,y) {
  pico = [clamp(x,25,166),clamp(y,19,64),time];
  draw();
}
function reset() {
  phase = 0;
  time = 0;
  pico = [96,47,-2];
  data[8] = [42,39,-3,.21];
  data[9] = [156,49,-5,.84];
  count = 2;
  census();
  el('pixels').value = 200;
  resolution();
  palette('lagoon');
}

function coords(e) {
  const rect = canvas.getBoundingClientRect();
  return [(e.clientX-rect.left)*200/rect.width,(e.clientY-rect.top)*100/rect.height];
}
canvas.onpointerdown = e => {
  if (e.button !== 0 || gesture) return;
  canvas.setPointerCapture(e.pointerId);
  gesture = { id:e.pointerId, x:e.clientX, y:e.clientY, dragging:false };
};
canvas.onpointermove = e => {
  if (gesture?.id !== e.pointerId) return;
  if (Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y) > 4) gesture.dragging = true;
  if (gesture.dragging) guide(...coords(e));
};
canvas.onpointerup = e => {
  if (gesture?.id !== e.pointerId) return;
  if (!gesture.dragging) hatch(...coords(e));
  gesture = null;
};
canvas.onlostpointercapture = () => gesture = null;
canvas.onkeydown = e => {
  const [x,y] = pico;
  const moves = { ArrowUp:[x,y-4], ArrowDown:[x,y+4], ArrowLeft:[x-4,y], ArrowRight:[x+4,y] };
  if (Object.hasOwn(moves,e.key)) guide(...moves[e.key]);
  else if (e.key === ' ' || e.key === 'Enter') el('hatch').click();
  else return;
  e.preventDefault();
};
for (const b of buttons) {
  const [a,bg,,,c] = palettes[b.dataset.palette];
  b.style.cssText = `--a:#${a};--b:#${bg};--c:#${c}`;
  b.onclick = () => palette(b.dataset.palette);
}
el('pixels').oninput = resolution;
el('reset').onclick = reset;
el('play').onclick = () => { paused = !paused; playback(); };
el('hatch').onclick = () => {
  hatch(pico[0]+Math.cos(phase)*44,pico[1]+Math.sin(phase)*27);
  phase += 2.4;
};
reduced.onchange = () => { paused = reduced.matches; playback(); };
document.addEventListener('visibilitychange',playback);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; playback(); }).observe(el('display'));
new ResizeObserver(resolution).observe(el('display'));

function fallback(error) {
  cancelAnimationFrame(raf);
  engine = null;
  silence();
  sound.remove();
  document.documentElement.dataset.renderer = 'fallback';
  document.querySelector('fieldset').disabled = true;
  canvas.tabIndex = -1;
  el('renderer').textContent = 'Static fallback';
  el('hint').textContent = 'Still illustration. WebGPU renderer unavailable.';
  el('count').hidden = true;
  if (error) console.warn('Pocket Reef:',error.message);
}
async function start() {
  reset();
  if (!window.createFinish || !navigator.gpu) return fallback();
  try {
    engine = await window.createFinish(canvas,waterShader,{onResize:draw,onError:fallback});
    canvas.tabIndex = 0;
    if (window.AudioContext) el('count').before(sound);
    document.querySelector('fieldset').disabled = false;
    document.documentElement.dataset.renderer = 'gpu';
    el('renderer').textContent = 'VGPU / WebGPU';
    playback();
  } catch (error) { fallback(error); }
}
start();
