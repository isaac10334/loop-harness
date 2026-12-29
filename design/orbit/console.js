(() => {
  const O=window.Orbit, $=id=>document.getElementById(id);
  const tools={scene:'Causeway',dispatch:'Call sheet',foundry:'Foundry',org:'Team',room:'Room',plan:'Plan',learning:'Learning',xray:'X-ray',mobile:'Companion',tape:'Memory Tape',bodies:'Bodies',materials:'Materials',icons:'Icons',sound:'Sound'};
  const icon=(name,size=17)=>O.icon(({dispatch:'clipboard-list',tape:'cassette-tape'})[name]||name,size);
  const tabs=(...tabs)=>({tabs,active:tabs[0]});
  const pair=(a,b,ratio=.66,axis='x')=>({axis,ratio,a,b});
  const presets={
    Direction:pair(tabs('scene','foundry','org'),tabs('dispatch','room','mobile'),.69),
    Conversation:pair(tabs('room','org'),tabs('mobile','dispatch'),.63),
    Engineering:pair(tabs('xray','scene'),tabs('plan','room'),.57),
    Planning:pair(tabs('plan','learning'),tabs('dispatch','org'),.68),
    Monitor:pair(tabs('learning','plan'),tabs('dispatch','tape','room','xray'),.67),
    Casting:tabs('foundry','org','bodies'),
  };
  const names=Object.keys(presets);
  const finishes={mica:'Mica',reef:'Reef',jello:'Jello',fluid:'Tide',sand:'Sand',magnet:'Magnet'};
  const chapters=['foundry','org','scene','room','plan','plan','dispatch','xray','learning','scene','mobile','learning'];
  const cues=['Shape an agent','Place in team','Receive brief','Hear the team','See estimate','Start work','Follow progress','Trace incident','Recheck forecast','Compare routes','Send to phone','Review learning','Replay workday'];
  function workspace(name,state=O.fresh()) {
    return {name,state,desks:names.map((name,i)=>({name,layout:structuredClone(presets[name]),preset:name,finish:['reef','mica','magnet','sand','mica','fluid'][i],power:.72})),index:0};
  }
  let world=workspace('Orbit Studio',O.state),dock,arrival,entered=false;
  const worlds=[world], live=new Map(), rims=new Set();
  const desk=()=>world.desks[world.index];
  function mount(root,id) {
    const panel=O.panels.get(id)(root,O)||{};
    live.set(root,panel);
    return ()=>{live.delete(root);panel.destroy?.();};
  }
  function rim(host) {
    let surface;
    function refresh() {
      surface?.destroy();
      surface=OrbitRim(host,desk().finish);
      surface.set(desk().power);
    }
    const handle={refresh,set:value=>surface.set(value),kick:(x,y)=>{surface.kick(x,y);O.cue?.('dock');},destroy(){surface.destroy();rims.delete(handle);}};
    refresh();rims.add(handle);return handle;
  }
  function closeDock() {
    if(!dock) return;
    desk().layout=dock.snapshot();
    dock.destroy();dock=null;
    $('deck').replaceChildren();
  }
  function build() {
    $('home').querySelector('span').textContent=world.name;
    $('arrange').innerHTML=`<span>${O.esc(desk().name)}</span>${icon('chevron-down')}`;
    $('home').setAttribute('aria-label',world.name+' · Workspaces');
    for(const id of ['banks','desks','worlds']) {
      const items=id==='worlds'?worlds:world.desks;
      $(id).innerHTML=items.map((item,i)=>`<button data-i="${i}" ${item===(id==='worlds'?world:desk())?'aria-current="true"':''}>${O.esc(item.name)}</button>`).join('');
    }
    dock=OrbitDock($('deck'),{tools,layout:structuredClone(desk().layout),mount,rim,change:()=>queueMicrotask(sync)});
    material();sync();
  }
  function selectDesk(i) {
    if(world.index===i) return;
    closeDock();world.index=i;build();O.cue?.('select');
  }
  function switchWorld(next) {
    if(next===world) return;
    O.pause();closeDock();world=next;O.state=world.state;entered=false;build();
  }
  function material() {
    const {finish,power}=desk();
    $('intensity').value=power*100;
    $('finish').innerHTML=`<i data-kind="${finish}"></i><span>${finishes[finish]}</span>`;
    for(const el of $('swatches').children) el.setAttribute('aria-pressed',el.dataset.kind===finish);
  }
  function launch() {
    arrival?.();arrival=null;$('arrival').hidden=true;$('studio').hidden=false;
    document.title='Orbit Studio · Loop Harness';build();
    if(document.activeElement!==document.body) $('deck').focus({preventScroll:true});
  }
  function intro() {
    O.pause();closeDock();$('studio').hidden=true;$('arrival').hidden=false;
    document.title='Forecast · Loop Harness';arrival=OrbitArrival($('arrival'),launch);
  }
  function show(id) {
    if(!Object.hasOwn(tools,id)) return;
    if(arrival) launch();
    const fromPanel=$('deck').contains(document.activeElement) || document.activeElement===$('library');
    dock.open(id);
    if(id==='mobile' && O.state.step===10) O.emit('decision');
    if(fromPanel) $('deck').querySelector(`.od-tab[data-tool="${id}"]`)?.focus({preventScroll:true});
    sync();
  }
  O.open=show;
  function replay() {
    O.pause();
    $('replay-check').returnValue='';
    $('replay-check').showModal();
  }
  $('replay-check').onclose=()=>{if($('replay-check').returnValue==='replay') O.replay();};
  function chapter(n) {
    if(n===12) return replay();
    entered=true;
    if(n!==O.state.step) O.seek(n); else if(!O.state.paused) O.pause();
    const bank=[5,5,0,1,3,3,3,2,4,0,0,4][n];
    selectDesk(bank);
    // Restore the counterpart if exploration changed the other stack.
    const partner=['','','dispatch','mobile','dispatch','dispatch','plan','plan','dispatch','dispatch','scene','dispatch'][n];
    if(partner) dock.open(partner);
    show(chapters[n]);
  }
  function next() {
    const {step}=O.state;
    if(step===10 || (!entered && !step)) return step;
    if(step===11 && !dock.visible().includes('learning')) return 11;
    return step+1;
  }
  O.guide=()=>chapter(next());
  function sync() {
    if(!dock) return;
    const {step,paused,decision}=O.state;
    const action=step===10?'Open decision':step===11?'Replay workday':paused?'Play workday':'Pause workday';
    if($('roll').title!==action) {
      $('roll').title=action;$('roll').setAttribute('aria-label',action);
      $('roll').innerHTML=icon(step===10?'mobile':step===11?'replay':paused?'play':'pause',20);
    }
    $('scrub').max=decision?11:10;$('scrub').value=step;
    const title=`${step+1} / 12　${O.events[step].title}`;
    $('scrub').setAttribute('aria-valuetext',title);
    const estimate=O.forecast();
    const fields={chapter:title,estimate:decision?`Isaac chose ${{amber:'Amber',glacier:'Glacier',neither:'neither'}[decision]}`:`${estimate.minutes} min　${estimate.cost} cr`,guide:step===10?'Open decision':cues[next()]};
    for(const [id,text] of Object.entries(fields)) if($(id).textContent!==text) $(id).textContent=text;
    $('phone').classList.toggle('waiting',step===10);
    $('deck').classList.toggle('shared-view',dock.visible().length>1);
  }
  O.emit=reason=>{
    if(arrival) return arrival.update?.(reason);
    if(!dock) return;
    if(reason==='replay'||reason==='restore') {
      closeDock();entered=false;build();
      if(reason==='restore') chapter(11);
      return;
    }
    if(reason==='step' && O.state.step>=10) O.cue?.(O.state.step===11?'complete':'notify');
    if(O.state.step) entered=true;
    for(const panel of [...live.values()]) panel.update?.(reason);
    sync();
  };
  function popup(id,handle) {
    $(id).addEventListener('click',event=>{
      const target=event.target.closest('button');if(!target) return;
      if($(id).hasAttribute('popover')) $(id).hidePopover();
      handle(target);
    });
  }
  function nameItem(kind,items,create) {
    const dialog=$('name-dialog'),form=$('naming'),field=form.elements.title;
    form.querySelector('h2').textContent=kind;field.value='';field.setCustomValidity('');
    field.oninput=()=>field.setCustomValidity('');
    form.querySelector('button').onclick=()=>dialog.close();
    form.onsubmit=e=>{
      e.preventDefault();const name=field.value.trim();
      if(items.some(i=>i.name.toLowerCase()===name.toLowerCase())) {
        field.setCustomValidity('Choose a different name.');field.reportValidity();return;
      }
      dialog.close();create(name);
    };
    dialog.showModal();field.focus();
  }
  $('home').insertAdjacentHTML('beforeend',icon('chevron-down',14));
  for(const [id,name] of Object.entries({library:'panels-top-left',phone:'mobile',again:'replay',what:'git-branch',arrange:'chevron-down'})) $(id).innerHTML=icon(name,19);
  $('instruments').innerHTML=Object.entries(tools).map(([id,title])=>`<button data-id="${id}">${icon(id)}${title}</button>`).join('');
  popup('instruments',b=>show(b.dataset.id));
  popup('banks',b=>{selectDesk(+b.dataset.i);$('banks').children[world.index].focus({preventScroll:true});});
  popup('desk-list',b=>{
    if(b.id==='duplicate') nameItem('Duplicate desk',world.desks,name=>{
      closeDock();world.desks.push({...structuredClone(desk()),name});world.index=world.desks.length-1;build();
    });
    else if(b.id==='revert') {closeDock();desk().layout=structuredClone(presets[desk().preset]);build();}
    else selectDesk(+b.dataset.i);
  });
  popup('workspace',b=>{
    if(b.id==='cues') {
      O.cuesEnabled=!O.cuesEnabled;
      b.textContent='Desk sounds: '+(O.cuesEnabled?'on':'off');
      b.setAttribute('aria-pressed',O.cuesEnabled);O.cue?.('select');
    }
    else if(b.id==='new-world') nameItem('New workspace',worlds,name=>{const next=workspace(name);worlds.push(next);switchWorld(next);});
    else if(b.id==='reset') {O.pause();$('or-confirm').returnValue='';$('or-confirm').showModal();}
    else if(b.id==='intro') intro();
    else switchWorld(worlds[+b.dataset.i]);
  });
  $('or-confirm').onclose=()=>{
    if($('or-confirm').returnValue!=='reset') return;
    const next=workspace(world.name);worlds[worlds.indexOf(world)]=next;switchWorld(next);
  };
  $('swatches').innerHTML=Object.entries(finishes).map(([kind,title])=>`<button data-kind="${kind}"><i data-kind="${kind}"></i>${title}</button>`).join('');
  popup('swatches',b=>{desk().finish=b.dataset.kind;for(const r of rims) r.refresh();material();});
  $('intensity').oninput=e=>{desk().power=e.target.valueAsNumber/100;for(const r of rims) r.set(desk().power);};
  $('phone').onclick=()=>show('mobile');
  $('again').onclick=replay;
  $('roll').onclick=()=>O.state.step===10?show('mobile'):O.state.step===11?replay():O.state.paused?O.play():O.pause();
  $('guide').onclick=O.guide;
  $('scrub').oninput=e=>O.seek(e.target.valueAsNumber);
  $('chapters').onbeforetoggle=e=>{
    if(e.newState!=='open') return;
    if(!O.state.paused) O.pause();
    $('chapters').innerHTML=(O.state.previous?'<button>Restore feedback</button>':'')+O.events.map(({title},i)=>`<button data-i="${i}" ${i===O.state.step?'aria-current="step"':''} ${i===11&&!O.state.decision?'disabled':''}>${i+1}. ${title}</button>`).join('');
  };
  popup('chapters',b=>b.hasAttribute('data-i')?chapter(+b.dataset.i):O.restoreFeedback());
  $('incidents').innerHTML='<h2>What if…</h2>'+Object.entries(O.incidents).map(([kind,[title]])=>`<button data-kind="${kind}">${title}</button>`).join('');
  popup('incidents',b=>{O.incident(b.dataset.kind);chapter(7);});
  document.querySelector('.or-skip').onclick=e=>{e.preventDefault();$('deck').focus();};
  function route() {
    const id=location.hash.slice(1);
    if(!Object.hasOwn(tools,id)) {
      if(!arrival) intro();
      return;
    }
    if(!dock) launch();
    if(id==='mobile' && !O.state.decision) chapter(10);
    else if(id==='foundry' && !O.state.step) chapter(0);
    else show(id);
  }
  window.addEventListener('hashchange',route);
  route();
})();
