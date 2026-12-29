(() => {
  const O = window.Orbit;
  const task = id => O.state.tasks.find(t=>t.id===id);
  const owner = id => task(id).owner;
  const pins = {
    turn: { label:'First turn', task:'amber', question:'What should your eye follow?',
      brief:'Compare center lights with a sharper edge.', voice:'I lose the path at the first turn. Can we guide the eye without a tutorial?' },
    clearance: { label:'Shoreline', task:'glacier', question:'How much room does a player have?',
      brief:'Check controller clearance on the inside bend.', voice:'Hold the shoreline change until we’ve checked the inside bend with a controller.' },
    handoff: { label:'Tower', task:'compare', question:'Did players reach the tower?',
      brief:'Compare tower arrivals from the same approach.', voice:'Show me the same approach in all three versions, including the misses.' },
  };
  const lenses = {original:'Original', amber:'Amber', glacier:'Glacier'};
  const read = id => O.state.people[id]?.grants.includes('Read shared evidence');
  const room = () => O.state.local.room ??= {
    held:false, left:8, limit:8, thread:'turn', lens:'original', as:'isaac',
    drafts:{}, meta:{}, clean:false, delegate:null, review:'pin',
  };

  // The phone shares this channel. A human can still speak when agents have stopped.
  O.roomHold = held => {
    room().held = Boolean(held);
    if (held) O.pause();
    O.emit('room');
  };
  O.roomBudget = () => {
    const {left,limit,held} = room();
    return {left,limit,held};
  };
  O.roomCanReply = id => !room().held && room().left > 0 && read(id) && !O.state.people[id].human;
  O.roomSpend = id => {
    if (!O.roomCanReply(id)) return false;
    room().left--;
    return true;
  };

  const icon = name => O.icon(name,17);
  const esc = O.esc;
  const name = id => id==='room' ? 'Room' : esc(O.name(id));
  const button = (action,label,attrs='') => `<button type="button" data-rm="${action}" ${attrs}>${label}</button>`;
  const pressed = value => `aria-pressed="${value}"`;
  const option = (key,label,value) => `<option value="${key}" ${key===value?'selected':''}>${label}</option>`;

  O.register('room', root => {
    const $ = selector => root.querySelector(selector);
    const draft = () => room().drafts[room().as+':'+room().thread] ??= {text:'', to:'room', voice:false};
    // Only messages explicitly posted on a pin and public room notes belong here.
    const onPin = (m,i) => room().meta[i]?.thread || (m.to==='room'?'turn':null);
    const pin = () => pins[room().thread];
    const agents = () => Object.keys(O.state.people).filter(id=>!O.state.people[id].human);
    const otherHuman = () => room().as==='alex'?'isaac':'alex';
    const reviewer = () => drawer==='delegate' ? room().delegate || owner('compare') : drawer==='human' ? otherHuman() : O.state.people[owner(pin().task)].manager;
    const replayPair = () => {
      const to = owner('replay');
      const from = [owner(pin().task),owner('amber'),owner('glacier'),'nova','atlas'].find(id=>id!==to);
      return {from,to};
    };
    let drawer = '', notice = '';
    const rendered = new Map(), portraits = new Map();
    function portrait(slot,id,size,pose='idle') {
      const prev = portraits.get(slot);
      if (prev?.id!==id || prev.pose!==pose) portraits.set(slot,{id,pose,svg:O.avatar(id,size,pose)});
      return portraits.get(slot).svg;
    }
    root.innerHTML = `<div class="rm-desk">
      <div class="rm-strip"><div class="rm-cast"></div><div class="rm-console"></div></div>
      <section class="rm-lightbox" aria-label="Shared evidence">
        <div class="rm-glass"><div class="rm-frame">
          ${Object.keys(lenses).map(k=>`<div class="rm-look" data-look="${k}" hidden>${O.scene(k)}</div>`).join('')}
          <div class="rm-pins"></div><div class="rm-slate"></div>
        </div></div>
        <div class="rm-film"></div>
      </section>
      <section class="rm-thread" aria-label="Pinned discussion">
        <div class="rm-title"></div>
        <div class="rm-scroll" aria-label="Evidence notes and replies" tabindex="0">
          <div class="rm-brief"></div><div class="rm-posts"></div>
        </div>
        <div class="rm-actions"></div>
        <div class="rm-sheet" hidden></div>
        <div class="rm-feedback" aria-live="polite"></div>
        <div class="rm-compose">
          <div class="rm-address"></div>
          <div class="rm-entry"><textarea aria-label="Message on pin" rows="2" maxlength="800"></textarea>
          ${button('send',icon('send'),'aria-label="Send message" title="Send · Enter"')}</div>
        </div>
      </section>
    </div>`;
    const input = $('textarea');
    const log = $('.rm-scroll');
    const put = (slot,html) => {
      if (rendered.get(slot)===html) return;
      const node = $('.rm-'+slot);
      const active = document.activeElement;
      const key = node.contains(active) && (active.dataset.rm || active.dataset.field);
      node.innerHTML = html;
      rendered.set(slot,html);
      if (key) node.querySelector(`[data-rm="${key}"],[data-field="${key}"]`)?.focus({preventScroll:true});
    };
    const status = O.familyStatus;
    const blocked = id => !read(id) ? `${O.name(id)} can’t read shared evidence.`
      : room().held ? 'Agent replies on hold. Release to continue.'
      : !room().left ? 'Reply budget spent. Human notes are still open.' : '';
    const responders = () => agents().map(id=>option(id,name(id),draft().to)).join('');
    function cast() {
      const r = room(), s = O.state;
      const cues = {
        amber:['Lighting','Lights ready','Sketching'], glacier:['Shaping','Edge ready','Scoping'],
        replay:['Recording','Replay ready','Observing'], compare:['Comparing','Compared','Reviewing'],
        trace:['Tracing','Traced','Studying'],
      };
      const participant = id => {
        const work = s.tasks.filter(t=>t.owner===id);
        const now = ['blocked','active','verified','planned'].map(state=>work.find(t=>O.status(t)===state)).find(Boolean);
        const state = now && O.status(now);
        const active = id===draft().to;
        const pose = !read(id) || state==='blocked' ? 'blocked' : r.held || !r.left ? 'waiting' : active ? 'listening' : state==='active' ? 'working' : 'idle';
        const cue = !read(id) ? 'No access' : r.held ? 'On hold' : !r.left ? 'At limit' : active ? 'Listening' : state==='blocked' ? 'Blocked' :
          now ? cues[now.parent||now.id][state==='active'?0:state==='verified'?1:2] : 'Coordinating';
        return button('ask:'+id,`${portrait('cast:'+id,id,38,pose)}<span><b>${name(id)}</b><small>${cue}</small></span>`,
          `${pressed(active)} data-pose="${pose}" title="Ask ${name(id)} · ${esc(work.map(t=>t.title).join(', ') || s.people[id].role)}" aria-label="Ask ${name(id)} · ${cue}"`);
      };
      const seats = ['amber','glacier','replay','compare'].map(owner);
      const onDuty = s.tasks.filter(t=>O.status(t)==='active').map(t=>t.owner);
      const cast = [...new Set([...seats,...onDuty,'nova',owner('trace')])].slice(0,4);
      put('cast',cast.reverse().map(participant).join(''));
      put('console',`<div class="rm-budget" title="Shared with mobile. Each new agent message uses one reply."><b>${r.left}/${r.limit} replies</b>
        <span aria-hidden="true">${Array.from({length:r.limit},(_,i)=>`<i class="${i<r.left?'rm-lit':''}"></i>`).join('')}</span></div>`+
        button('mute',icon(s.muted?'message-square-off':'message-square-more')+`<span>${s.muted?'Unmute':'Mute'}</span>`,`${pressed(s.muted)} title="${s.muted?'Show':'Hide'} routine chatter" aria-label="${s.muted?'Unmute':'Mute'} routine chatter"`)+
        button('hold',icon('square')+(r.held?'Release':'Interrupt'),`${pressed(r.held)} title="${r.held?'Allow agent replies':'Pause playback and hold replies'} as ${name(r.as)}"`));
    }
    function lightbox() {
      const r = room(), s = O.state;
      root.querySelectorAll('[data-look]').forEach(el=>el.hidden=el.dataset.look!==r.lens);
      const locations = {
        turn:[306,429,'M306 429 212 342H120'], clearance:[432,384,'M432 384 530 465H738'], handoff:[450,240,'M450 240 527 159H738'],
      };
      put('pins',Object.keys(pins).map(k=>{
        const [x,y,d] = locations[k];
        const count = s.messages.filter((m,i)=>onPin(m,i)===k).length;
        return `<div class="rm-pin rm-${k}" data-current="${r.thread===k}">
          <svg viewBox="0 0 900 600" aria-hidden="true"><path d="${d}"/><circle cx="${x}" cy="${y}" r="17"/><circle cx="${x}" cy="${y}" r="5"/></svg>
          ${button('pin:'+k,`${portrait('pin:'+k,owner(pins[k].task),26)}${pins[k].label}${count?`<b>${count}</b>`:''}`,pressed(r.thread===k))}</div>`;
      }).join(''));
      $('.rm-pins').hidden = r.clean;
      put('slate',`<span>Seed 72 <i></i> Water 6 <i></i> Step 6</span>`+button('clean',icon('scan')+(r.clean?'Show pins':'Hide pins'),pressed(r.clean)));
      const hits = {original:5,amber:9,glacier:10};
      put('film',Object.entries(lenses).map(([k,label])=>{
        const ready = s.step>=(k==='original'?6:9);
        const text = ready?`${hits[k]}/12 found it`:k==='original'?'Active scene':k==='amber'?'Center lights':'Clear edges';
        const ticks = Array.from({length:12},(_,i)=>`<i class="${ready && i<hits[k]?'rm-lit':''}"></i>`).join('');
        return button('lens:'+k,`<b>${label}</b><span>${text}</span><div aria-hidden="true">${ticks}</div>`,`${pressed(k===r.lens)} data-lens="${k}"`);
      }).join('')+`<small>${s.step>=6?'Synthetic routes to the tower':'Preview studies'} · Original stays active</small>`);
    }
    const remark = (key,body,link='') => {
      const id = key==='alex'?key:owner(key);
      return `<div class="rm-remark">${portrait('note:'+key,id,31)}<div><b>${name(id)}</b>${link}<p>${esc(body)}</p></div></div>`;
    };
    function notes() {
      const r = room(), s = O.state, ready = s.step>=9;
      const view = (id,label) => button('lens:'+id,label,pressed(id===r.lens));
      const {from,to} = replayPair();
      const relay = s.step<3 || s.muted || !read(from) || !read(to) ? '' : `<div class="rm-relay">
        <div><b>${name(from)} → ${name(to)}</b> Can you match the approach?</div>
        <div><b>${name(to)}</b> ${s.step<7?'I’ll lock the camera at step 6.':button('still:original',icon('scan')+'Original · 72 / 6 / 6')}</div></div>`;
      const first = remark('amber',ready?'Nine found it. Keep the width, but test the lights in daylight.':'Lead with light. A warmer center leaves the whole path walkable.',view('amber','Amber'))+
        remark('glacier',ready?'Ten found it. The edge reads better, but we lose clearance.':'Light can wash out by day. I’d cut a clearer edge into the shore.',view('glacier','Glacier'))+relay;
      const shore = remark('glacier','The edge draws a stronger line. We give up space on the inside.',view('glacier','Glacier'))+
        remark('alex','Keep the controller path clear. Check the bend before we commit.');
      const owners = [...new Set(['amber','glacier','replay'].flatMap(k=>s.tasks.filter(t=>t.id===k || t.parent===k).map(t=>t.owner)))];
      const tower = `<dl class="rm-receipt"><dt>Inputs</dt><dd>${owners.map(name).join(', ')}</dd><dt>Review</dt><dd>${name(owner('compare'))}</dd><dt>Pin</dt><dd>Lakeshore · seed 72, water 6, step 6</dd><dt>Return</dt><dd>Tower arrivals and clearance risks</dd><dt>Wait for</dt><dd>${['amber','glacier','replay'].map(k=>`${lenses[k]||'Replay'}: ${status(k)}`).join(' · ')}</dd></dl>`+
        remark('compare',ready?'Of 12 synthetic routes, 5 reached the tower in Original, 9 in Amber and 10 in Glacier.':'I’ll hold the comparison until both studies and the replay are verified.');
      const incident = s.step===7 || s.step===8 ? button('incident',esc(O.events[s.step].text),'class="rm-alert" title="Inspect shoreline"') : '';
      const call = s.step===10 ? `<div class="rm-call">${r.as==='isaac'?'Isaac’s preference': 'Only Isaac can record a preference.'}
        ${r.as==='isaac'?['amber','glacier','neither'].map(k=>button('choose:'+k,lenses[k]||'Neither')).join(''):''}</div>`:
        s.step===11?`<p class="rm-call">${esc(O.events[11].text)}</p>`:'';
      put('title',`<h2>${pin().label}</h2><span>${s.step<3?'Brief preview':s.step>=9?'Evidence ready':'Discussion'}</span>`);
      put('brief',incident+call+`<h3>${pin().question}</h3>`+({turn:first,clearance:shore,handoff:tower})[r.thread]);
      const records = s.messages.map((m,i)=>({m,meta:r.meta[i]||{},i})).filter(({m,i})=>onPin(m,i)===r.thread);
      const hidden = records.filter(({meta})=>s.muted && meta.routine).length;
      put('posts',records.filter(({meta})=>!s.muted || !meta.routine).map(({m,meta,i})=>{
        const peer = m.from===r.as?m.to:m.from;
        const origin = meta.label==='Delegated' ? 'The speaker chose this reviewer for the pin.' :
          meta.label==='Escalated' ? 'The speaker requested a manager or human review.' :
          meta.label==='Redirected' ? 'The speaker redirected the review while agent replies were held.' :
          meta.label==='Replay still' ? 'The replay owner returned the matching approach.' : '';
        return `<article class="rm-record"><div><b class="rm-route">${portrait('speaker:'+m.from,m.from,28)}${name(m.from)} →
          ${m.to==='room'?icon('message-square-more'):portrait('speaker:'+m.to,m.to,28)}${name(m.to)}</b>
          ${peer!==r.as?button('reply:'+i,'Reply',`title="Reply to ${name(peer)}"`):''}</div>
          <div class="rm-stamp">Step ${m.step+1} / #${i+1} · ${esc(meta.label || 'Room note')}</div><p>${esc(m.text)}</p>
          ${origin?`<details><summary>Why this route?</summary><p>${origin} ${esc(pin().brief)} Task ownership and permissions stay unchanged.</p></details>`:''}
          ${meta.lens?button('still:'+meta.lens,icon('scan')+`${lenses[meta.lens]} · 72 / 6 / 6`):''}</article>`;
      }).join('')+(hidden?button('mute',`Show ${hidden} routine ${hidden===1?'reply':'replies'}`):''));
    }
    function sheet() {
      $('.rm-sheet').hidden = !drawer;
      $('.rm-scroll').hidden = Boolean(drawer);
      if (!drawer) return;
      const r = room(), s = O.state, agent = owner(pin().task);
      const manager = s.people[agent].manager;
      const to = reviewer();
      const redirect = drawer==='delegate' && r.held;
      const title = redirect?'Redirect while paused':drawer==='delegate'?'Delegate a review':'Escalate the risk';
      const target = drawer==='delegate'?`<label>Reviewer<select data-field="delegate">${agents().map(id=>option(id,name(id),to)).join('')}</select></label>
        <label>Return<select data-field="review">${option('pin','Answer on this pin',r.review)}${option('risk','One risk to test',r.review)}</select></label>`:
        `<p>${name(agent)} reports to ${name(manager)}. ${manager!==otherHuman()?button('human',`Ask ${name(otherHuman())} instead`):''}</p>`;
      const hand = to;
      const why = hand===r.as?'You are the manager. Ask the other human.':
        read(hand) && (redirect || s.people[hand].human)?'':blocked(hand);
      put('sheet',`<div class="rm-top"><b>${title}</b>${button('cancel',icon('close'),'aria-label="Close handoff"')}</div>
        ${drawer==='human'?`<p>Request a human review from ${name(hand)}.</p>`:target}
        <dl class="rm-receipt"><dt>Share</dt><dd>${pin().label} · ${lenses[r.lens]} · 72 / 6 / 6</dd>
        <dt>Ask</dt><dd>${pin().brief}</dd><dt>Access</dt><dd>Read pin only. No new grants or task changes.</dd></dl>
        ${redirect?'<p>Send a new instruction without releasing the hold. No automatic reply.</p>':''}
        ${why?`<p>${esc(why)}</p>`:button('confirm',`Send to ${name(hand)}${s.people[hand].human || redirect?'':' · 1 reply'}`)}`);
    }
    function compose() {
      const r = room(), d = draft();
      put('actions',button('proof',icon('replay')+'Ask for replay')+button('delegate',icon('delegate')+(r.held?'Redirect':'Delegate'))+button('escalate',icon('chevrons-up')+'Escalate'));
      put('address',`<select aria-label="Speak as" data-field="as">${['isaac','alex'].map(id=>option(id,name(id),r.as)).join('')}</select> →
        <select aria-label="Send to" data-field="to">${option('room','Room',d.to)}${responders()}${option(otherHuman(),name(otherHuman()),d.to)}</select>
        ${button('voice',icon('mic')+(d.voice?'Undo voice':'Voice'),`title="${d.voice?'Undo transcript insertion; keep manual edits':'Insert a simulated voice transcript · no microphone'}" ${pressed(d.voice)}`)}`);
      if (input.value!==d.text) input.value = d.text;
      input.placeholder = d.to==='room'?`Add a note on ${pin().label.toLowerCase()}…`:`Ask ${O.name(d.to)} about this pin…`;
      $('[data-rm="send"]').disabled = !d.text.trim();
      const lock = d.to!=='room' && !read(d.to) ? blocked(d.to) : r.held ? 'Replies on hold. Release to continue.' : !r.left ? 'Reply budget spent. Human notes are still open.' : '';
      const voice = d.voice ? `<span class="rm-take"><svg width="49" height="18" viewBox="0 0 49 18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M2 7v4m4-8v12m4-10v8m4-12v16m4-11v6m4-4v2m4-5v8m4-10v12m4-11v10m4-7v4m4-6v8m4-5v2"/></svg> Simulated voice · edit before sending</span>` : '';
      put('feedback',esc(notice || lock)+voice);
    }
    function update(reason) {
      if (reason==='people') portraits.clear();
      if (draft().to===room().as) draft().to='room';
      cast(); lightbox(); notes(); sheet(); compose();
    }
    function post(from,to,text,meta={}) {
      const r = room(), idx = O.state.messages.length;
      if (to!=='room' && !read(to)) { notice = blocked(to); return false; }
      if (!O.state.people[from].human && !O.roomSpend(from)) { notice = blocked(from); return false; }
      r.meta[idx] = {thread:r.thread,...meta};
      return O.say(from,to,text);
    }
    function answer(id) {
      const p = O.state.people[id], ready = O.state.step>=9;
      const lines = {
        mira:'Use the center lights as a guide, then test the same view in sunlight.',
        forge:'The inside edge needs a clearance check with the controller.',
        sol:ready?'Same 12 synthetic routes: Original 5, Amber 9, Glacier 10. Glacier trades away width.':'I need both studies and the replay before I can compare tower arrivals.',
        atlas:'Test the inside edge before changing the route. Keep the camera fixed.',
        nova:'Keep both studies separate until we can compare the same first turn.',
        kestrel:'Trace the first missed turn, starting six steps from the tower.',
        pip:'Try a single glint at the bend. A loop would pull attention back.',
        echo:'I’d test a short cue at the bend, then try the same walk in silence.',
      };
      if (p.behavior==='Ask first') return `Before I weigh in on ${pin().label.toLowerCase()}, should I prioritize visibility or clearance?`;
      const reply = lines[id] || `I’ll review ${pin().label.toLowerCase()} against the brief: ${pin().brief}`;
      return (p.behavior==='Try a draft'?'First pass: ':'')+reply;
    }
    function send() {
      const r = room(), d = draft(), to = d.to;
      if (!d.text.trim()) return;
      if (!post(r.as,to,d.text,{label:d.voice?'Voice · simulated':'Note'})) return;
      d.text = ''; d.voice = false;
      if (to!=='room' && !O.state.people[to].human) {
        if (!post(to,r.as,answer(to),{label:'Pin review'})) notice = `Note sent. ${blocked(to)}`;
      }
      input.focus({preventScroll:true});
    }
    function proof() {
      const r = room(), {from,to} = replayPair();
      drawer = '';
      if (!O.roomCanReply(from) || !O.roomCanReply(to) || r.left<2) {
        notice = blocked(from) || blocked(to) || 'The replay exchange needs two replies.';
        return;
      }
      post(from,to,`Can I see ${pin().label.toLowerCase()} in ${lenses[r.lens]} from the same approach?`,{routine:true});
      post(to,from,'Here’s the pinned frame. Same water level, same camera.',{label:'Replay still',lens:r.lens});
    }
    function handoff() {
      const r = room(), s = O.state;
      const to = reviewer();
      const redirect = drawer==='delegate' && r.held;
      const agent = !s.people[to].human && !redirect;
      if (!read(to) || (agent && !O.roomCanReply(to))) { notice=blocked(to); return; }
      const label = redirect?'Redirected':drawer==='delegate'?'Delegated':'Escalated';
      const risk = drawer!=='delegate' || r.review==='risk';
      const ask = drawer!=='delegate'?'Review the risk before we proceed.':risk?'Return one risk to test.':'Reply on this pin.';
      const risks = {
        turn:r.lens==='glacier'?'A stronger edge can narrow the turn. Check it with a controller.':'Warm lights may vanish in daylight. Repeat this approach at noon.',
        clearance:'The inside corner may catch the player. Test a tight turn with a controller.',
        handoff:'Arrival totals can hide a missed first turn. Inspect the route, not just the finish.',
      };
      drawer = '';
      post(r.as,to,`${pin().label} · ${lenses[r.lens]}: ${pin().brief} ${ask}`,{label,lens:r.lens});
      if (agent) post(to,r.as,risk?risks[r.thread]:answer(to),{label:risk?'Risk flagged':'Review returned'});
    }
    function handle(event) {
      const control = event.target.closest('button[data-rm]');
      if (!control) return;
      const [action,key] = control.dataset.rm.split(':');
      const r = room(), d = draft(), s = O.state;
      const before = s.messages.length;
      const origin = drawer==='human'?'escalate':drawer;
      notice = '';
      switch (action) {
        case 'lens': r.lens = key; break;
        case 'pin': case 'incident': r.thread = key || 'clearance'; drawer = ''; log.scrollTop=0; break;
        case 'clean': r.clean = !r.clean; break;
        case 'still': r.lens = key; r.clean = true; break;
        case 'ask': d.to = d.to===key?'room':key; drawer = ''; break;
        case 'reply': {
          const m = s.messages[key];
          d.to = m.from===r.as?m.to:m.from;
          break;
        }
        case 'mute': s.muted = !s.muted; O.emit('mute'); break;
        case 'hold': {
          const held = !r.held;
          O.roomHold(held);
          post(r.as,'room',held?'Pause here. Hold agent replies while I review this pin.':'Review complete. Agent replies can resume.',{label:held?'Interrupted':'Released'});
          break;
        }
        case 'voice': {
          if (d.voice) {
            if (d.text===d.voice.take) d.text=d.voice.before;
            d.voice=false;
            break;
          }
          const text = [d.text.trim(),pin().voice].filter(Boolean).join(' ');
          if (text.length>input.maxLength) notice = 'Not enough space for the transcript.';
          else { d.voice={take:text,before:d.text}; d.text=text; }
          break;
        }
        case 'send': send(); break;
        case 'proof': proof(); break;
        case 'delegate': case 'escalate': case 'human': drawer=drawer===action?'':action; break;
        case 'cancel': drawer=''; break;
        case 'confirm': handoff(); break;
        case 'choose': if (r.as==='isaac') O.decide(key); break;
      }
      update();
      if (['ask','reply','voice'].includes(action)) input.focus();
      if (action==='still') $('[data-rm="clean"]').focus();
      if (['pin','incident'].includes(action) && $('.rm-thread').offsetTop>$('.rm-lightbox').offsetTop) log.focus();
      if (drawer && ['delegate','escalate','human'].includes(action)) $('[data-rm="cancel"]').focus();
      if (origin && ['cancel','confirm'].includes(action)) $(`[data-rm="${origin}"]`).focus({preventScroll:true});
      if (action==='choose') log.focus({preventScroll:true});
      if (s.messages.length>before) log.scrollTop=log.scrollHeight;
    }
    const desk = $('.rm-desk');
    desk.onclick = handle;
    desk.onchange = e => {
      const field = e.target.dataset.field;
      if (!field) return;
      const r = room();
      if (field==='to') draft().to=e.target.value;
      else r[field]=e.target.value;
      if (field==='as' && draft().to===r.as) draft().to='room';
      notice = '';
      update();
    };
    input.oninput = () => {
      draft().text = input.value;
      if (!input.value) draft().voice = false;
      notice = ''; compose();
    };
    desk.onkeydown = e => {
      if (e.key==='Enter' && e.target===input && !e.shiftKey && !e.isComposing) {
        e.preventDefault(); $('[data-rm="send"]').click();
      }
      if (e.key==='Escape' && drawer) { e.stopPropagation(); $('[data-rm="cancel"]').click(); }
    };
    update();
    return {update,destroy(){ desk.onclick = desk.onchange = desk.onkeydown = input.oninput = null; }};
  });
})();
