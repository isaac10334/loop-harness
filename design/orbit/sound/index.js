// Orbit's field sampler. The same mono samples feed the relief plot and the speaker.
(() => {
  const materials = {
    enamel: ['Fire enamel', 'Glazed tik, glass rebound', 58],
    sail: ['Sailcloth', 'Woven zip, padded snap', 40],
    copper: ['Verdigris', 'Hollow magnetic catch', 65],
  };
  // [label, Lucide icon, strikes: offset in ms, semitones, strength]
  const cues = {
    dock: ['Dock', 'download', [[0, 5, .6], [65, 0, 1]]],
    separate: ['Separate', 'upload', [[0, 0, .82], [94, 9, .54]]],
    impact: ['Impact', 'zap', [[0, -9, 1.25]]],
    select: ['Select', 'mouse-pointer-2', [[0, 7, .62]]],
    notify: ['Notify', 'bell', [[0, 0, .82], [146, 7, .68]]],
    complete: ['Complete', 'circle-check-big', [[0, 0, .64], [106, 4, .7], [212, 7, .78], [370, 12, .9]]],
    attention: ['Attention', 'triangle-alert', [[0, 5, .82], [103, 5, .82], [316, 0, .92]]],
  };
  // Individual resonator tuning, cadence and answering interval. Voice changes
  // register and articulation without replacing the agent's signature.
  const agents = {
    pip: [469, .86, 7], echo: [396, 1.22, 12], nova: [330, 1.03, 4], atlas: [247, 1.17, -5],
    mira: [352, .94, 9], sol: [422, 1.1, -2], kestrel: [522, .76, 5], forge: [286, .9, -7],
  };
  const voices = { Bright: [1.1, .89], Warm: [.94, 1.1], Soft: [1, 1.24], Low: [.79, 1.12], Even: [1, 1] };
  const rate = 24000, tau = 2 * Math.PI;
  function synth(finish, amount, agent, voice, cue, force) {
    const [root, tempo, answer] = agents[agent];
    const [register, length] = voices[voice] || voices.Even;
    const notes = cues[cue][2], short = cue === 'select', impact = cue === 'impact';
    const pace = tempo * length;
    const tail = (short ? .54 : 1) * length * ({enamel: 256, sail: 162, copper: 335})[finish];
    const duration = Math.ceil(notes.at(-1)[0] * pace + tail);
    const pcm = new Float32Array(duration * rate / 1000);
    let seed = 73;
    // Exponentially damped modes with a short pitch bend. For a noise mode,
    // subtract two low-passes to leave a band of cloth, glaze or ground metal.
    function hit(at, hz, level, decay, bend = 0, noise = false) {
      const first = Math.round(at * rate / 1000);
      const n = Math.min(pcm.length - first, Math.ceil(decay * 6 * rate / 1000));
      const w = tau * Math.min(9300, hz) / rate, upper = 1 - Math.exp(-w), lower = 1 - Math.exp(-w * .35);
      const fall = Math.exp(-1000 / (rate * decay)), settle = Math.exp(-1000 / (rate * 8));
      let phase = 0, lo = 0, hi = 0;
      for (let i = 0; i < n; i++) {
        let sample;
        if (noise) {
          seed = Math.imul(1664525, seed) + 1013904223 | 0;
          const white = seed / 2147483648;
          hi += upper * (white - hi);
          lo += lower * (white - lo);
          sample = hi - lo;
        } else {
          phase += w * (1 + bend);
          bend *= settle;
          sample = Math.sin(phase);
        }
        pcm[first + i] += level * sample * Math.min(1, i / 15, (n - i) / 48);
        level *= fall;
      }
    }
    notes.forEach(([offset, step, accent], index) => {
      const t = offset * pace, f = root * register * 2 ** (step / 12);
      const a = accent, r = f * 2 ** (answer / 12);
      const d = length * (short ? .5 : 1), bright = .45 + force;
      if (finish === 'enamel') {
        hit(t, f * 1.9, a, 30 * d, .06);
        hit(t, f * 3.91, a * .42 * bright, 21 * d);
        hit(t, f * 6.47, a * .23 * bright, 10 * d);
        hit(t, 5800, a * (.4 + amount), 3, 0, true);
        const bounce = t + (38 + 24 * amount) * d;
        hit(bounce, r * 1.89, a * .36, 33 * d);
        hit(bounce, r * 3.8, a * .19, 15 * d);
      } else if (finish === 'sail') {
        const span = (short ? 23 : 68) * (1.28 - .62 * amount);
        for (let j = 0; j < 11; j++) {
          const u = j / 10, v = cue === 'separate' ? 1 - u : u;
          hit(t + span * u, 960 + 3950 * v, a * bright * (.42 + v), 2.6, 0, true);
        }
        const snap = cue === 'separate' ? t : t + span;
        hit(snap, f * .74, a, 14 * d, .58);
        hit(snap, 1200, a * 1.2, 9 * d, 0, true);
        hit(snap + 17 * d, r, a * .45, 11 * d, .2);
      } else {
        const latch = t + 26 * d;
        hit(t, 1800, a * (.48 + amount), 14 * d, 0, true);
        hit(t, f * .67, a * .48, 22 * d, -.48);
        hit(latch, f * .79, a, (76 - 25 * amount) * d, .18);
        hit(latch, f * 1.72, a * .48, 38 * d, .03);
        hit(latch, f * 3.26, a * .28 * bright, 21 * d);
        hit(latch + 6, r * 1.45, a * .37, 41 * d);
      }
      if (impact) hit(t, 114, 1.1, 38, .95);
      // A quiet pitched aftertone binds the three longer signals into a voice.
      if (notes.length > 2 || cue === 'notify') hit(t + 9, index ? f : r, .32, 49 * d, .015);
    });
    let peak = .01;
    for (const v of pcm) peak = Math.max(peak, Math.abs(v));
    const gain = (.24 + .46 * force) * (short ? .69 : impact ? 1.1 : 1) / peak;
    for (let i = 0; i < pcm.length; i++) pcm[i] *= gain;
    return { pcm, duration };
  }

  // A short-time filter bank over the dry signal. Log-spaced ridges run from
  // bass at the near edge to treble at the back, with time along the ruler.
  function relief(pcm) {
    const rows = [], columns = 264;
    for (let j = 0; j < 48; j++) {
      const hz = 94 * 2 ** (j / 7), omega = tau * hz / rate;
      const radius = Math.exp(-Math.PI * (56 + hz * .13) / rate);
      const b = 2 * radius * Math.cos(omega), c = radius * radius;
      const norm = (1 - radius) * 2 * Math.sin(omega) * (hz / 500) ** .17;
      const points = new Float32Array(columns);
      let prev = 0, older = 0, power = 0;
      for (let i = 0; i < pcm.length; i++) {
        const x = pcm[i] + b * prev - c * older;
        older = prev; prev = x;
        power += .015 * (Math.abs(x * norm) - power);
        const k = Math.floor(i * columns / pcm.length);
        points[k] = Math.max(points[k], power);
      }
      rows.push(points);
    }
    return rows;
  }
  function plot(canvas, rows) {
    const g = canvas.getContext('2d');
    const { width: w, height: h } = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    g.scale(dpr, dpr);
    const inset = w * .115;
    for (let j = rows.length - 1; j >= 0; j--) {
      const row = rows[j], depth = j / (rows.length - 1);
      const start = (1 - depth) * inset, floor = h * (.98 - depth * .43);
      const highlight = g.createLinearGradient(0, floor, 0, floor - h * .58);
      highlight.addColorStop(0, `rgba(101,200,188,${.43 + depth * .25})`);
      highlight.addColorStop(.09, '#81f7d0'); highlight.addColorStop(.34, '#fbef9b');
      highlight.addColorStop(.66, '#ff9550'); highlight.addColorStop(1, '#fff0ae');
      g.beginPath(); g.moveTo(start, floor);
      for (let k = 0; k < row.length; k++) {
        const x = start + k * (w - inset) / (row.length - 1);
        g.lineTo(x, floor - (floor - 3) * Math.min(1, Math.log1p(48 * row[k]) / 2.3) * .9);
      }
      g.lineTo(start + w - inset, floor);
      g.fillStyle = '#09252a'; g.fill();
      g.lineWidth = 1.05; g.strokeStyle = highlight; g.stroke();
    }
  }

  const O = window.Orbit;
  function settings() {
    const camera = O.state.local.materials;
    const s = O.state.local.sound ??= { finish: 'enamel', cue: 'dock', volume: 40, force: 64, mute: false, silent: false };
    if (camera && Object.hasOwn(materials, camera.finish) && camera.finish !== s.cameraFinish) s.finish = s.cameraFinish = camera.finish;
    return s;
  }
  function profile() {
    const { selected, people } = O.state;
    const agent = Object.hasOwn(agents, selected) ? selected : 'pip';
    return { agent, voice: people[agent]?.voice ?? 'Even' };
  }
  function sample(s, agent, voice, cue) {
    const amount = O.state.local.materials?.levels?.[s.finish] ?? materials[s.finish][2];
    return synth(s.finish, amount / 100, agent, voice, cue, s.force / 100);
  }
  function makeSource(context, pcm) {
    const buffer = context.createBuffer(1, pcm.length, rate);
    buffer.copyToChannel(pcm, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    return source;
  }

  // Host feedback survives panel changes, but never enables or triggers an audition.
  let enabled = O.cuesEnabled === true, audio, current, revision = 0;
  function closeFeedback() {
    revision++;
    audio?.close().catch(() => {});
    audio = current = null;
  }
  Object.defineProperty(O, 'cuesEnabled', {
    enumerable: true,
    get: () => enabled,
    set(value) {
      enabled = value === true;
      if (!enabled) closeFeedback();
    }
  });
  O.cue = async name => {
    if (!enabled || !['select', 'dock', 'complete', 'notify'].includes(name)) return;
    const s = settings();
    if (s.mute || s.silent || !s.volume) return;
    const ticket = ++revision;
    try {
      audio ??= new AudioContext();
      if (audio.state !== 'running') await audio.resume();
      if (ticket !== revision) return;
      const { agent, voice } = profile();
      const source = makeSource(audio, sample(s, agent, voice, name).pcm);
      const gain = audio.createGain();
      gain.gain.value = s.volume / 100;
      source.connect(gain).connect(audio.destination);
      source.onended = () => {
        source.disconnect(); gain.disconnect();
        if (current === source) current = null;
      };
      current?.stop();
      source.start();
      current = source;
    } catch {
      if (ticket === revision) closeFeedback();
    }
  };

  O.register('sound', root => {
    const s = settings();
    let agent, voice, wave, rows, context, bus, playing, sweep, serial = 0;
    const abort = new AbortController();
    const on = (node, type, fn) => node.addEventListener(type, fn, { signal: abort.signal });
    const $ = q => root.querySelector(q), all = q => [...root.querySelectorAll(q)];
    root.innerHTML = `<section class="osd-studio" aria-label="Cue sampler">
      <div class="osd-desk">
        <div class="osd-head">
          <div class="osd-samples" role="group" aria-label="Sound material">
            ${Object.entries(materials).map(([id, [name]]) => `<button data-material="${id}"><i></i>${name}</button>`).join('')}
          </div>
          <label class="osd-force">Force <input type="range" aria-label="Strike force" value="${s.force}" min="0" max="100"><output></output></label>
          <button class="osd-hear">${O.icon('play', 16)}Audition</button>
        </div>
        <div class="osd-monitor">
          <div class="osd-crt">
            <div class="osd-caption"><strong></strong><span></span><b></b></div>
            <div class="osd-plot"><canvas aria-hidden="true"></canvas><i></i></div>
            <div class="osd-ruler" aria-hidden="true"></div>
            <div class="osd-status"><span></span><output role="status"></output></div>
          </div>
          <div class="osd-output">
            <label class="osd-gain"><span>Volume <output></output></span>
              <span class="osd-dial"><i></i><input type="range" aria-label="Volume" min="0" max="100" value="${s.volume}"></span>
            </label>
            <div class="osd-modes"><button class="osd-mute" title="Mute output without changing volume">Mute</button><button class="osd-silent" title="Close audio and use visual cues only">Silent</button></div>
          </div>
        </div>
        <div class="osd-keys" role="group" aria-label="Play a cue">
          ${Object.entries(cues).map(([id, [name, icon]], i) => `<button data-cue="${id}" aria-keyshortcuts="${i+1}"><kbd aria-hidden="true">${i+1}</kbd>${O.icon(icon, 23)}${name}</button>`).join('')}
        </div>
        <div class="osd-agents" role="group" aria-label="Agent sound identity">
          ${Object.keys(agents).map(id => `<button data-player="${id}"><i></i><span></span></button>`).join('')}
        </div>
      </div>
    </section>`;
    const gain = $('.osd-gain input'), knob = $('.osd-dial'), force = $('.osd-force input');
    const canvas = $('.osd-plot canvas'), caption = $('.osd-caption'), status = $('.osd-status output');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const press = (el, value) => el.setAttribute('aria-pressed', value);
    const level = () => s.volume / 100;
    const mode = () => s.silent ? 'Silent · visual only' : s.mute ? 'Muted' : !s.volume ? 'Volume at zero' : 'Ready';
    function stop(close = false) {
      serial++;
      sweep?.cancel();
      if (playing) {
        const { source, envelope } = playing, now = context.currentTime;
        envelope.gain.setTargetAtTime(0, now, .002);
        source.stop(now + .012);
        playing = null;
      }
      if (close && context) {
        context.close().catch(() => {});
        context = bus = null;
      }
    }
    function output() {
      knob.style.setProperty('--osd-turn', `${s.volume * 2.8 - 140}deg`);
      $('.osd-gain output').textContent = `${s.volume}%`;
      gain.setAttribute('aria-valuetext', `${s.volume} percent`);
      press($('.osd-mute'), s.mute); press($('.osd-silent'), s.silent);
      $('.osd-mute').disabled = s.silent;
      if (s.mute || s.silent || !s.volume) {
        stop(s.silent);
        closeFeedback();
      }
      if (bus) bus.gain.setTargetAtTime(s.mute ? 0 : level(), context.currentTime, .006);
      status.textContent = mode();
    }
    function render() {
      stop();
      const [name, character] = materials[s.finish];
      wave = sample(s, agent, voice, s.cue);
      rows = relief(wave.pcm);
      for (const b of all('[data-material]')) press(b, b.dataset.material === s.finish);
      for (const b of all('[data-cue]')) press(b, b.dataset.cue === s.cue);
      for (const b of all('[data-player]')) press(b, b.dataset.player === agent);
      $('.osd-force output').textContent = `${s.force}%`;
      caption.querySelector('strong').textContent = cues[s.cue][0];
      caption.querySelector('span').textContent = character;
      caption.querySelector('b').textContent = `${wave.duration} ms`;
      $('.osd-ruler').innerHTML = [0, .25, .5, .75, 1].map(k => `<span>${Math.round(k * wave.duration)}</span>`).join('');
      $('.osd-status span').textContent = `${O.name(agent)} · ${voice}`;
      $('.osd-hear').title = `Audition ${O.name(agent)} · ${name} · ${cues[s.cue][0]}`;
      status.textContent = mode();
      plot(canvas, rows);
    }
    async function audition() {
      stop();
      const ticket = serial;
      const message = `${cues[s.cue][0]} · ${mode()}`;
      const trace = () => {
        if (!reduced.matches) sweep = $('.osd-plot i').animate([{transform:'translateX(0)'}, {transform:'translateX(100%)'}], {duration:wave.duration});
      };
      if (s.mute || s.silent || !s.volume) {
        status.textContent = message; trace(); return;
      }
      try {
        if (!context) {
          context = new AudioContext();
          bus = context.createGain(); bus.gain.value = level(); bus.connect(context.destination);
        }
        if (context.state !== 'running') await context.resume();
        if (ticket !== serial) return;
        const source = makeSource(context, wave.pcm), envelope = context.createGain();
        source.connect(envelope).connect(bus);
        source.onended = () => {
          source.disconnect(); envelope.disconnect();
          if (ticket === serial) { playing = null; status.textContent = mode(); }
        };
        playing = { source, envelope };
        source.start(); trace(); status.textContent = `Playing ${cues[s.cue][0]}`;
      } catch {
        if (ticket !== serial) return;
        stop(true); trace(); status.textContent = 'Audio unavailable';
      }
    }
    function fire(cue) {
      if (s.cue !== cue) { s.cue = cue; render(); }
      audition();
    }
    on($('.osd-hear'), 'click', audition);
    on($('.osd-mute'), 'click', () => { s.mute = !s.mute; output(); });
    on($('.osd-silent'), 'click', () => { s.silent = !s.silent; output(); });
    on(force, 'input', () => { s.force = +force.value; render(); });
    on(gain, 'input', () => { s.volume = +gain.value; output(); });
    let drag;
    on(gain, 'pointerdown', e => {
      if (e.button || !e.isPrimary) return;
      e.preventDefault(); gain.focus({preventScroll:true}); gain.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, level: s.volume, id: e.pointerId };
    });
    on(gain, 'pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      gain.value = drag.level + (e.clientX - drag.x + drag.y - e.clientY) * .72;
      s.volume = +gain.value; output();
    });
    on(gain, 'lostpointercapture', () => { drag = null; });
    knob.title = 'Drag up or right to raise volume, or use the arrow keys';
    for (const b of all('[data-material]')) on(b, 'click', () => { s.finish = b.dataset.material; render(); });
    for (const b of all('[data-cue]')) on(b, 'click', () => fire(b.dataset.cue));
    for (const b of all('[data-player]')) on(b, 'click', () => { O.state.selected = b.dataset.player; O.emit('people'); });
    on(root, 'keydown', e => {
      if (!/^[1-7]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.matches('input')) return;
      e.preventDefault(); fire(Object.keys(cues)[+e.key - 1]);
    });
    function update(reason) {
      if (reason && reason !== 'people') return;
      ({ agent, voice } = profile());
      for (const b of all('[data-player]')) {
        const id = b.dataset.player;
        b.querySelector('i').innerHTML = O.avatar(id, 40);
        b.querySelector('span').textContent = O.name(id);
        b.title = `${O.name(id)} · ${O.state.people[id].voice}`;
      }
      render();
    }
    update(); output();
    const observer = new ResizeObserver(() => plot(canvas, rows));
    observer.observe(canvas);
    return { update, destroy() { abort.abort(); observer.disconnect(); stop(true); } };
  });
})();
