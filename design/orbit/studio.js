// One rehearsal per desktop. No host commands, provider connections or durable writes.
(() => {
  const goal = 'Help first-time players find the tower without a tutorial.';
  const cast = [
    ['isaac','Owner & creative director',null,'Studio','#ffc477','Curious','Visual briefs',70,'Warm','character','Set the goal, record a preference','Keep the first turn quiet.'],
    ['alex','Engineering collaborator',null,'Studio','#a7ccff','Pragmatic','Direct questions',60,'Low','character','Inspect builds, interrupt a run','Preserve controller clearance.'],
    ['nova','Studio coordinator','isaac','Studio','#abe0d2','Diplomatic','Short handoffs',80,'Warm','glyph','Delegate within the brief','Ask Isaac about trade-offs.'],
    ['atlas','Engineering lead','nova','Engineering','#82bdff','Methodical','Numbered steps',68,'Low','machine','Assign implementation work','Never change the player camera.'],
    ['mira','Design lead','nova','Design','#ffac92','Inventive','Visual metaphors',76,'Soft','bloom','Draft isolated lighting studies','Try directing the eye with warmth.'],
    ['sol','Quality & evidence reviewer','nova','Quality','#ffe293','Skeptical','Cites evidence',52,'Even','glyph','Run comparisons, report evidence','Compare identical seeds and viewpoints.'],
    ['pip','Experimental motion designer','mira','Design','#ff9579','Playful','Sketches in verbs',88,'Bright','character','Prototype motion locally','Motion should signal a turn, not distract.'],
    ['echo','Audio specialist','mira','Design','#d4aaff','Attentive','Rhythmic phrases',42,'Soft','bloom','Audition offline sound cues','Keep distance cues optional.'],
    ['kestrel','Technical researcher','atlas','Engineering','#d1e592','Inquisitive','Tests assumptions',73,'Bright','character','Read route traces','Misses cluster at the first bend.'],
    ['forge','Implementation specialist','atlas','Engineering','#f3b573','Resourceful','Diff summaries',65,'Low','machine','Prototype isolated geometry','Rerun collision checks after edge edits.'],
  ];
  const work = [
    ['trace','Trace the first turn','kestrel',[],12,3,2,.88],
    ['amber','Light the center','mira',['trace'],22,4,3,.82],
    ['glacier','Mark the shoreline','forge',['trace'],28,6,4,.68],
    ['replay','Prepare replay','sol',['trace'],14,4,2,.91],
    ['compare','Compare routes','sol',['amber','glacier','replay'],10,5,3,.78],
  ];
  const incidents = {
    blocked: ['Missing shoreline mask','Glacier needs a shoreline mask. The lighting study can continue.','Atlas restores the mask from the pinned scene.'],
    failure: ['Collision check failed','Glacier clipped the inside turn. Hold the comparison.','The inside edge is inset and the check runs again.'],
    early: ['Glacier ready early','A reusable edge profile cuts construction time.','Recheck the critical path before moving the comparison.'],
    revised: ['Wider scope','The far bank needs a second pass. Revise the estimate.','Atlas includes the far bank in the new forecast.'],
  };
  function initial() {
    const people = {};
    for (const [id,role,manager,department,color,personality,style,initiative,voice,body,grant,memory] of cast) {
      people[id] = {id, name:id[0].toUpperCase()+id.slice(1), role, human:!manager, manager, department,
        color, personality, style, initiative, voice, body, grants:['Read shared evidence',grant,...(manager?['Run assigned sandbox trials']:[])], memory,
        provider:['atlas','forge','sol'].includes(id) ? 'Heron' : 'Finch'};
    }
    const tasks = work.map(([id,title,owner,deps,minutes,verify,difficulty,confidence]) =>
      ({id,title,owner,deps:[...deps],minutes,verify,difficulty,confidence,wait:0,priority:2}));
    return {people,tasks,selected:'pip',messages:[],local:{},step:0,paused:true,muted:false,incident:'blocked',decision:null};
  }
  const O = window.Orbit = {state:initial(),fresh:initial,goal,incidents,panels:new Map()};
  O.register = (id,mount) => O.panels.set(id,mount);
  O.esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  O.name = id => {
    const p=O.state.people[id];
    if(!p?.alias) return p?.name || id;
    const normalized=p.alias.normalize('NFKC').toLowerCase();
    const duplicate=normalized==='room' || Object.values(O.state.people).some(q=>
      q!==p && (q.id===normalized || q.alias?.normalize('NFKC').toLowerCase()===normalized));
    return duplicate ? `${p.alias} (${p.name})` : p.alias;
  };
  O.forecast = () => O.calculate(O.state.completed || O.state);
  // The project brief, not the reporting hierarchy, determines the handoff route.
  O.delegation = task => {
    const discipline = {trace:'atlas', amber:'mira', glacier:'atlas'}[task.parent || task.id];
    const route = ['isaac','nova'];
    if(discipline && task.owner!=='nova') route.push(discipline);
    return [...new Set([...route, task.owner])];
  };
  const owner = id => O.state.tasks.find(t=>t.id===id).owner;
  Object.defineProperty(O,'events',{get() {
    const s = O.state, incident = incidents[s.incident];
    return [
      ['Shape a teammate',s.selected,'Try a new voice or change how readily I volunteer.'],
      ['Place the team','nova','Move a reporting line. It won’t move a permission.'],
      ['At the first turn','isaac',goal+' I lose the path here.'],
      ['Two approaches','nova','Try center lights and a stronger shoreline. Prepare the same replay for both.'],
      ['Estimate the work','atlas','The comparison depends on both experiments and the replay.'],
      ['Run the trace',owner('trace'),'Reproducing the approach at seed 72, water 6.'],
      ['First turn confirmed',owner('trace'),'Only 5 of 12 trial routes reached the tower. Test both alternatives.'],
      [incident[0],owner('glacier'),incident[1]],
      ['Forecast revised','atlas',incident[2]],
      ['Compare evidence',owner('compare'),'Amber: 9 of 12. Glacier: 10 of 12, with less clearance on the bend.'],
      ['Isaac’s call','nova','Which direction should we pursue? The original stays active.'],
      ['Feedback logged','isaac',s.decision==='neither' ? 'Neither. The first turn still disappears. Try the bend alone.' : `Explore ${s.decision==='amber'?'Amber':'Glacier'} next. Keep the original active.`],
    ].map(([title,actor,text])=>({title,actor,text}));
  }});
  O.canReport = (id, manager) => {
    const p = O.state.people;
    if (!p[id] || p[id].human || !p[manager]) return false;
    for (let key=manager; key; key=p[key].manager) if (key===id) return false;
    return true;
  };
  O.report = (id,manager) => {
    if (!O.canReport(id,manager)) return false;
    O.state.people[id].manager=manager;
    O.emit('people');
    return true;
  };
  O.say = (from,to,text) => {
    const s = O.state;
    if (!s.people[from] || !(s.people[to] || to==='room') || !text.trim()) return false;
    s.messages.push({from,to,text:text.trim(),step:s.step});
    O.emit('message');
    return true;
  };
  O.status = task => {
    const {step,incident} = O.state;
    const id = task.parent || task.id;
    if (step>=9) return 'verified';
    if (step<5 || id==='compare') return 'planned';
    if (id==='trace' && step>=6) return 'verified';
    if (id!=='trace' && step===5) return 'planned';
    // A second package on the same agent cannot pass the first in the tape queue.
    const {tasks}=O.state;
    if (tasks.some(t=>t!==task && t.owner===task.owner)) {
      const previous=O.forecast().rows.find(r=>r.id===task.id).resource;
      if (previous && O.status(tasks.find(t=>t.id===previous))!=='verified') return 'planned';
    }
    if (step<7) return 'active';
    if (task.id!=='glacier' || incident==='early') return 'verified';
    return step===7 && ['blocked','failure'].includes(incident) ? 'blocked' : 'active';
  };
  O.familyStatus = id => {
    const states=O.state.tasks.filter(t=>(t.parent || t.id)===id).map(O.status);
    if(states.includes('blocked')) return 'blocked';
    if(states.every(s=>s==='verified')) return 'verified';
    return states.every(s=>s==='planned')?'planned':'active';
  };
  let clock;
  function stop() {
    clearInterval(clock);
    O.state.paused=true;
  }
  O.pause = () => { stop(); O.emit('pause'); };
  O.seek = n => {
    if (!Number.isInteger(n)) return;
    stop();
    O.state.step = Math.max(0,Math.min(n,O.state.decision?11:10));
    if (O.state.step<11 && O.state.completed) {
      O.state.previous=O.state.completed;
      O.state.decision=null;
      delete O.state.completed;
    }
    O.emit('step');
  };
  O.restoreFeedback = () => {
    const s=O.state, saved=s.previous;
    if(!saved || s.completed) return;
    stop();
    // Restore the exact inputs behind this observation, not a sample for a different plan.
    for(const p of Object.values(saved.people)) s.people[p.id].provider=p.provider;
    s.tasks=structuredClone(saved.tasks);
    s.incident=saved.incident;
    s.step=11;
    s.decision=saved.decision;
    s.completed=saved;
    delete s.previous;
    delete s.local.plan;
    O.emit('restore');
  };
  O.play = () => {
    if (O.state.step>=10 || !O.state.paused) return;
    O.state.paused=false;
    clock=setInterval(()=>{
      if (++O.state.step===10) stop();
      O.emit('step');
    },4200);
    O.emit('play');
  };
  O.incident = kind => {
    if (!Object.hasOwn(incidents,kind)) return;
    O.state.incident=kind;
    O.seek(7);
  };
  O.decide = choice => {
    if (O.state.step!==10 || !['amber','glacier','neither'].includes(choice)) return false;
    const {people,tasks,incident}=O.state;
    O.state.completed=structuredClone({people,tasks,incident,step:11,decision:choice});
    O.state.decision=choice;
    O.seek(11);
    return true;
  };
  O.reset = () => {
    stop();
    O.state=initial();
    O.emit('reset');
  };
  O.replay = () => {
    stop();
    Object.assign(O.state,{messages:[],step:0,decision:null});
    delete O.state.completed;
    delete O.state.previous;
    delete O.state.local.room;
    delete O.state.local.mobile;
    O.emit('replay');
    O.play();
  };
  O.avatar = (id,size=36,pose='idle') => {
    const p=O.state.people[id];
    if (!p.human && O.body) return O.body(p,size,pose);
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="${p.color}"/><text x="20" y="27" text-anchor="middle" fill="#14262a" font-size="20" font-weight="650">${p.name[0]}</text></svg>`;
  };
  const stills=new Map();
  O.scene = (variant='original') => {
    const look=['original','amber','glacier'].indexOf(variant);
    if (look<0) return O.scene();
    if (!stills.has(variant)) {
      const canvas=document.createElement('canvas');
      canvas.width=900; canvas.height=600;
      paintLakeshore(canvas,{seed:72,water:6,step:6,look});
      stills.set(variant,canvas.toDataURL());
    }
    return `<img width="900" height="600" style="display:block;width:100%;height:auto" src="${stills.get(variant)}" alt="${variant} causeway at the first turn">`;
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden && !O.state.paused) O.pause();});
})();
