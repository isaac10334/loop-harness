(() => {
  const O = window.Orbit;
  const icons = {right:'chevron-right',muted:'bell-off',sweep:'move-horizontal'};
  const icon = (id, size = 21) => O.icon(icons[id] || id, size);
  const button = (act, content, cls = '', label = '') =>
    `<button type="button" data-mob="${O.esc(act)}" class="mob-${cls || 'button'}"${label ? ` aria-label="${O.esc(label)}" title="${O.esc(label)}"` : ''}>${content}</button>`;
  const titles = {inbox:'Inbox', activity:'Activity', compare:'Compare', chat:'Conversation'};
  const options = {original:'Original', amber:'Amber', glacier:'Glacier', split:'Split', neither:'Neither'};
  const sample = 'I lose the path at the first turn. Can we keep the shoreline visible?';
  const replies = {
    pip:'What if the first light caught your eye just before the bend?',
    atlas:'I’d check clearance at the inside edge before widening the path.',
    echo:'A bell at the tower could help, but the route should also read with sound off.',
    mira:'I’d keep a little warmth in the center. The daylight view is the hard one.',
    nova:'The team is comparing lights and shoreline edges without changing the original.',
    sol:'We need the same camera and seed for a fair comparison.',
    kestrel:'I’d start with the first bend. That’s where the path drops out of sight.',
    forge:'Sharper edges make the shore visible. The trade-off is a tighter turn.',
  };

  function chart() {
    const lines = Array.from({length:28}, (_,i)=>{
      const d = i * 16;
      const edge = `M${45+d},-30 c-30,86 -195,100 -145,190 s243,3 215,107 s-210,36 -186,159 s157,63 166,134 s-88,63 -123,186`;
      return `<path d="${edge}" stroke-opacity="${i%5===0 ? .65 : .27}"/>`;
    }).join('');
    return `<svg class="mob-chart" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="#638f8e">
      <g>${lines}</g><g transform="translate(1200 700) rotate(180)">${lines}</g>
      <g transform="translate(137 125) rotate(13)" stroke="#88b7ad">
        <circle r="40" stroke-dasharray="1 4.236"/><circle r="32"/><path d="M-49 0h98M0-47v94M0-35l8 47L0 6l-8 6z"/><path d="M0-35v41l8 6z" fill="#88b7ad"/>
        <path d="M-3-52v-9l6 9v-9" stroke-width="1.5"/>
      </g>
      <path d="M-8 592Q198 482 244 527T380 504Q433 448 486 445T774 289Q924 290 962 341T1098 273T1220 230" stroke="#dcb68c" stroke-dasharray="6 7" stroke-width="1.5"/>
      <g stroke="#f2bb89" fill="#15292f" stroke-width="2"><circle cx="244" cy="527" r="5"/><circle cx="962" cy="341" r="5"/><circle cx="1098" cy="273" r="5"/></g>
    </svg>`;
  }

  O.register('mobile', root => {
    const $ = selector => root.querySelector(selector);
    const action = key => $(`[data-mob="${key}"]`);
    const name = id => id === 'room' ? 'Team room' : O.esc(O.name(id));
    const portrait = (id, size = 42) => `<span class="mob-face" aria-hidden="true">${id === 'room' ? icon('crew', 25) : O.avatar(id, size)}</span>`;
    const local = () => O.state.local.mobile ??= {
      page:'inbox', peer:'room', drafts:{}, size:root.clientWidth >= 640 && root.clientWidth < 940 ? 'tablet' : 'phone',
      view:'split', sweep:50, choice:'', voice:false, read:{},
    };
    let m = local(), previousRows, previousHistory, previousStep, pointerNavigation = false;
    const canSend = id => id === 'room' || O.state.people[id].grants.includes('Read shared evidence');
    const budget = () => O.roomBudget();
    const stop = new AbortController();
    const listen = (node, type, fn) => node.addEventListener(type, fn, {signal:stop.signal});
    const back = button('back', icon('back'), 'back', 'Back to inbox');
    const header = (text, end = '') => `<div class="mob-bar">${back}<h2 tabindex="-1">${text}</h2>${end}</div>`;
    const review = button('review', 'Jump to review', 'primary');
    root.innerHTML = `<div class="mob-bench">${chart()}
      <div class="mob-sizes" role="group" aria-label="Preview size">${['phone','tablet'].map(id => button(id,icon(id,19)+(id === 'phone' ? 'Phone' : 'Tablet'))).join('')}</div>
      <div class="mob-case"><div class="mob-screen">
        <section class="mob-inbox" aria-label="Agent inbox">
          <div class="mob-cover">
            <div class="mob-land" aria-hidden="true">${O.scene()}</div>
            <div class="mob-identity">${O.avatar('isaac',27)} Isaac</div>${button('mute', '', 'mute')}
            <div class="mob-summary">${button('progress', '<b>Lakeshore</b><span></span>', 'progress')}${button('run','','run')}</div>
            <div class="mob-track" aria-hidden="true"></div>
          </div>
          <div class="mob-bar"><h2 tabindex="-1">Inbox</h2>${button('talk', icon('mic',18)+' Voice', 'talk','Voice message to team room (simulation)')}</div>
          <div class="mob-roster mob-scroll"></div>
        </section>
        <section class="mob-activity" aria-label="Workday activity">
          ${header('Activity', button('hold','','hold'))}
          <div class="mob-scroll"><div class="mob-work"></div><div class="mob-feed"></div></div>
        </section>
        <section class="mob-compare" aria-label="Compare routes">
          ${header('Compare', '<span>Seed 72</span>')}
          <div class="mob-scroll">
            <div class="mob-proof" data-view="original">
              ${['original','amber','glacier'].map(key => `<div class="mob-${key}">${O.scene(key)}</div>`).join('')}
              <div class="mob-divide" aria-hidden="true"><span>${icon('sweep',24)}</span></div>
              <input type="range" name="sweep" min="0" max="100" aria-label="Reveal Amber over Glacier">
            </div>
            <div class="mob-views" role="group" aria-label="Same camera view">${['original','amber','glacier','split'].map(id=>button('view-'+id,options[id])).join('')}</div>
            <div class="mob-decision"></div>
          </div>
          <div class="mob-confirm"></div>
        </section>
        <section class="mob-chat" aria-label="Conversation">
          ${header('', button('interrupt','','hold'))}
          <div class="mob-log mob-scroll" role="log" aria-label="Conversation history"></div>
          ${button('notice','','notice')}
          <div class="mob-info"></div>
          <form class="mob-compose">
            <div class="mob-voice" hidden>
              <div><strong>Simulated voice</strong>${button('cancel',icon('close'),'cancel','Cancel simulated voice')}</div>
              <div class="mob-wave" aria-hidden="true">${[2,6,3,5,11,19,12,6,7,5,2,4,11,17,20,16,7,10,4,2,5,8,13,8,10,4,3,6,3,2,9,13,19,6,7,10,6,2,4,6,2].map(h=>`<i style="height:${h}px"></i>`).join('')}</div>
              <p>“${sample}”</p>${button('insert','Use transcript','primary')}
            </div>
            <div class="mob-input">${button('mic',icon('mic'),'mic','Simulate voice message')}<textarea name="message" rows="1" placeholder="Write a message…" autocomplete="off" aria-label="Message"></textarea><button class="mob-send" aria-label="Send message" type="submit">${icon('send')}</button></div>
          </form>
        </section>
        <nav class="mob-nav" aria-label="Companion">${['inbox','activity','compare'].map(id=>button(id,icon(id,22)+titles[id])).join('')}</nav>
        <span class="mob-live" aria-live="polite"></span>
      </div></div>
    </div>`;
    const bench = $('.mob-bench'), screen = $('.mob-screen'), input = $('textarea'), range = $('input[type=range]');
    const announce = text => { $('.mob-live').textContent = text; };
    const tablet = () => m.size === 'tablet' && root.clientWidth >= 640;
    function setPage(page, focus = true) {
      if (page !== 'chat') m.voice = false;
      m.page = page;
      const current = tablet() && page === 'inbox' ? 'activity' : page;
      bench.dataset.size = tablet() ? 'tablet' : 'phone';
      const previous = screen.dataset.page;
      screen.dataset.page = current;
      if (focus && pointerNavigation && current !== previous && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const panel = $(`.mob-${current}`);
        panel.getAnimations().forEach(animation=>animation.cancel());
        panel.animate([{transform:`translateX(${current==='inbox' ? -12 : 12}px)`,opacity:.65}, {transform:'none',opacity:1}],
          {duration:180,easing:'cubic-bezier(.16,1,.3,1)'});
      }
      for (const id of ['phone','tablet']) action(id).setAttribute('aria-pressed', String(id === m.size));
      for (const id of ['inbox','activity','compare']) {
        if (current === id) action(id).setAttribute('aria-current','page');
        else action(id).removeAttribute('aria-current');
      }
      if (focus) $(`.mob-${current} h2`).focus({preventScroll:true});
    }
    function chatMessages(peer) {
      return O.state.messages.filter(msg => peer === 'room' ? msg.to === 'room' :
        (msg.from === peer && msg.to === 'isaac') || (msg.from === 'isaac' && msg.to === peer));
    }
    function summary() {
      const s = O.state, done = s.tasks.filter(t => O.status(t) === 'verified').length;
      const held = budget().held, running = !s.paused, ready = s.step >= 10, muted = s.muted;
      const label = ready ? s.decision ? 'See preference' : 'Review routes' : running ? 'Interrupt' : held || s.step ? 'Resume day' : 'Start day';
      const status = ready ? s.decision ? 'Preference recorded' : 'Your call' : running ? 'Running' : held || s.step ? 'Paused' : 'Ready';
      const note = held ? 'Replies held' : s.step === 7 ? O.events[s.step].title : `${done} of ${s.tasks.length} verified`;
      action('progress').querySelector('span').textContent = `${status} · ${note}`;
      action('run').innerHTML = icon(ready ? 'compare' : running ? 'pause' : 'play',22);
      action('run').setAttribute('aria-label',label);
      action('run').title = label;
      action('mute').innerHTML = icon(muted ? 'muted' : 'bell');
      action('mute').title = muted ? 'Unmute routine chatter' : 'Mute routine chatter';
      action('mute').setAttribute('aria-label',action('mute').title);
      action('mute').setAttribute('aria-pressed', String(muted));
      for (const id of ['hold','interrupt']) {
        action(id).textContent = held ? 'Resume team' : 'Interrupt';
        action(id).setAttribute('aria-label',held ? 'Resume team' : 'Interrupt team');
      }
      $('.mob-track').innerHTML = s.tasks.map(t=>`<i data-status="${O.status(t)}"></i>`).join('');
      action('activity').classList.toggle('mob-pending',s.step === 7);
      action('compare').classList.toggle('mob-pending',s.step === 9 || s.step === 10);
    }
    function inbox() {
      const s = O.state;
      const peers = [...new Set(['room',s.selected,...Object.keys(s.people)])].filter(id=>id !== 'isaac');
      const threads = peers.map(id=>{
        const messages = chatMessages(id);
        if (m.page === 'chat' && id === m.peer) m.read[id] = messages.length;
        const unread = messages.slice(m.read[id] || 0).filter(msg=>msg.from !== 'isaac' && (id !== 'room' || !s.muted)).length;
        return {id, latest:messages.at(-1), unread};
      });
      const total = threads.reduce((sum,t)=>sum+t.unread,0);
      action('inbox').classList.toggle('mob-pending',total > 0);
      action('inbox').setAttribute('aria-label',total ? `Inbox, ${total} unread` : 'Inbox');
      threads.sort((a,b) => s.messages.indexOf(b.latest) - s.messages.indexOf(a.latest));
      const events = O.events.slice(0,s.step+1);
      const rows = threads.map(({id,latest,unread})=>{
        const fallback = id === 'room' ? events.at(-1).title : events.findLast(e=>e.actor===id)?.text || s.people[id].role;
        const copy = latest ? `${latest.from === 'isaac' ? 'You: ' : id === 'room' ? name(latest.from)+': ' : ''}${O.esc(latest.text)}` : O.esc(fallback);
        const preview = m.drafts[id] ? `<em>Draft:</em> ${O.esc(m.drafts[id])}` : copy;
        const badge = unread ? `<span class="mob-unread">${unread}<span class="mob-live"> unread</span></span>` : icon('right',17);
        return button('peer-'+id,`${portrait(id)}<span><strong>${name(id)}</strong><span>${preview}</span></span>${badge}`,'row');
      }).join('');
      const roster = $('.mob-roster');
      if (rows !== previousRows) roster.innerHTML = previousRows = rows;
      roster.querySelector('.mob-selected')?.classList.remove('mob-selected');
      action('peer-'+m.peer)?.classList.toggle('mob-selected',m.page==='chat');
    }
    function activity() {
      const s = O.state, current = O.events[s.step], f = O.forecast();
      const work = $('.mob-work');
      work.innerHTML = `<div class="mob-now"><div><h3>${O.esc(current.title)}</h3><p>${O.esc(current.text)}</p></div>
        ${budget().held ? `<strong>${s.paused ? 'Day paused' : 'Day running'} · Replies held</strong>` : ''}
        ${s.step >= 9 ? button('review',s.decision ? 'See preference' : 'Review evidence','primary') :
        button('play',s.paused ? (s.step || budget().held ? 'Resume day' : 'Start day') : 'Pause day','primary')}</div>
        <div class="mob-forecast"><strong>Day estimate</strong><span>${Math.round(f.low)}–${Math.round(f.high)} min</span></div>
        ${s.tasks.map(t=>button('task-'+t.id,`${portrait(t.owner,32)}<span>${O.esc(t.title)}<small>${name(t.owner)}</small></span><span data-status="${O.status(t)}">${O.status(t)}</span>`,'task')).join('')}`;
      $('.mob-feed').innerHTML = `<h3>Recent activity</h3>${O.events.slice(0,s.step+1).reverse().map(e=>
        `<div>${portrait(e.actor,32)}<p><strong>${name(e.actor)}</strong> ${O.esc(e.text)}</p></div>`).join('')}`;
    }
    function sweep(value) {
      m.sweep = Number(value);
      range.value = value;
      range.setAttribute('aria-valuetext',`${value}% Amber, ${100-value}% Glacier`);
      $('.mob-proof').style.setProperty('--mob-split',value+'%');
    }
    function view() {
      const key = O.state.step < 9 ? 'original' : m.view;
      $('.mob-proof').dataset.view = key;
      $('.mob-views').hidden = O.state.step < 9;
      for (const id of ['original','amber','glacier','split']) action('view-'+id).setAttribute('aria-pressed', String(key===id));
      sweep(m.sweep);
    }
    function comparison() {
      const s = O.state, field = $('.mob-decision');
      view();
      if (s.step < 9) {
        $('.mob-confirm').replaceChildren();
        m.choice = '';
        field.innerHTML = `<h3>Can players find the tower?</h3><p>${O.esc(O.goal)}</p><p>The original is active. Amber and Glacier need the same replay before we can compare them.</p>${review}`;
        return;
      }
      const reasons = {amber:'Warm lights fade in daylight.',glacier:'Clear edges leave less room.',neither:'The first turn is still unclear.'};
      const score = n => `<span class="mob-score"><i aria-hidden="true" style="--mob-hits:${n}"></i>${n}/12</span>`;
      const facts = `<h3>Tower reached</h3><p class="mob-baseline">Original · Simulated ${score(5)}</p>`;
      const choices = Object.keys(reasons).map(key => {
        const text = `<span><strong>${options[key]}</strong>${key==='neither' ? '' : score(key==='amber' ? 9 : 10)}<small>${reasons[key]}</small></span>`;
        return s.step === 10 ? button('pick-'+key,text,'pick') : `<div class="mob-result">${text}</div>`;
      }).join('');
      field.innerHTML = facts+choices;
      $('.mob-confirm').innerHTML = s.decision ? `<p class="mob-saved">${icon('check')} Isaac chose ${options[s.decision]}. Original still active.</p>${button('learn','See learning','primary')}` :
        s.step === 9 ? button('review','Choose a preference','primary') : `<p>The original stays active.</p>${button('results','See results &amp; choose','primary')}${button('save','','primary')}`;
      if (s.step === 10) choose(m.choice);
      else m.choice = '';
    }
    function choose(key) {
      m.choice = key;
      for (const id of ['amber','glacier','neither']) action('pick-'+id).setAttribute('aria-pressed', String(key===id));
      action('save').disabled = !key;
      action('save').textContent = key ? `Record preference: ${options[key]}` : 'Pick a preference';
    }
    function conversation(open = false) {
      if (m.page !== 'chat') return;
      const id = m.peer, s = O.state, group = id === 'room', agent = !group && !s.people[id].human;
      const {held,left,limit} = budget();
      $('.mob-chat h2').innerHTML = portrait(id,32)+`<span>${name(id)}</span>`;
      const log = $('.mob-log');
      const messages = chatMessages(id);
      const notes = O.events.slice(0,s.step+1).map((e,step)=>({from:e.actor,text:e.text,step,note:true})).filter(e =>
        group ? !s.muted || [7,9,10,11].includes(e.step) : e.from === id && (!s.muted || e.step >= 7));
      const text = [...notes,...messages].sort((a,b)=>a.step-b.step);
      const history = text.length ? text.map(msg=>{
        const mine = msg.from === 'isaac';
        const author = mine ? 'You' : name(msg.from);
        if (msg.note) return `<div class="mob-note">${icon('activity',16)}<div><strong>${O.esc(O.events[msg.step].title)} · ${author}</strong><p>${O.esc(msg.text)}</p></div></div>`;
        return `<div class="mob-bubble" data-from="${mine ? 'me' : 'peer'}"><strong>${author}</strong><p>${O.esc(msg.text)}</p></div>`;
      }).join('') :
        `<div class="mob-contact">${portrait(id,64)}<strong>${name(id)}</strong><span>${group ? 'Routine chatter muted' : O.esc(s.people[id].role)}</span></div>`;
      const follow = open || log.scrollHeight - log.clientHeight - log.scrollTop < 24;
      if (previousHistory !== history) log.innerHTML = previousHistory = history;
      const notice = action('notice');
      notice.hidden = m.voice || ![7,9,10].includes(s.step);
      notice.textContent = s.step === 7 ? O.events[7].title : s.step === 9 ? 'Evidence ready · Compare' : 'Your call · Review routes';
      $('.mob-voice').hidden = !m.voice;
      if (open) input.value = m.drafts[id] || '';
      $('.mob-send').disabled = !input.value.trim() || !canSend(id);
      $('.mob-info').textContent = !canSend(id) ? 'Not sent. Shared evidence access is required.' : held ? `${s.paused ? 'Day paused' : 'Day running'} · Replies held` : agent && !O.roomCanReply(id) ? 'Replies paused. Check limits in Team room.' :
        group ? `Team room · ${s.muted ? 'Routine chatter muted' : 'Shared with everyone'}` : agent ? `Simulated replies · ${left} of ${limit} left` : 'Direct message from Isaac';
      action('mic').setAttribute('aria-expanded',String(m.voice));
      if (follow) log.scrollTop = log.scrollHeight;
    }
    function openPeer(id, voice = false) {
      m.peer = id;
      m.voice = voice;
      setPage('chat');
      conversation(true);
      inbox();
      if (voice) action('insert').focus({preventScroll:true});
    }
    function interruptTeam() {
      O.roomHold(true);
      announce('Day paused. Replies held.');
    }
    function toggleTeam() {
      if (!budget().held) return interruptTeam();
      O.roomHold(false);
      announce('Team replies resumed.');
    }
    function update(reason) {
      const before = document.activeElement;
      const key = before?.dataset.mob;
      const parent = before?.closest('.mob-screen > section');
      const fresh = m !== local();
      if (fresh) m = local();
      const entering = O.state.step === 10 && (previousStep !== 10 || reason === 'decision');
      previousStep = O.state.step;
      const reviewNow = entering && before !== input && !m.voice;
      setPage(reviewNow ? 'compare' : m.page, reviewNow && screen.contains(before));
      if (reviewNow) $('.mob-compare .mob-scroll').scrollTop = 0;
      summary();
      inbox();
      activity();
      comparison();
      conversation(fresh);
      if (key && !before.isConnected && !fresh && !reviewNow && screen.contains(parent)) {
        const next = parent?.querySelector(`[data-mob="${CSS.escape(key)}"]`) || parent?.querySelector('h2');
        next?.focus({preventScroll:true});
      }
      if (reason==='step' && [7,9,10,11].includes(O.state.step)) announce(O.events[O.state.step].text);
    }
    listen(root,'click',e=>{
      const hit = e.target.closest('button[data-mob]');
      if (!hit) return;
      pointerNavigation = e.detail > 0;
      queueMicrotask(()=>{ pointerNavigation = false; });
      const key = hit.dataset.mob, s = O.state;
      if (key.startsWith('peer-')) openPeer(key.slice(5));
      else if (key.startsWith('task-')) openPeer(s.tasks.find(t=>t.id===key.slice(5)).owner);
      else if (key.startsWith('view-')) { m.view = key.slice(5); view(); }
      else if (key.startsWith('pick-')) choose(key.slice(5));
      else if (key in titles) { setPage(key); inbox(); }
      else if (key==='back') {
        const id = m.page === 'chat' ? 'peer-'+m.peer : m.page;
        setPage('inbox');
        inbox();
        action(id)?.focus();
      } else if (key==='phone' || key==='tablet') { m.size = key; setPage(m.page,false); }
      else if (key==='progress' || key==='notice') setPage(s.step>=9 ? 'compare' : 'activity');
      else if (key==='run') {
        if (s.step >= 10) setPage('compare');
        else if (s.paused) O.play();
        else interruptTeam();
      } else if (key==='play') {
        if (s.paused) O.play();
        else O.pause();
      } else if (key==='hold' || key==='interrupt') toggleTeam();
      else if (key==='review') {
        if (s.step < 10) O.seek(10);
        setPage('compare');
        $('.mob-compare .mob-scroll').scrollTop = 0;
      } else if (key==='results') {
        const scroll = $('.mob-compare .mob-scroll');
        scroll.scrollTop+=action('pick-amber').getBoundingClientRect().top-scroll.getBoundingClientRect().top;
        action('pick-amber').focus({preventScroll:true});
      } else if (key==='save' && m.choice && O.decide(m.choice)) {
        $('.mob-saved')?.scrollIntoView({block:'nearest'});
      } else if (key==='learn') O.open('learning');
      else if (key==='mute') {
        s.muted = !s.muted;
        O.emit('mute');
        announce(s.muted ? 'Routine chatter muted.' : 'Routine chatter restored.');
      } else if (key==='talk') openPeer('room',true);
      else if (key==='mic' || key==='cancel' || key==='insert') {
        m.voice = key === 'mic' && !m.voice;
        conversation();
        if (key==='insert') {
          input.value = [input.value.trimEnd(),sample].filter(Boolean).join(' ');
          input.dispatchEvent(new Event('input'));
          input.focus();
        } else action(m.voice ? 'insert' : 'mic').focus();
      }
    });
    listen(range,'input',()=>sweep(range.value));
    listen(input,'input',()=>{
      m.drafts[m.peer] = input.value;
      $('.mob-send').disabled = !input.value.trim() || !canSend(m.peer);
    });
    listen(root,'keydown',event=>{
      if (event.isComposing) return;
      if (event.key==='Escape' && m.page==='chat') {
        if (m.voice) action('cancel').click();
        else if (tablet()) setPage('activity');
        else action('back').click();
        event.stopPropagation();
      }
      if (event.target === input && event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        input.form.requestSubmit();
      }
    });
    listen(input.form,'submit',event=>{
      event.preventDefault();
      const id = m.peer, text = input.value.trim();
      if (!text || !canSend(id)) return;
      m.voice = false;
      delete m.drafts[id];
      O.say('isaac',id,text);
      if (id !== 'room' && !O.state.people[id].human && O.roomSpend(id)) {
        const task = O.state.tasks.find(t=>t.owner === id);
        const status = task ? `“${task.title}” is ${O.status(task)}.` : O.events[O.state.step].text;
        const evidence = O.state.step >= 9 ? O.events[9].text : 'We need both routes and the replay before comparing results.';
        const answer = /\b(evidence|results|score|runs)\b/i.test(text) ? evidence :
          /\b(status|progress|update|blocked)\b/i.test(text) ? status : replies[id] || (task ? status : `I’ll watch the first turn. ${evidence}`);
        O.say(id,'isaac',answer);
      }
      conversation(true);
      input.focus({preventScroll:true});
    });
    const resize = new ResizeObserver(()=>setPage(m.page,false));
    resize.observe(root);
    update();
    conversation(true);
    return {update,destroy() { resize.disconnect(); stop.abort(); }};
  });
})();
