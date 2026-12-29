(() => {
  const O = window.Orbit;
  const personalities = {
    Playful: ['#ffac82', 'M5 15Q3 2 14 8L20 3L26 8Q37 2 35 15Q43 22 34 29Q28 40 20 35Q12 40 6 29Q-3 22 5 15', 'M10 20q3-6 6 0m8-1 6-2m-15 8q6 9 10-1Z', 'Ooh!'],
    Inventive: ['#f2ca73', 'M20 1L25 11L37 6L33 18L40 24L29 28L26 39L17 33L6 37L8 26L0 19L11 14L10 4Z', 'M14 17v3m11-4v3m-10 6q7 5 12-2', 'A twist!'],
    Attentive: ['#a4dfc5', 'M19 9C8-2-3 5 5 23Q7 37 20 37Q33 37 35 23C43 5 32-2 21 9Z', 'M10 18q3 5 6 0m8 0q3 5 6 0M17 26q3 2 6 0', 'I hear you.'],
    Skeptical: ['#c0aff2', 'M3 18L12 5L34 9L39 25L28 36L5 32Z', 'M10 15l7 2m7-3 6-1M14 20v1m13-4v2M16 28l8-2', 'Maybe.'],
    Methodical: ['#9acdf7', 'M5 7Q5 4 9 4H31Q35 4 35 8V31Q35 36 30 36H10Q5 36 5 31Z', 'M8 16h10v7H8zm14 0h10v7H22zm-4 3h4m-6 10h8', 'First things first.'],
    Diplomatic: ['#e5afc5', 'M20 4C35 1 39 15 36 21Q39 35 26 34L16 39L15 34Q0 33 4 19C1 10 9 1 20 4', 'M12 15v3m16-3v3M14 24q6 6 12 0', 'Let’s agree on a test.'],
    Inquisitive: ['#bbdf7e', 'M4 24Q-1 12 11 10Q12 1 23 3Q31 3 31 11Q43 14 35 27Q34 36 22 35Q5 40 4 24', 'M12 18v3m10-2a5 5 0 1 0 10 0a5 5 0 1 0-10 0M18 28q2-3 4 0', 'What if we’re early?'],
    Resourceful: ['#71d7db', 'M20 2L29 9L39 11L36 26L28 34L20 38L12 34L4 26L1 11L11 9Z', 'M9 16l7 3m8 0 7-3M14 26q8 4 12-2', 'I know a shortcut.'],
  };
  const styles = ['Sketches in verbs', 'Visual metaphors', 'Short handoffs', 'Numbered steps', 'Cites evidence', 'Rhythmic phrases', 'Tests assumptions', 'Diff summaries'];
  const voices = {
    Bright: [480, .105, 'sine', [0, 7, 4, 12, 7]], Warm: [286, .15, 'triangle', [0, 4, 5, 4, 0]],
    Soft: [362, .19, 'sine', [7, 4, 0, 2, 0]], Low: [163, .17, 'triangle', [0, 3, 0, -2, -5]],
    Even: [326, .13, 'sine', [0, 2, 0, 2, 0]],
  };
  const palette = {Coral:'#ff9579', Marigold:'#ffe293', Lime:'#d1e592', Jade:'#abe0d2', Ice:'#82bdff', Iris:'#d4aaff', Rose:'#f3b573', Peach:'#ffac92'};
  const specialty = {pip:'Motion', echo:'Sound', mira:'Lighting', kestrel:'Research', atlas:'Engineering', nova:'Coordination', sol:'Quality', forge:'Level design'};
  const ideas = {
    Motion: ['pulse the first lantern', 'blink once, right before the bend', 'a firefly'],
    Sound: ['place a chime by the turn', 'pan one bell toward the path', 'a distant buoy'],
    Lighting: ['warm the inside corner', 'light the nearest two stones', 'a campfire'],
    Research: ['trace the missed turn', 'mark where each player veers off', 'a trail of crumbs'],
    Engineering: ['check the sightline', 'trace the camera past the trees', 'a viewfinder'],
    Coordination: ['pair design with testing', 'match each idea with a replay', 'a relay race'],
    Quality: ['replay the approach', 'compare the same twelve starts', 'a photo finish'],
    'Level design': ['frame the tower', 'notch the treeline at the turn', 'a keyhole'],
  };
  const behavior = ['Ask first', 'Offer options', 'Try a draft'];
  const modes = ['Nature', 'Look', 'Voice', 'Team'];
  const presets = {
    'Trail scout': {personality:'Inquisitive', style:'Tests assumptions', voice:'Bright', body:'character', color:palette.Lime, initiative:83, behavior:'Try a draft'},
    'Radio operator': {personality:'Methodical', style:'Short handoffs', voice:'Low', body:'machine', color:palette.Ice, initiative:51, behavior:'Offer options'},
    'Lake keeper': {personality:'Attentive', style:'Visual metaphors', voice:'Soft', body:'bloom', color:palette.Coral, initiative:22, behavior:'Ask first'},
    'Star mapper': {personality:'Inventive', style:'Numbered steps', voice:'Warm', body:'glyph', color:palette.Iris, initiative:73, behavior:'Try a draft'},
  };
  const mixFields = Object.keys(presets['Trail scout']);
  const profile = p => Object.fromEntries(mixFields.map(key => [key,p[key]]));
  const prompts = {
    start: ['How do we lead players to the tower?', 'detail', 'doubt'],
    detail: ['Show me how.', 'test', 'doubt'],
    doubt: ['What if it fails?', 'help', 'test'],
    test: ['How will we know?', 'help', 'detail'],
    help: ['Who can help?', 'detail', 'doubt'],
  };
  const mindset = p => p.initiative < 34 ? 'Waits for a cue' : p.initiative < 67 ? 'Suggests a move' : 'Takes the lead';
  function line(p, turn) {
    const manager = O.name(p.manager);
    const [idea, detail, image] = ideas[p.specialization || specialty[p.id]];
    const response = {
      start: idea, detail, doubt:'keep the original and isolate the miss',
      test:'count who reaches the tower unaided', help:`bring the replay to ${manager}`,
    }[turn];
    const lead = p.initiative < 34 ? 'May I' : p.initiative < 67 ? 'We could' : 'I’ll';
    const plan = `${lead} ${response}${p.initiative < 34 ? '?' : '.'}`;
    const options = {
      start:'Want a quieter version too?', detail:'At dusk or in full sun?', doubt:'Retry the bend or check the approach?',
      test:'Count misses or time each turn?', help:'Bring the sketch or both replays?',
    };
    const after = {
      'Ask first': `I’ll wait for ${manager}’s go-ahead.`,
      'Offer options': options[turn],
      'Try a draft': turn === 'test' ? 'I can mock up the scorecard.' : 'I can sketch a private draft.',
    }[p.behavior || behavior[1]];
    const doubt = {
      Playful:'A miss is a clue!', Inventive:'Flip the experiment.', Attentive:'Let’s hear where they got lost.',
      Skeptical:'That’s why we keep a control.', Methodical:'Back to seed 72.', Diplomatic:'Nobody’s to blame.',
      Inquisitive:'Where did their gaze go?', Resourceful:'We still have the trace.',
    };
    const delivery = {
      'Sketches in verbs': `${plan} Look. Turn. Find the tower.`,
      'Visual metaphors': `Think of ${image}. ${plan}`,
      'Short handoffs': plan,
      'Numbered steps': `1. ${plan} 2. Check the bend.`,
      'Cites evidence': `Only 5 in 12 found it. ${plan}`,
      'Rhythmic phrases': `One beat, one bend. ${plan}`,
      'Tests assumptions': `Is the path clear at dusk? ${plan}`,
      'Diff summaries': `Same camera, new pass: ${plan}`,
    }[p.style];
    const opener = turn === 'doubt' ? doubt[p.personality] : personalities[p.personality][3];
    return `${opener} ${delivery} ${after}`;
  }

  function mask([fill, shape, face]) {
    return `<svg viewBox="-1 -1 42 42" aria-hidden="true"><path d="${shape}" fill="${fill}"/><path d="${face}" fill="none" stroke="#122a32" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  function wave(voice) {
    const [pitch, speed,, notes] = voices[voice];
    let bars = '';
    for (let i=0; i<21; i++) {
      const h = 1.5 + Math.abs(Math.sin(i * speed * 7) * Math.cos(i * pitch / 320)) * (7 + notes[i%5]/3);
      bars += `M${2+i*3} ${12-h}v${2*h}`;
    }
    return `<svg aria-hidden="true" viewBox="0 0 64 24"><path stroke="currentColor" stroke-width="1.7" stroke-linecap="round" d="${bars}"/></svg>`;
  }
  const icon = name => O.icon(name,18);

  // Woodcut layers share a fixed horizon; seeded linework stays still across edits.
  function lake() {
    let seed = 72;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
    function spruces(n, height, color, base) {
      const grove = repeat(n, i => {
        const x = i * 276 / n, y = base - (276-x)*.13;
        const h = (height * (.22+rand()*.9)) * (1-x/290);
        return `M${x} ${y-h}l${h*.15} ${h*.6}h${-h*.06}l${h*.14} ${h*.49}h${-h*.46}l${h*.14} ${-h*.49}h${-h*.06}Z`;
      });
      return `<path fill="${color}" d="${grove}M0 ${base-36}l290 37H0Z"/>`;
    }
    return `<svg aria-hidden="true" class="fd-lake" viewBox="0 0 720 500" preserveAspectRatio="none">
      <defs>
        <linearGradient id="fd-sky" x2="0" y2="1"><stop stop-color="#102639"/><stop offset=".38" stop-color="#316075"/><stop offset=".78" stop-color="#b1bdac"/><stop offset="1" stop-color="#ffbc85"/></linearGradient>
        <linearGradient id="fd-water" x2="0" y2="1"><stop stop-color="#90b8ac"/><stop offset=".45" stop-color="#326275"/><stop offset="1" stop-color="#0e2931"/></linearGradient>
        <radialGradient id="fd-sunset"><stop stop-color="var(--fd-tint)"/><stop offset="1" stop-color="var(--fd-tint)" stop-opacity="0"/></radialGradient>
      </defs>
      <path fill="url(#fd-sky)" d="M0 0h720v360H0z"/>
      <ellipse fill="url(#fd-sunset)" cx="360" cy="292" rx="434" ry="237" opacity=".87"/>
      <g fill="#fff3ce">${repeat(100, () => `<circle cx="${Math.floor(rand()*720)}" cy="${Math.floor(rand()*256)}" r="${(.4+rand()).toFixed(1)}" opacity="${(.2+rand()*.7).toFixed(1)}"/>`)}
        <path d="M121 112l2 9 8 2-8 2-2 9-2-9-8-2 8-2zM566 98l1 6 6 1-6 1-1 6-1-6-6-1 6-1z"/>
      </g>
      <path fill="#ffe1af" opacity=".4" d="M0 220l45-3 26-6 70 2 4 3 86 4zM720 169l-56-9-23 2-14 3-46 4zM0 185l50-3 48 3zM720 230l-158 1 52-7 24 3z"/>
      <path fill="#657e88" d="M0 257l80-35 61 34 54-16 90 63 139-6 76-34 14 3 76-58 30 9 100-47v186H0Z"/>
      <path fill="#ffc996" d="M80 222l61 34-27-4-11-7-11-1-14-10-18 8zM195 240l54 38-50-25-10 1-8-10zM590 208l30 9 100-47v29l-96 37 8-9-19-2-27-10-29 22z"/>
      <path fill="#335668" d="M0 211l67 48 47 7 59 33 56 1 117 39 89-9 120-47 76-13 89-49v140H0Z"/>
      <g transform="translate(598 229)"><path fill="#183949" d="M-13 55l7-46H6l8 46ZM-10 9V6h20v3ZM-10-4L0-13 10-4Z"/><path fill="#ffca8c" d="M-6 6V-3H6V6Zm3 13h3v6h-3Z"/><path fill="#ffd28d" d="M-4 1l-137-10v21Z" opacity=".34"/></g>
      ${spruces(72,78,'#244855',344)}<g transform="translate(720) scale(-1 1)">${spruces(83,76,'#244855',338)}</g>
      <path fill="url(#fd-water)" d="M0 346h720v154H0z"/>
      <ellipse fill="url(#fd-sunset)" cx="360" cy="374" rx="182" ry="120" opacity=".7"/>
      <path fill="var(--fd-tint)" opacity=".45" d="${repeat(29,i=>`M${Math.floor(256+rand()*70)} ${346+i*4}h${Math.floor(120+rand()*62)}l-15 2h-120Z`)}"/>
      ${repeat(112, () => `<path fill="${rand()<.5?'#ffedbb':'#193f54'}" opacity=".42" d="M${Math.floor(rand()*720)} ${346+Math.floor(rand()*143)}l${Math.floor(rand()*77+3)} 1-48 1Z"/>`)}
      <path fill="#143742" d="M0 326l120 19 103 29H0zM720 304l-83 15-124 28-24 13h231Z"/>
      <g transform="translate(0 74) scale(.59 1)">${spruces(38,149,'#12333e',339)}</g>
      <g transform="translate(720 84) scale(-.63 1)">${spruces(40,200,'#13333d',338)}</g>
      <path fill="#0b222b" d="M0 368l121 35 53 29-60 4 118 18 91 46H0ZM720 359l-58 40-86 19 51 10-218 72h311Z"/>
      <g transform="translate(0 118) scale(.32 1)">${spruces(12,250,'#0b222b',334)}</g>
      <g transform="translate(720 145) scale(-.38 1)">${spruces(16,296,'#0b222b',343)}</g>
      <g fill="#fff1c1">${repeat(29, () => `<circle cx="${Math.round(rand()*720)}" cy="${Math.round(300+rand()*170)}" r="${(rand()*1.7).toFixed(1)}"/>`)}</g>
    </svg>`;
  }

  O.register('foundry', root => {
    const {esc} = O;
    const $ = selector => root.querySelector(selector);
    const all = selector => root.querySelectorAll(selector);
    const cast = Object.values(O.state.people).filter(p => !p.human).map(p => p.id);
    const local = O.state.local.foundry ??= {mode:'Nature', turns:{}, poses:{}, undo:{}};
    const choices = (key, values, art = () => '') => values.map((v,i) => `<button data-key="${key}" data-index="${i}">${art(v)}<span>${esc(v)}</span></button>`).join('');
    const fields = {
      mode:modes, personality:Object.keys(personalities), behavior, style:styles, voice:Object.keys(voices),
      body:['machine','bloom','glyph','character'], color:Object.keys(palette), pose:['idle','listening','working','blocked','speaking','waiting','attention'], provider:['Finch','Heron'],
    };
    const keys = (key, art) => choices(key, fields[key], art);
    root.innerHTML = `<div class="fd-bench">
      <div class="fd-tools">
        <button data-act="create" title="Make a new teammate from the current profile">${icon('plus')}<span>New agent</span></button>
        <button data-act="compare" title="Pin this profile and compare edits">${icon('compare')}Compare</button>
        <button data-act="talk" aria-controls="fd-talk">${icon('message-square')}Dialogue</button>
        <button data-act="controls" aria-controls="fd-editor">${icon('sliders-horizontal')}Inspector</button>
      </div>
      <section class="fd-theatre" aria-label="Live preview">
        <div class="fd-view">
          ${lake()}<div class="fd-orbit" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="49.5" fill="none" stroke="var(--fd-tint)" stroke-width=".8" pathLength="100"/></svg><i></i><i></i><i></i></div>
          <div class="fd-ripples"></div><div class="fd-body" role="img"></div>
          <div class="fd-reference" role="img" hidden></div>
          <div class="fd-caption fd-pinned" hidden></div><div class="fd-caption fd-current"></div>
          <div class="fd-title"><div><button data-act="edit" title="Edit alias"><strong></strong>${icon('pencil')}</button><span></span></div>
            <div class="fd-choose">
              <button data-act="prev" aria-label="Previous teammate">${icon('chevron-left')}</button>
              <label><span></span><select aria-label="Choose teammate" data-field="agent"></select></label>
              <button data-act="next" aria-label="Next teammate">${icon('chevron-right')}</button>
            </div>
          </div>
        </div>
        <div id="fd-talk" class="fd-dialogue">
          <div class="fd-cue"><span>Simulation</span><b></b>
            <button data-act="play"></button>
          </div>
          <div class="fd-lines"><p aria-live="polite" aria-atomic="true"></p><p class="fd-sample" hidden></p></div>
          <div class="fd-replies"><button data-act="reply1"></button><button data-act="reply2"></button>
            <button data-act="restart" aria-label="Start conversation over" title="Start over">${icon('replay')}</button>
          </div>
        </div>
      </section>
      <section id="fd-editor" class="fd-mixer" aria-label="Shape this teammate">
        <button data-act="preview" aria-label="Return to live preview"><i></i><span></span>${icon('chevron-up')}</button>
        <div class="fd-modes">${keys('mode')}</div>
        <div class="fd-page" data-page="Nature">
          <div><div class="fd-heading"><h3>Personality</h3><button data-act="undo" aria-label="Undo remix" title="Undo remix">${icon('undo-2')}</button><button data-act="mix">${icon('dice-3')}Remix</button></div>
            <select data-field="preset" aria-label="Apply character preset"><option value="" disabled selected>Apply a preset…</option>${Object.keys(presets).map(v=>`<option>${v}</option>`).join('')}</select>
            <div class="fd-options fd-masks">${keys('personality', v => mask(personalities[v]))}</div>
          </div>
          <div><div class="fd-heading"><h3><label for="fd-drive">Initiative</label></h3><span class="fd-meter"></span></div>
            <input id="fd-drive" data-field="initiative" type="range" min="0" max="100" step="1">
            <div class="fd-scale"><span>Wait</span><span>Suggest</span><span>Lead</span></div>
          </div>
          <div><h3>When unsure</h3><div class="fd-options fd-three">${keys('behavior')}</div></div>
        </div>
        <div class="fd-page" data-page="Look" hidden>
          <div><h3>Appearance</h3><div class="fd-options fd-bodies">${keys('body', () => '<i></i>')}</div></div>
          <div><div class="fd-heading"><h3>Color</h3><span class="fd-tint"></span></div>
            <div class="fd-options fd-colors">${keys('color', v => `<i style="background:${palette[v]}"></i>`)}</div></div>
          <div><h3>Preview pose</h3><div class="fd-options fd-four">${keys('pose')}</div></div>
          <button class="fd-link" data-act="bodies">Explore all poses ${icon('arrow-right')}</button>
        </div>
        <div class="fd-page" data-page="Voice" hidden>
          <div><h3>Voice</h3><div class="fd-options fd-voices">${keys('voice', wave)}</div></div>
          <div><h3>Speaking style</h3><div class="fd-options fd-styles">${keys('style')}</div></div>
          <button class="fd-link" data-act="listen">${icon('play')}<span></span></button>
        </div>
        <div class="fd-page" data-page="Team" hidden>
          <label><span>Alias</span><input type="text" data-field="alias" maxlength="20" autocomplete="off"></label>
          <label><span>Specialization</span><select data-field="specialization">${Object.values(specialty).map(v=>`<option>${v}</option>`).join('')}</select></label>
          <label><span>Manager</span><select data-field="manager"></select></label>
          <div><h3>Preferred provider</h3><div class="fd-options fd-pair">${keys('provider')}</div></div>
          <small class="fd-provider-note"></small>
        </div>
      </section>
    </div>`;
    const agent = () => O.state.people[cast.includes(O.state.selected) ? O.state.selected : 'pip'];
    let context, renderKey, bodyKey, menuKey, referenceKey, dialogueVisible = true;
    function compactPreview() {
      const p = agent();
      $('[data-act=preview] span').textContent = dialogueVisible
        ? `${O.name(p.id)} · ${p.personality} · ${p.voice} voice`
        : $('.fd-dialogue p').textContent;
    }
    const visible = new IntersectionObserver(([entry]) => {
      dialogueVisible = entry.isIntersecting;
      compactPreview();
    }, {root});
    visible.observe($('.fd-dialogue p'));
    function stop() {
      if (!context) return;
      context.close();
      context = null;
    }
    function audition(p) {
      if (context) { stop(); update(); return; }
      if (!window.AudioContext) return;
      const ac = context = new AudioContext();
      const [pitch, speed, type, notes] = voices[p.voice];
      const text = $('.fd-dialogue p').textContent;
      const pace = speed * (1.18 - p.initiative*.0035);
      let last;
      for (let i=0; i<12; i++) {
        const start = ac.currentTime + i * pace + (i>5 ? .16 : 0);
        const osc = ac.createOscillator(), envelope = ac.createGain();
        osc.type = type;
        const n = notes[(i + text.charCodeAt(i)%3) % notes.length];
        const hz = pitch * 2**(n/12);
        osc.frequency.setValueAtTime(hz, start);
        osc.frequency.exponentialRampToValueAtTime(hz * (i===11 ? .78 : 1.08), start+pace);
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(.065, start+.018);
        envelope.gain.exponentialRampToValueAtTime(.0001, start+pace*1.45);
        osc.connect(envelope).connect(ac.destination);
        osc.start(start); osc.stop(start+pace*1.5);
        last = osc;
      }
      last.onended = () => { if (context === ac) { stop(); update(); } };
      update();
    }
    function berth() {
      return [1,2].find(n => !O.state.people['guest'+n]);
    }
    function create(p) {
      const n = berth();
      if (!n) return;
      const id = 'guest'+n;
      O.state.people[id] = {
        ...profile(p), id, name:'Guest '+n, custom:true, human:false, alias:'',
        specialization:p.specialization || specialty[p.id], role:'Guest designer',
        manager:p.manager, department:p.department, provider:p.provider,
        grants:['Read shared evidence','Run assigned sandbox trials'], memory:'No trials yet.',
      };
      cast.push(id);
      O.state.selected = id;
      local.mode = 'Team'; local.folded = false;
      O.emit('people');
      $('[data-field=alias]').focus();
    }
    function update() {
      const p = agent(), {id} = p;
      const pin = local.pin;
      const turn = local.turns[id] || 'start';
      const pose = local.poses[id] || 'idle';
      const greeting = {Attentive:'listening', Diplomatic:'listening', Inquisitive:'attention', Inventive:'attention', Methodical:'working', Resourceful:'working', Skeptical:'waiting'};
      const perform = q => ({start:greeting[q.personality] || 'idle', detail:'working', doubt:'blocked', test:'attention', help:'listening'})[turn];
      const acting = context ? 'speaking' : local.mode === 'Look' ? pose : perform(p);
      const state = {...p, mode:local.mode, color:fields.color.find(k => palette[k] === p.color), pose, behavior:p.behavior || behavior[1]};
      const locked=O.state.step>=5;
      all('[data-key=provider]').forEach(el=>el.disabled=locked);
      $('.fd-provider-note').textContent=locked?'Rewind to Estimates to change the simulated provider.':'Reporting doesn’t change permissions. Both providers are simulated.';
      const menu = JSON.stringify(Object.values(O.state.people).map(q=>[q.manager, q.alias])) + id;
      if (menu !== menuKey) {
        menuKey = menu;
        const option = q => `<option value="${q.id}">${esc(O.name(q.id))}${q.alias && q.alias===O.name(q.id) ? ` (${esc(q.name)})` : ''}</option>`;
        $('[data-field=agent]').innerHTML = cast.map(key => option(O.state.people[key])).join('');
        $('[data-field=agent]').value = id;
        $('[data-field=manager]').innerHTML = Object.values(O.state.people).filter(q=>O.canReport(id,q.id)).map(option).join('');
        $('[data-field=manager]').value = p.manager;
      }
      const key = JSON.stringify([state, turn, acting, O.name(p.manager), !!local.undo[id], local.folded, local.quiet, pin, pin && O.name(pin.manager)]);
      if (renderKey === key) return;
      renderKey = key;
      $('.fd-bench').classList.toggle('fd-split',!!pin);
      $('.fd-bench').classList.toggle('fd-wide',!!local.folded);
      $('.fd-mixer').hidden = !!local.folded;
      $('.fd-dialogue').hidden = !!local.quiet;
      $('[data-act=controls]').setAttribute('aria-expanded',!local.folded);
      $('[data-act=talk]').setAttribute('aria-expanded',!local.quiet);
      $('[data-act=compare]').setAttribute('aria-pressed',!!pin);
      const add = $('[data-act=create]');
      add.disabled = !berth();
      add.querySelector('span').textContent = add.disabled ? 'Cast full' : 'New agent';
      add.title = add.disabled ? 'Both guest spots are in use' : 'Create an agent based on '+O.name(id);
      const caption = (q,name) => mask(personalities[q.personality])+'<span>'+esc(name)+' · '+esc(q.personality)+'</span>';
      $('.fd-current').innerHTML = caption(p,pin ? O.name(id) : p.voice);
      $('.fd-reference').hidden = $('.fd-pinned').hidden = $('.fd-sample').hidden = !pin;
      if (pin) {
        const poseKey = [pin.id,pin.color,pin.body,perform(pin)].join();
        if (referenceKey !== poseKey) {
          referenceKey = poseKey;
          $('.fd-reference').innerHTML = O.body(pin,300,perform(pin));
        }
        $('.fd-reference').setAttribute('aria-label','Pinned '+pin.label+', '+pin.personality);
        $('.fd-pinned').innerHTML = caption(pin,'Pinned: '+pin.label);
        $('.fd-sample').textContent = '“'+line(pin,turn)+'”';
      }
      $('.fd-bench').style.setProperty('--fd-tint',p.color);
      $('.fd-title strong').textContent = O.name(id);
      $('.fd-title [data-act=edit]').setAttribute('aria-label',`Edit alias for ${p.name}`);
      $('.fd-title > div > span').textContent = p.specialization || p.role;
      $('.fd-choose span').textContent = `${cast.indexOf(id)+1} / ${cast.length}`;
      $('.fd-orbit circle').setAttribute('stroke-dasharray', `${p.initiative} 100`);
      const body = [id,p.color,p.body,acting].join();
      if (body !== bodyKey) {
        bodyKey = body;
        $('.fd-body').innerHTML = O.body(p, 300, acting);
        $('[data-act=preview] i').innerHTML = O.body(p, 46, acting);
        all('.fd-bodies i').forEach((el,i) => el.innerHTML = O.body({...p, body:fields.body[i]}, 80, 'idle'));
      }
      $('.fd-body').setAttribute('aria-label',`${O.name(id)}, ${p.personality}, ${acting}`);
      const [question,a,b] = prompts[turn];
      $('.fd-cue b').textContent = question;
      const answer = `“${line(p,turn)}”`;
      if ($('.fd-dialogue p').textContent !== answer) $('.fd-dialogue p').textContent = answer;
      compactPreview();
      $('[data-act=reply1]').textContent = prompts[a][0];
      $('[data-act=reply2]').textContent = prompts[b][0];
      $('[data-act=restart]').disabled = turn === 'start';
      $('[data-act=play]').innerHTML = `${icon(context ? 'square' : 'play')}${p.voice}`;
      $('[data-act=play]').setAttribute('aria-label',`${context?'Stop':'Play'} ${p.voice} voice tones`);
      $('[data-act=listen] span').textContent = context ? 'Stop voice tones' : `Play ${p.voice} voice tones`;
      $('[data-act=undo]').disabled = !local.undo[id];
      all('[data-key]').forEach(el => {
        const {key,index} = el.dataset;
        el.setAttribute('aria-pressed',fields[key][index] === state[key]);
      });
      all('[data-page]').forEach(section => { section.hidden = section.dataset.page !== local.mode; });
      $('.fd-meter').textContent = `${mindset(p)} · ${p.initiative}`;
      $('#fd-drive').value = p.initiative;
      $('#fd-drive').setAttribute('aria-valuetext',`${p.initiative}, ${mindset(p)}`);
      $('#fd-drive').style.setProperty('--fd-level',`${p.initiative}%`);
      $('.fd-tint').textContent = state.color || p.color;
      const alias = $('[data-field=alias]');
      if (alias.value.trim() !== (p.alias || '')) alias.value = p.alias || '';
      alias.placeholder = p.name;
      $('[data-field=specialization]').value = p.specialization || specialty[id];
    }
    function click(event) {
      const button = event.target.closest('button');
      if (!button) return;
      const {act,key,index} = button.dataset;
      const p = agent(), {id} = p;
      if (act === 'play' || act === 'listen') return audition(p);
      if (act === 'preview') {
        root.scrollTop = 0;
        $('[data-act=edit]').focus({preventScroll:true});
        return;
      }
      stop();
      if (act === 'create') return create(p);
      if (act === 'compare') local.pin = local.pin ? null : {...p,label:O.name(id)};
      else if (act === 'talk') local.quiet = !local.quiet;
      else if (act === 'controls') local.folded = !local.folded;
      else if (key) {
        const value = fields[key][index];
        if (key === 'mode') local.mode = value;
        else if (key === 'pose') local.poses[id] = value;
        else {
          p[key] = key === 'color' ? palette[value] : value;
          return O.emit('people');
        }
      } else if (act === 'prev' || act === 'next') {
        O.state.selected = cast[(cast.indexOf(id) + (act === 'prev' ? -1 : 1) + cast.length) % cast.length];
        return O.emit('people');
      } else if (act === 'edit') {
        local.mode = 'Team'; local.folded = false;
        update();
        $('[data-field=alias]').focus();
        $('[data-field=alias]').select();
        return;
      } else if (act === 'mix') {
        const original = profile(p);
        for (const field of mixFields) {
          if (field === 'initiative') p.initiative = Math.floor(Math.random()*101);
          else {
            const list = (field === 'color' ? Object.values(palette) : fields[field]).filter(v=>v!==p[field]);
            p[field] = list[Math.floor(Math.random()*list.length)];
          }
        }
        local.undo[id] = original;
        return O.emit('people');
      } else if (act === 'undo') {
        Object.assign(p,local.undo[id]);
        delete local.undo[id];
        return O.emit('people');
      } else if (act === 'bodies') return O.open('bodies');
      else if (act === 'restart') local.turns[id] = 'start';
      else local.turns[id] = prompts[local.turns[id] || 'start'][act === 'reply1' ? 1 : 2];
      update();
    }
    function input({target}) {
      const field = target.dataset.field;
      if (!field) return;
      const p = agent();
      stop();
      if (field === 'preset') {
        local.undo[p.id] = profile(p);
        Object.assign(p,presets[target.value]);
        target.value = '';
      } else if (field === 'agent') O.state.selected = target.value;
      else if (field === 'manager') {
        if (!O.report(p.id,target.value)) target.value = p.manager;
        return;
      } else if (field === 'initiative') {
        p.initiative=target.valueAsNumber;
      } else p[field] = target.value.trim();
      O.emit('people');
    }
    root.addEventListener('click',click);
    root.addEventListener('input',input);
    update();
    return {update, destroy() {
      stop();
      visible.disconnect();
      root.removeEventListener('click',click);
      root.removeEventListener('input',input);
    }};
  });
})();
