(() => {
  'use strict';
  const O = window.Orbit;
  const {icons, aliases: legacy, license} = O.lucide;
  const studio = {
    delegate: ['user-round-plus','Delegation','Send the brief to a teammate. Keep the reporting line intact.'],
    collaborate: ['users-round','Collaboration','Two people contribute to the same task without changing its owner.'],
    permission: ['shield-check','Permission','A reviewer grants one requested action. Other limits stay in place.'],
    block: ['circle-stop','Blocking','The route stops at a missing dependency. Work stays queued.'],
    recover: ['rotate-ccw','Recovery','Resume from the last good checkpoint, then verify the result.'],
    fork: ['git-branch','Forking','Branch from one checkpoint to test two alternatives independently.'],
    provider: ['arrow-left-right','Provider switch','Move the active connection from Finch to Heron. Keep the same brief.'],
    decompose: ['network','Decomposition','Break a large task into three smaller, separately estimable tasks.'],
    handoff: ['send-horizontal','Handoff','Transfer the work and its context. The receiving side takes ownership.'],
    merge: ['git-merge','Merge evidence','Bring two trial results together for comparison. Neither goes live.'],
    verify: ['list-checks','Verification','Check the evidence before marking the task complete.'],
    learn: ['book-open-check','Learning','Record a human preference for the next estimate, not a release.'],
    agent: ['bot','Agent','A software teammate with its own profile and limits.'],
    human: ['user-round','Human','A person who can direct the rehearsal.'],
    team: ['users','Reporting lines','Who reports to whom, independent of permissions.'],
    message: ['messages-square','Team room','Discuss a shared brief or message one teammate.'],
    brief: ['clipboard-list','Brief','The goal and the constraints for this rehearsal.'],
    plan: ['chart-gantt','Plan','Arrange tasks by dependency and estimated duration.'],
    clock: ['clock','Elapsed time','Minutes in the simulated workday.'],
    cost: ['coins','Cost','Estimated spend in fictional credits.'],
    evidence: ['scan-eye','Evidence','Replay a trace from a known checkpoint.'],
    compare: ['columns-2','Compare','Look at two routes from the same viewpoint.'],
    tower: ['castle','Causeway','The navigation target in the Lakeshore trial.'],
    foundry: ['anvil','Foundry','Adjust an agent’s body, voice and work style.'],
    mobile: ['smartphone','Companion','Review a decision from a phone.'],
    materials: ['layers','Materials','Change the surface and look at the light response.'],
    icons: ['shapes','Icons','Inspect a mark at size or step through a transition.'],
    sound: ['audio-lines','Sound','Listen to cues from the rehearsal.'],
    xray: ['scan','X-ray','Inspect the path and the cause behind an event.'],
    bodies: ['user-round-cog','Bodies','Compare expressive forms for the same teammate.'],
    play: ['play','Play','Start or resume playback.'],
    pause: ['pause','Pause','Hold the current frame.'],
    replay: ['rotate-ccw','Replay','Return to the beginning of the sequence.'],
    next: ['step-forward','Next','Advance to the next event.'],
    back: ['arrow-left','Back','Return to the previous view.'],
    close: ['x','Close','Dismiss the current view.'],
    settings: ['settings','Settings','Tune the current instrument.'],
    inspect: ['zoom-in','Inspect','See the details behind a signal.'],
    mute: ['volume-x','Mute','Hide routine chatter without hiding decisions.'],
    mic: ['mic','Voice','Use the simulated voice composer.'],
    send: ['send','Send','Deliver a message to the selected recipient.'],
    check: ['check','Confirm','Accept the displayed choice.']
  };
  const aliases = {scene:'tower',org:'team',room:'message',learning:'learn',blocked:'block',
    blocking:'block',recovery:'recover',delegation:'delegate',collaboration:'collaborate',switch:'provider',
    'provider-switch':'provider',split:'decompose',decomposition:'decompose',forking:'fork',crew:'team',phone:'mobile'};
  const own = (map,key) => Object.hasOwn(map,key) ? map[key] : undefined;
  function resolve(name) {
    const key = typeof name === 'string' ? name : '';
    const id = key.startsWith('lucide:') ? key.slice(7) : own(studio,own(aliases,key) ?? key)?.[0] ?? key;
    return Object.hasOwn(icons,id) ? id : own(legacy,id) ?? studio.icons[0];
  }
  const attrs = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  function svg(name,size,stroke=2,color='currentColor',metadata='') {
    const px = Number.isFinite(size) && size > 0 ? size : 20;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" ${attrs} stroke-width="${stroke}" color="${color}">${icons[resolve(name)][0]}${metadata}</svg>`;
  }
  O.icon = (name,size=20) => svg(name,size);
  const names = Object.keys(studio);
  const library = Object.keys(icons).map(name=>resolve(name)===name ? name : 'lucide:'+name);
  O.iconNames = Object.freeze([...new Set([...names,...library])]);

  // Local direction, never vendor animation. Index arrays follow Lucide 1.96.0 layer order.
  // Draw the changed layers only. Negative indexes draw from the far end (one-based).
  const gestures = {
    delegate:[3,4], collaborate:[3], permission:[2], block:[2], recover:[1,2], fork:[-1,2],
    provider:[-2,1,-4,3], decompose:[5,4,2,1], handoff:[-1,2], merge:[3,1], verify:[5,4], learn:[2]
  };
  const categories = {
    'Arrows': /arrow|chevron|direction|navigation/,
    'Files': /file|folder|document|archive/,
    'People': /user|person|people|team|contact/,
    'Devices': /monitor|phone|tablet|computer|laptop|keyboard/,
    'Layout': /layout|panel|align|grid|column/,
    'Media': /audio|video|music|playback|camera|image/,
    'Development': /git|code|terminal|developer|programming/,
    'Nature': /plant|tree|animal|weather|nature/,
    'Travel': /transport|travel|map|vehicle|plane/
  };
  const synonyms = {};
  for (const [key,id] of Object.entries({...legacy,...aliases})) (synonyms[id] ??= []).push(key);
  const searchText = id => [id,resolve(id),...studio[id]??[],...icons[resolve(id)][1],...synonyms[id]??[]].join(' ').toLowerCase();
  const terms = new Map(O.iconNames.map(id=>[id,searchText(id)]));
  const shortLabels = {collaborate:'join',permission:'permit',decompose:'split'};
  const perPage = 42;
  const ticks = Array.from({length:101},(_,i)=>`<path transform="rotate(${i*3-150})" d="M0 -149v${i%10===0 ? 12 : i%5===0 ? 8 : 4}"/>`).join('');
  O.register('icons', root => {
    const state = O.state.local.icons ??= {id:'fork', speed:.5, t:1, grid:true, dark:false, size:20, stroke:2, color:null, category:'All', query:'', page:0};
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const $ = sel => root.querySelector(sel);
    const all = sel => [...root.querySelectorAll(sel)];
    root.innerHTML = `<div class="oi-deck">
      <div class="oi-reader">
        <div class="oi-glass">
          <div class="oi-caption"><div aria-live="polite"><h2></h2><p></p></div>
            <div class="oi-switches">
              <button class="oi-grid" aria-label="Construction grid" title="Construction grid"><svg ${attrs} stroke-width="2" width="18" height="18"><path d="M3 8h18M3 16h18M8 3v18m8-18v18"/></svg></button>
              <button class="oi-polarity" aria-label="Reverse contrast" title="Reverse contrast"><svg ${attrs} stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 0 0 18Z"/></svg></button>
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
        <div class="oi-tools">
          <label>Stroke <input type="range" min="1" max="3" step="0.25" aria-label="Stroke width"><output></output></label>
          <label>Ink <input type="color" aria-label="Ink color"></label><button class="oi-reset">Reset ink</button>
        </div>
        <div class="oi-proof"><div class="oi-sizes" role="group" aria-label="SVG size in pixels">${[16,20,24,32].map(size=>`<button data-oi-size="${size}"></button>`).join('')}</div><code></code><button class="oi-svg" aria-haspopup="dialog">SVG</button></div>
        <dialog class="oi-source" aria-labelledby="oi-source-title"><div><h3 id="oi-source-title"></h3><button aria-label="Close source">${O.icon('close')}</button></div>
          <textarea readonly aria-label="Static SVG source" spellcheck="false"></textarea>
          <p>Lucide 1.96.0 · ISC / Feather MIT. Keep the included notices.</p>
          <button class="oi-copy">Copy SVG</button> <a download>Save SVG</a></dialog>
      </div>
      <div class="oi-rack">
        <div class="oi-filters"><input type="search" aria-label="Search icons" placeholder="Search Lucide & Orbit…">
          <select aria-label="Icon category">${['All','Orbit','Motion','Lucide',...Object.keys(categories)].map(c=>`<option>${c}</option>`).join('')}</select></div>
        <div class="oi-nav"><span role="status"></span><button aria-label="Previous page">${O.icon('chevron-left')}</button><button aria-label="Next page">${O.icon('chevron-right')}</button></div>
        <div class="oi-keys" role="group" aria-label="Choose an icon using the arrow keys"></div>
      </div>
    </div>`;
    const slider = $('.oi-playback input');
    const speed = $('.oi-playback select');
    const dial = $('.oi-scrub');
    const search = $('.oi-filters input');
    const filter = $('.oi-filters select');
    const [prev,next] = all('.oi-nav button');
    const stroke = $('.oi-tools input[type=range]');
    const ink = $('.oi-tools input[type=color]');
    const run = $('.oi-run');
    const source = $('.oi-source');
    const phases = all('.oi-phases button');
    let keys = [], matches = [];
    const sizes = all('[data-oi-size]');
    const art = $('.oi-art');
    let glyph, frame, paths;

    function sample(t) {
      state.t = t;
      paths.forEach((part,i)=>{
        const u = Math.max(0,Math.min(1,t*paths.length-i));
        part.node.style.strokeDashoffset = part.direction*(1-u*u*(3-2*u));
        part.node.style.opacity = Math.min(1,u*8);
      });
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
      const [name,title,description] = studio[id] ?? [resolve(id),resolve(id),icons[resolve(id)][1].slice(0,5).join(', ')];
      glyph = {title,description,duration:800,stages:['Start','Drawing','Rest']};
      keys.forEach(b=>{
        const active = b.dataset.glyph===id;
        b.setAttribute('aria-pressed',active);
        b.tabIndex = active ? 0 : -1;
      });
      if (keys.length && !keys.some(b=>b.tabIndex===0)) keys[0].tabIndex=0;
      $('.oi-wheel').classList.toggle('oi-moving',!!glyph.duration);
      $('.oi-caption h2').textContent = glyph.title;
      $('.oi-caption p').textContent = (studio[id] ? 'Lucide / '+name+' · ' : 'Lucide · ')+description;
      $('.oi-index').textContent = glyph.duration ? `${glyph.duration} ms` : '24 × 24';
      art.innerHTML = icons[name][0];
      const layers = gestures[id] ?? Array.from(art.children,(_,i)=>i+1);
      paths = layers.map(index=>{
        const node = art.children[Math.abs(index)-1];
        node.setAttribute('pathLength',1);
        node.style.strokeDasharray = '1 1';
        return {node,direction:Math.sign(index)};
      });
      $('.oi-playback').hidden = $('.oi-phases').hidden = !glyph.duration;
      if (glyph.duration) phases.forEach((b,i)=>b.textContent=glyph.stages[i]);
      styleProof();
      seek(t);
    }
    function styleProof() {
      art.style.color = state.color ?? "";
      art.setAttribute("stroke-width",state.stroke);
      stroke.value = state.stroke;
      $(".oi-tools output").value = state.stroke;
      ink.value = state.color ?? (state.dark ? "#9ce6d6" : "#0e353b");
      sizes.forEach(b=>{
        const n = Number(b.dataset.oiSize);
        b.innerHTML = `${svg(state.id,n,state.stroke,state.color ?? undefined)}<span>${n}</span>`;
        b.setAttribute('aria-label',`${n} pixels`);
      });
      proof(state.size);
    }
    ink.oninput = ()=>{ state.color=ink.value; styleProof(); };
    stroke.oninput = ()=>{ state.stroke=Number(stroke.value); styleProof(); };
    $('.oi-reset').onclick = ()=>{ state.stroke=2; state.color=null; styleProof(); };
    function contrast() {
      $('.oi-deck').classList.toggle('oi-dark',state.dark);
      $('.oi-deck').classList.toggle('oi-guides',state.grid);
      $('.oi-grid').setAttribute('aria-pressed',state.grid);
      $('.oi-polarity').setAttribute('aria-pressed',state.dark);
    }
    $('.oi-polarity').onclick = () => { state.dark=!state.dark; contrast(); styleProof(); };
    $('.oi-grid').onclick = () => { state.grid=!state.grid; contrast(); };
    $('.oi-svg').onclick = () => {
      stop();
      $('h3#oi-source-title').textContent = `${glyph.title} · ${state.size} px`;
      const text = $('.oi-source textarea');
      text.value = svg(state.id,state.size,state.stroke,state.color ?? undefined,
        '<metadata><![CDATA['+license+']]></metadata>');
      const download = $('.oi-source a');
      download.download = resolve(state.id)+'.svg';
      download.href = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(text.value);
      $('.oi-copy').textContent = 'Copy SVG';
      source.showModal();
      text.focus();
      text.select();
    };
    $('.oi-copy').onclick = async e=>{
      const button = e.currentTarget;
      const text = $('.oi-source textarea');
      text.focus();
      text.select();
      try { await navigator.clipboard.writeText(text.value); button.textContent='Copied'; }
      catch { button.textContent='Press Ctrl/Cmd + C'; }
    };
    $('.oi-source button').onclick = ()=>source.close();
    sizes.forEach(b=>b.onclick=()=>proof(Number(b.dataset.oiSize)));
    speed.value = String(state.speed);
    speed.onchange = ()=>state.speed=Number(speed.value);
    phases.forEach((b,i)=>b.onclick=()=>seek(i/2));
    slider.oninput = ()=>seek(Number(slider.value)/1000);
    slider.onpointerdown = stop;
    run.onclick = ()=>frame ? stop() : play();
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
    function renderPage() {
      const start = state.page*perPage;
      const ids = matches.slice(start,start+perPage);
      prev.disabled = !start;
      next.disabled = start+ids.length>=matches.length;
      $('.oi-nav span').textContent = ids.length ? `${start+1}–${start+ids.length} of ${matches.length}` : 'No icons. Try another search.';
      $('.oi-keys').innerHTML = ids.map(id=>{
        const label = studio[id]?.[1] ?? resolve(id);
        return `<button data-glyph="${id}" title="${label}" aria-label="${label}" aria-pressed="${state.id===id}" tabindex="-1">${O.icon(id,24)}<span>${studio[id] ? shortLabels[id] ?? id : label}</span></button>`;
      }).join('');
      keys = all('[data-glyph]');
      if (!keys.length) return;
      (keys.find(b=>b.dataset.glyph===state.id) ?? keys[0]).tabIndex=0;
      keys.forEach((b,i)=>{
        b.onclick = e=>{
          choose(b.dataset.glyph);
          if (e.detail && $('.oi-rack').offsetTop>$('.oi-reader').offsetTop) root.scrollTop=0;
          if (e.detail && !reduce.matches) play();
        };
        b.onkeydown = e=>{
          const step = {ArrowRight:1,ArrowLeft:-1,ArrowDown:6,ArrowUp:-6,Home:-i,End:keys.length-1-i};
          if(!Object.hasOwn(step,e.key)) return;
          e.preventDefault();
          const target = keys[(i+step[e.key]+keys.length*6)%keys.length];
          choose(target.dataset.glyph);
          target.focus();
        };
      });
    }
    function filterIcons() {
      const category = state.category = filter.value;
      state.query = search.value;
      const words = state.query.trim().toLowerCase().split(/\s+/);
      const pool = category==='All' ? O.iconNames : category==='Orbit' ? names : category==='Motion' ? Object.keys(gestures) : library;
      matches = pool.filter(id=>words.every(word=>terms.get(id).includes(word)) &&
        (!categories[category] || categories[category].test(terms.get(id))));
      renderPage();
    }
    prev.onclick = ()=>{state.page--; renderPage();};
    next.onclick = ()=>{state.page++; renderPage();};
    search.value = state.query;
    filter.value = state.category;
    search.oninput = filter.onchange = ()=>{ state.page=0; filterIcons(); };
    filterIcons();
    reduce.addEventListener('change',stop);
    contrast();
    choose(state.id,state.t);
    return { destroy() { cancelAnimationFrame(frame); reduce.removeEventListener('change',stop); if (source.open) source.close(); } };
  });
})();
