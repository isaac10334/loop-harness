(() => {
  'use strict';
  const O = window.Orbit;
  const circle = (x,y,r) => `M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
  const kite = (x,y,r) => `M${x} ${y-r}l${r} ${r}-${r} ${r}-${r}-${r}Z`;
  const path = (d, keys, origin, solid = false) => ({d, keys, origin, solid});
  const dot = (d, keys, origin) => path(d, keys, origin, true);
  // Each key is [fraction, dx, dy, opacity, scale, rotation]. Rest is always the last pose.
  const appear = (a,b) => [[a,0,0,0,.55],[b]];
  const motion = (title, description, duration, stages, ...parts) => ({title,description,duration,stages,parts});
  const mark = (title, description, line, fill) => ({title,description,parts:[path(line), ...(fill ? [dot(fill)] : [])]});
  const glyphs = {
    delegate: motion('Delegation','Send the brief to a teammate. Keep the reporting line intact.',760,['With lead','Routing','Assigned'],
      path(circle(5.5,5.5,3) + circle(18,18,3.5)),
      path('M5.5 8.5V14q0 4 4 4H11m-3-3 3 3-3 3',[[0,0,-2,0],[.4]]),
      dot(circle(18,18,1.95),[[.12,-12.5,-12.5],[.5,-12.5,-2],[.61,-11,0],[.93]])),
    collaborate: motion('Collaboration','Two people contribute to the same task without changing its owner.',820,['Separate','Joining','Together'],
      path('M9 6H7a6 6 0 0 0 0 12h2',[[0,0,0,1,.58],[.6]],[7,12]),
      path('M15 6h2a6 6 0 0 1 0 12h-2',[[0,0,0,1,.58],[.6]],[17,12]),
      dot(kite(12,12,4.7),[[.24,0,0,0,.45,-45],[.9]])),
    permission: motion('Permission','A reviewer grants one requested action. Other limits stay in place.',680,['Requested','Review','Granted'],
      path('M12 2 20 5v6q0 7-8 11-8-4-8-11V5Z'),
      dot(circle(12,11,2)+'M11 11h2v4h-2Z',[[.2],[.53,0,1,0,.5]]),
      path('m8 11.5 2.8 2.8L16 8.8',[[.43,-1,1,0,.6],[.9]])),
    block: motion('Blocking','The route stops at a missing dependency. Work stays queued.',640,['In progress','Stopping','Blocked'],
      path('M16 4v16',[[0,0,-4,0,.45],[.48]],[16,12]),
      path('M21 4v16',[[.1,0,4,0,.45],[.58]],[21,12]),
      path('M2 12h9M7 8l4 4-4 4',[[.1,-1,0,1,.65],[.72,1.5,0],[1]],[6,12])),
    recover: motion('Recovery','Resume from the last good checkpoint, then verify the result.',880,['Held','Retrying','Recovered'],
      path('M3 10a9.2 9.2 0 1 1 .7 6M3 4v6h6',[[0,0,0,1,1,140],[.75]]),
      path('M9 12.5 11.5 15l4.5-5',appear(.53,.94))),
    fork: motion('Forking','Branch from one checkpoint to test two alternatives independently.',800,['One trace','Branching','Two routes'],
      path(circle(12,18.5,2.7)),
      path('M12 16c0-6-7-3-7-9m7 9c0-6 7-3 7-9',appear(.06,.62),[12,16]),
      dot(circle(5,5.2,2.9),[[.12,7,13,0,.5],[.39,7,7,1,.7],[.86]],[5,5.2]),
      dot(circle(19,5.2,2.9),[[.12,-7,13,0,.5],[.39,-7,7,1,.7],[.86]],[19,5.2])),
    provider: motion('Provider switch','Move the active connection from Finch to Heron. Keep the same brief.',800,['Finch','Switching','Heron'],
      path(circle(6,6,3.5)+circle(18,18,3.5)),
      path('M13 6h8m-3-3 3 3-3 3M11 18H3m3-3-3 3 3 3',[[0,0,0,0,.55],[.48]]),
      dot(circle(18,18,2.25),[[.1,-12,-12],[.88]])),
    decompose: motion('Decomposition','Break a large task into three smaller, separately estimable tasks.',820,['One task','Splitting','Three parts'],
      path('M8 3h8v5H8z',[[0,0,6,1,1.8],[.52]],[12,5.5]),
      path('M12 8v6M4 14v-2h16v2',appear(.23,.65)),
      ...[4,12,20].map((x,i)=>dot(`M${x-2.5} 16.5h5v5h-5Z`,appear(.4+i*.09,.8+i*.09),[x,19]))),
    handoff: motion('Handoff','Transfer the work and its context. The receiving side takes ownership.',860,['Sender','In transit','Receiver'],
      path('M7 4H5q-2 0-2 2v12q0 2 2 2h2',[[0,0,0,1,1],[.43,0,0,1,.8],[.91]],[3,12]),
      path('M17 4h2q2 0 2 2v12q0 2-2 2h-2',[[.2,0,0,.6,.8],[.9]],[21,12]),
      dot(kite(15,12,4.6),[[.1,-8,0],[.87]],[15,12]),
      path('M7 12h1',appear(.45,.79),[7,12])),
    merge: motion('Merge evidence','Bring two trial results together for comparison. Neither goes live.',740,['Two trials','Combining','One report'],
      path(circle(5,5,2.6)+circle(5,19,2.6)),
      path('M7.6 5C13 5 9 12 16 12M7.6 19C13 19 9 12 16 12',appear(.05,.68),[7,12]),
      dot(kite(18,12,4.5),appear(.5,.94),[18,12])),
    verify: motion('Verification','Check the evidence before marking the task complete.',620,['Waiting','Checking','Verified'],
      path('M15 3H6Q4 3 4 5v14q0 2 2 2h12q2 0 2-2v-5M8 8h4'),
      path('M8 13l4 4 9-11',[[.17,0,-2,0,.6],[.9]])),
    learn: motion('Learning','Record a human preference for the next estimate, not a release.',900,['Evidence','Feedback','Learned'],
      path('M3 16q5 0 9 3 4-3 9-3M3 20q5 0 9 2 4-2 9-2'),
      path('M12 19v-7Q12 4 21 3q0 9-9 9',appear(.08,.77),[12,18]),
      dot('M12 15Q3 15 3 6q9 0 9 9Z',appear(.37,.95),[12,15])),

    agent: mark('Agent','A software teammate with its own profile and limits.', 'M6 6h12q3 0 3 3v7q0 3-3 3H6q-3 0-3-3V9q0-3 3-3ZM12 6V3M8 11v3m8-3v3M9 22h6',circle(12,2.7,1.7)),
    human: mark('Human','A person who can direct the rehearsal.',circle(12,7,4)+'M4 21v-1a8 6 0 0 1 16 0v1H4Z'),
    team: mark('Reporting lines','Who reports to whom, independent of permissions.', circle(12,5,3)+'M12 8v4m-7 4v-4h14v4',circle(5,18.5,3.4)+circle(19,18.5,3.4)),
    message: mark('Team room','Discuss a shared brief or message one teammate.','M7 4h10q4 0 4 4v6q0 4-4 4h-6l-6 4v-4q-2-1-2-4V8q0-4 4-4Z',circle(8,11,1.4)+circle(12,11,1.4)+circle(16,11,1.4)),
    brief: mark('Brief','The goal and the constraints for this rehearsal.','M9 4H6Q4 4 4 6v13q0 2 2 2h12q2 0 2-2V6q0-2-2-2h-3M9 2h6v4H9ZM8 11h8m-8 5h5'),
    plan: mark('Plan','Arrange tasks by dependency and estimated duration.','M3 4h10v4H3zM8 10.5h12v4H8zM5 11v7h3','M11 17h11v4H11Z'),
    clock: mark('Elapsed time','Minutes in the simulated workday.',circle(12,12,9)+'M12 6v6l4 2',circle(12,12,1.7)),
    cost: mark('Cost','Estimated spend in fictional credits.','M3 7a9 4 0 1 0 18 0 9 4 0 1 0-18 0Zm0 0v10a9 4 0 0 0 18 0V7M3 12a9 4 0 0 0 18 0',kite(12,7,2.3)),
    evidence: mark('Evidence','Replay a trace from a known checkpoint.','M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5','M9 6.5v11l9-5.5Z'),
    compare: mark('Compare','Look at two routes from the same viewpoint.','M8 5H5Q3 5 3 7v10q0 2 2 2h3ZM16 5h3q2 0 2 2v10q0 2-2 2h-3ZM12 2v20'),
    tower: mark('Causeway','The navigation target in the Lakeshore trial.','M7 21 9 10h6l2 11M5 21h14M8 10V6l4-3 4 3v4M2 5l2 1m16 0 2-1M2 11l2-1m16 0 2 1',circle(12,7,1.3)),
    foundry: mark('Foundry','Adjust an agent’s body, voice and work style.','M5 4h14l2 4-5 7H8L3 8ZM4 8h16M12 15v3',kite(12,20,2.6)),
    mobile: mark('Companion','Review a decision from a phone.','M8 2h8q3 0 3 3v14q0 3-3 3H8q-3 0-3-3V5q0-3 3-3ZM10 18h4M11 5h2'),
    materials: mark('Materials','Change the surface and look at the light response.','M12 2 22 8 12 14 2 8ZM3 13l9 5 9-5M3 17l9 5 9-5',kite(12,8,2.7)),
    icons: mark('Icons','Inspect a mark at size or step through a transition.',circle(6,6,3.5)+kite(17.5,6,4.3)+'M3 14h7v7H3Z','M17 13.3l5 8H12Z'),
    sound: mark('Sound','Listen to cues from the rehearsal.','M3 10v4m4-9v14m5-17v20m5-15v10m4-7v4'),
    xray: mark('X-ray','Inspect the path and the cause behind an event.','M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M2 12h20M7 12a5 5 0 0 1 10 0', 'M7 14h10q-5 7-10 0Z'),
    bodies: mark('Bodies','Compare expressive forms for the same teammate.','M12 4a8 8 0 1 0 8 8M12 4v16M7 10v2',kite(18,6,4.8)),

    play: mark('Play','Start or resume playback.','M7 4v16l13-8Z','M7 4v16l13-8Z'),
    pause: mark('Pause','Hold the current frame.','M6 4h3v16H6ZM15 4h3v16h-3Z','M6 4h3v16H6ZM15 4h3v16h-3Z'),
    replay: mark('Replay','Return to the beginning of the sequence.','M3 10a9 9 0 1 1 1 7M3 4v6h6','M10 8v8l6-4Z'),
    next: mark('Next','Advance to the next event.','M19 4v16','M5 3v18l11.5-9Z'),
    back: mark('Back','Return to the previous view.','M21 12H4m7-7-7 7 7 7'),
    close: mark('Close','Dismiss the current view.','M5 5l14 14M5 19 19 5'),
    settings: mark('Settings','Tune the current instrument.','M3 7h3m6 0h9M3 17h9m6 0h3'+circle(9,7,3)+circle(15,17,3)),
    inspect: mark('Inspect','See the details behind a signal.',circle(10,10,7)+'M15 15l6 6M7 10h6m-3-3v6'),
    mute: mark('Mute','Hide routine chatter without hiding decisions.','M3 3l18 18M6 11H3v5h4l6 5v-5M9 6l4-3v7M17 6q4 2 3 8'),
    mic: mark('Voice','Use the simulated voice composer.','M9 5a3 3 0 1 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6'),
    send: mark('Send','Deliver a message to the selected recipient.','M2 10 21 3l-7 18-4-8ZM10 13l5-5'),
    check: mark('Confirm','Accept the displayed choice.','M3 12l6 6L21 5')
  };
  const aliases = {scene:'tower',org:'team',room:'message',learning:'learn',blocked:'block',
    blocking:'block',recovery:'recover',delegation:'delegate',collaboration:'collaborate',switch:'provider',
    'provider-switch':'provider',split:'decompose',decomposition:'decompose',forking:'fork',crew:'team',phone:'mobile'};
  const attrs = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  const ink = p => `<path d="${p.d}"${p.solid ? ' stroke="none" fill="currentColor"' : ''}/>`;
  const visible = p => !p.keys || p.keys.at(-1)[3] !== 0;
  O.icon = (name, size = 20) => {
    const id = Object.hasOwn(aliases,name) ? aliases[name] : name;
    const glyph = Object.hasOwn(glyphs,id) ? glyphs[id] : glyphs.icons;
    const px = Number.isFinite(size) && size > 0 ? size : 20;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" ${attrs}>${glyph.parts.filter(visible).map(ink).join('')}</svg>`;
  };
  const names = O.iconNames = Object.freeze(Object.keys(glyphs));
  const groups = [['Motion',0,12],['Studio',12,30],['Controls',30,42]];
  const keyLabels = ['Delegate','Join','Permit','Block','Recover','Fork','Provider','Split','Handoff','Merge','Verify','Learn',
    'Agent','Human','Team','Room','Brief','Plan','Time','Cost','Evidence','Compare','Tower','Foundry',
    'Phone','Layers','Icons','Sound','X-ray','Bodies','Play','Pause','Replay','Next','Back','Close','Tune','Inspect','Mute','Voice','Send','Confirm'];

  // Evaluate only one mark at a time. Scrubbing and timed playback share the same sampler.
  function pose({keys, origin = [12,12]}, t, element) {
    if (!keys) return;
    const i = keys.findIndex(key => key[0] >= t);
    const b = keys.at(i), a = i <= 0 ? b : keys[i-1];
    const f = a === b ? 1 : (t-a[0])/(b[0]-a[0]);
    const u = f*f*(3-2*f);
    const [dx,dy,opacity,scale,angle] = [0,0,1,1,0].map((fallback,j) => {
      const start = a[j+1] ?? fallback;
      return start + ((b[j+1] ?? fallback) - start)*u;
    });
    const [x,y] = origin;
    element.setAttribute('transform',`translate(${x+dx} ${y+dy}) rotate(${angle}) scale(${scale}) translate(${-x} ${-y})`);
    element.setAttribute('opacity',opacity);
  }
  const ticks = Array.from({length:101},(_,i)=>`<path transform="rotate(${i*3-150})" d="M0 -149v${i%10===0 ? 12 : i%5===0 ? 8 : 4}"/>`).join('');
  const bank = groups.map(([label,start,end])=>`<section class="oi-bank">
    <h3>${label}<span></span><small>${end-start}</small></h3>
    <div class="oi-keys">${names.slice(start,end).map((id,j)=>`<button type="button" data-glyph="${id}" title="${glyphs[id].title}" aria-label="${glyphs[id].title.startsWith(keyLabels[start+j]) ? glyphs[id].title : `${keyLabels[start+j]}: ${glyphs[id].title}`}" aria-pressed="false" tabindex="-1">${O.icon(id,24)}<span>${keyLabels[start+j]}</span></button>`).join('')}</div></section>`).join('');
  O.register('icons', root => {
    const state = O.state.local.icons ??= {id:'fork', speed:.5, t:1, grid:true, dark:false, size:20};
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const $ = sel => root.querySelector(sel);
    const all = sel => [...root.querySelectorAll(sel)];
    root.innerHTML = `<div class="oi-deck">
      <div class="oi-reader">
        <div class="oi-glass">
          <div class="oi-caption"><div aria-live="polite"><h2></h2><p></p></div>
            <select class="oi-quick" aria-label="Choose an icon">${groups.map(([label,start,end])=>`<optgroup label="${label}">${names.slice(start,end).map(id=>`<option value="${id}">${glyphs[id].title}</option>`).join('')}</optgroup>`).join('')}</select>
            <div class="oi-switches">
              <button class="oi-grid" aria-label="Construction grid" title="Construction grid"><svg ${attrs} width="18" height="18"><path d="M3 8h18M3 16h18M8 3v18m8-18v18"/></svg></button>
              <button class="oi-polarity" aria-label="Reverse contrast" title="Reverse contrast"><svg ${attrs} width="18" height="18"><circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 0 0 18Z"/></svg></button>
            </div>
          </div>
          <div class="oi-field">
            <div class="oi-wheel">
              <svg class="oi-bezel" viewBox="-160 -160 320 320" fill="none" aria-hidden="true">
                <circle r="158" stroke="#fff" stroke-opacity=".13"/><circle r="132" stroke="#000" stroke-opacity=".45" stroke-width="5"/>
                <g stroke="#b8d1c9">${ticks}</g>
                <path class="oi-pointer" fill="var(--signal)" d="M-6 -156h12l-6 15Z"/>
              </svg>
              <div class="oi-paper"><div class="oi-view"><svg class="oi-art" ${attrs}></svg></div></div>
              <span class="oi-index"></span>
              <svg class="oi-scrub" viewBox="-160 -160 320 320" aria-hidden="true"><circle r="143" stroke="transparent" fill="none" stroke-width="34"><title>Drag to scrub the transition</title></circle></svg>
            </div>
          </div>
          <div class="oi-phases" role="group" aria-label="Jump to pose"><button></button><button></button><button></button></div>
        </div>
        <div class="oi-playback">
          <button class="oi-run"></button>
          <input type="range" aria-label="Motion playhead" min="0" max="1000" step="1">
          <span class="oi-time"></span>
          <select aria-label="Playback speed"><option value="0.25">¼×</option><option value="0.5">½×</option><option value="1">1×</option></select>
        </div>
        <div class="oi-proof"><div class="oi-sizes" role="group" aria-label="SVG size in pixels">${[16,20,24,32].map(size=>`<button data-oi-size="${size}"></button>`).join('')}</div><code></code><button class="oi-svg" aria-haspopup="dialog">SVG</button></div>
        <dialog class="oi-source" aria-labelledby="oi-source-title"><div><h3 id="oi-source-title"></h3><button aria-label="Close source">${O.icon('close')}</button></div>
          <textarea readonly aria-label="Static SVG source" spellcheck="false"></textarea></dialog>
      </div>
      <div class="oi-rack" role="group" aria-label="Choose an icon using the arrow keys">${bank}</div>
    </div>`;
    const slider = $('.oi-playback input');
    const speed = $('.oi-playback select');
    const dial = $('.oi-scrub');
    const quick = $('.oi-quick');
    const run = $('.oi-run');
    const source = $('.oi-source');
    const phases = all('.oi-phases button');
    const keys = all('[data-glyph]');
    const sizes = all('[data-oi-size]');
    const art = $('.oi-art');
    let glyph, frame, paths;

    function sample(t) {
      state.t = t;
      glyph.parts.forEach((part,i)=>pose(part,t,paths[i]));
      $('.oi-pointer').setAttribute('transform',`rotate(${300*t-150})`);
      if (!glyph.duration) return;
      const phase = Math.round(t*2);
      phases.forEach((b,i)=>b.setAttribute('aria-pressed',i===phase));
      slider.value = Math.round(t*1000);
      const time = `${Math.round(t*glyph.duration)} ms`;
      slider.setAttribute('aria-valuetext',`${time}: ${glyph.stages[phase]}`);
      slider.style.setProperty('--oi-at',`${t*100}%`);
      $('.oi-time').textContent = time;
    }
    function transport() {
      const action = frame ? 'Pause' : reduce.matches ? 'Step' : state.t===1 ? 'Replay' : 'Play';
      run.setAttribute('aria-label',`${action} transition`);
      run.title = `${action} transition`;
      run.innerHTML = O.icon(action==='Step' ? 'next' : action.toLowerCase(),19);
      speed.disabled = reduce.matches;
    }
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      transport();
    }
    function play() {
      if (reduce.matches) return seek(state.t===1 ? 0 : state.t<.5 ? .5 : 1);
      if (state.t===1) sample(0);
      let last = performance.now();
      function tick(now) {
        const elapsed = Math.max(0,now-last);
        last = now;
        sample(Math.min(1, state.t+elapsed*state.speed/glyph.duration));
        if (state.t===1) stop();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
      transport();
    }
    function seek(t) { sample(t); stop(); }
    function proof(size) {
      state.size = size;
      sizes.forEach(b=>b.setAttribute('aria-pressed', Number(b.dataset.oiSize)===size));
      $('.oi-proof code').textContent = `O.icon('${state.id}', ${size})`;
    }
    function choose(id,t=1) {
      state.id = id;
      glyph = glyphs[id];
      keys.forEach(b=>{
        const active = b.dataset.glyph===id;
        b.setAttribute('aria-pressed',active);
        b.tabIndex = active ? 0 : -1;
      });
      quick.value = id;
      $('.oi-wheel').classList.toggle('oi-moving',!!glyph.duration);
      $('.oi-caption h2').textContent = glyph.title;
      $('.oi-caption p').textContent = glyph.description;
      $('.oi-index').textContent = glyph.duration ? `${glyph.duration} ms` : '24 × 24';
      art.innerHTML = glyph.parts.map(ink).join('');
      paths = [...art.children];
      $('.oi-playback').hidden = $('.oi-phases').hidden = !glyph.duration;
      if (glyph.duration) phases.forEach((b,i)=>b.textContent=glyph.stages[i]);
      sizes.forEach(b=>{
        const n = Number(b.dataset.oiSize);
        b.innerHTML = `${O.icon(id,n)}<span>${n}</span>`;
        b.setAttribute('aria-label',`${n} pixels`);
      });
      proof(state.size);
      seek(t);
    }
    function contrast() {
      $('.oi-deck').classList.toggle('oi-dark',state.dark);
      $('.oi-deck').classList.toggle('oi-guides',state.grid);
      $('.oi-grid').setAttribute('aria-pressed',state.grid);
      $('.oi-polarity').setAttribute('aria-pressed',state.dark);
    }
    $('.oi-polarity').onclick = () => { state.dark=!state.dark; contrast(); };
    $('.oi-grid').onclick = () => { state.grid=!state.grid; contrast(); };
    $('.oi-svg').onclick = () => {
      stop();
      $('h3#oi-source-title').textContent = `${glyph.title} · ${state.size} px`;
      const text = $('.oi-source textarea');
      text.value = O.icon(state.id,state.size);
      source.showModal();
      text.focus();
      text.select();
    };
    $('.oi-source button').onclick = ()=>source.close();
    sizes.forEach(b=>b.onclick=()=>proof(Number(b.dataset.oiSize)));
    speed.value = String(state.speed);
    speed.onchange = ()=>state.speed=Number(speed.value);
    phases.forEach((b,i)=>b.onclick=()=>seek(i/2));
    slider.oninput = ()=>seek(Number(slider.value)/1000);
    slider.onpointerdown = stop;
    run.onclick = ()=>frame ? stop() : play();
    quick.onchange = ()=>choose(quick.value);
    function turn(e) {
      if (!glyph.duration || !dial.hasPointerCapture(e.pointerId)) return;
      const box = dial.getBoundingClientRect();
      const x = e.clientX - box.left - box.width/2;
      const y = e.clientY - box.top - box.height/2;
      const angle = Math.atan2(x,-y)*180/Math.PI;
      // Ignore the unmarked bottom wedge while turning across the end stops.
      if (Math.abs(angle)<155 && Math.hypot(x,y)>box.width*.15) sample(Math.min(1,Math.max(0,(angle+150)/300)));
    }
    dial.onpointerdown = e=>{
      if (!e.isPrimary || e.button!==0 || !glyph.duration) return;
      stop();
      dial.setPointerCapture(e.pointerId);
      turn(e);
    };
    dial.onpointermove = turn;
    dial.onlostpointercapture = transport;
    keys.forEach((b,i)=>{
      b.onclick = e => {
        choose(b.dataset.glyph);
        if (e.detail && quick.offsetWidth) root.scrollTop=0;
        if (glyph.duration && e.detail && !reduce.matches) play();
      };
      b.onkeydown = e => {
        const step = {ArrowRight:1,ArrowLeft:-1,ArrowDown:6,ArrowUp:-6,Home:-i,End:keys.length-1-i};
        if(!Object.hasOwn(step,e.key)) return;
        e.preventDefault();
        const target = keys[(i+step[e.key]+keys.length)%keys.length];
        choose(target.dataset.glyph);
        target.focus();
      };
    });
    reduce.addEventListener('change',stop);
    contrast();
    choose(state.id,state.t);
    return { destroy() { cancelAnimationFrame(frame); reduce.removeEventListener('change',stop); if (source.open) source.close(); } };
  });
})();
