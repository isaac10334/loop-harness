(() => {
  const O=window.Orbit;
  const $=id=>document.getElementById('or-'+id);
  let root=document.getElementById('work');
  document.querySelector('.or-skip').onclick=e=>{
    e.preventDefault();
    root.focus();
  };
  const tools = {
    scene:'Causeway', tasks:'Tasks', foundry:'Foundry', org:'Team', room:'Room', plan:'Plan', learning:'Learning',
    xray:'X-ray', mobile:'Companion', bodies:'Bodies', materials:'Materials', icons:'Icons', sound:'Sound', tape:'Memory Tape',
  };
  const html = document.documentElement;
  if (parent !== window && new URLSearchParams(location.search).has('surface')) {
    html.dataset.embedded = '';
    $('menu').querySelector('b').textContent = 'Instruments';
    addEventListener('message', ({ source, data }) => {
      if (source === parent && data?.type === 'dock-skin' && Object.hasOwn(window.dockThemes, data.material))
        html.dataset.finish = data.material;
    });
  }
  const sections = {
    Workspace: ['scene','tasks','plan','room','org'],
    Review: ['learning','xray','mobile','tape'],
    Library: ['foundry','bodies','materials','icons','sound'],
  };
  const glyph = { tape:'cassette-tape', tasks:'table-2' };
  const link = id => '<a href="#'+id+'" data-tool="'+id+'">'+O.icon(glyph[id] || id,16)+tools[id]+'</a>';
  $('rail').innerHTML = Object.entries(sections).map(([title, ids]) =>
    '<details open><summary>'+O.icon('chevron-right',13)+title+'</summary>'+ids.map(link).join('')+'</details>'
  ).join('');
  $('sidebar').innerHTML = O.icon('panel-left',16);
  $('sidebar').onclick = () => {
    const collapsed = html.toggleAttribute('data-collapsed');
    $('sidebar').setAttribute('aria-expanded', String(!collapsed));
  };
  $('picker').innerHTML = Object.values(sections).flat().map(link).join('') +
    '<a href="../lab/index.html" target="_blank" rel="noopener">Lab ↗</a>';
  $('picker').onclick=()=> $('picker').hidePopover();
  $('replay').innerHTML=O.icon('replay',22);
  $('next').innerHTML=O.icon('next',22);
  $('faults').innerHTML=Object.entries(O.incidents).map(([kind,[title]])=>`<button data-fault="${kind}">${title}</button>`).join('');
  $('faults').onclick=e=>{
    if(!e.target.dataset.fault) return;
    $('faults').hidePopover();
    O.incident(e.target.dataset.fault);
    O.open('learning');
  };
  const stops=['foundry','org','scene','room','plan','plan','room','xray','learning','scene','mobile','learning'];
  const directions=['Shape an agent','Place in team','Receive brief','Hear the team','See estimates','Start work','Follow progress','Trace incident','Check forecast','Compare routes','Decide on phone','Review learning'];
  let current, panel, watcher;
  const wide=matchMedia('(min-width:960px)');
  function watch(id) {
    watcher?.destroy?.();
    watcher=null;
    const enabled=!!id && id!==current && wide.matches;
    $('watch').value=enabled?id:'';
    $('side').hidden=!enabled;
    $('bays').toggleAttribute('data-split',enabled);
    $('side').replaceChildren();
    if(!enabled) return;
    $('side').innerHTML=`<div class="or-caption"><b>${tools[id]}</b>
      <input type="range" min="28" max="58" value="${$('bays').dataset.width || 35}" aria-label="Watch width, percent">
      <button type="button">Close watch</button></div><div class="orbit-panel" data-panel="${id}"></div>`;
    $('side').querySelector('input').oninput=e=>{
      $('bays').dataset.width=e.target.value;
      $('bays').style.setProperty('--watch-width',e.target.value+'%');
    };
    $('side').querySelector('button').onclick=()=>{watch('');$('watch').focus();};
    watcher=O.panels.get(id)?.($('side').lastElementChild,O);
  }
  $('watch').onchange=e=>watch(e.target.value);
  wide.onchange=()=>{if(!wide.matches)watch('');};
  function load(id,focus=true) {
    if ($('watch').value===id) watch('');
    for (const option of $('watch').options) option.disabled=option.value===id;
    panel?.destroy?.();
    panel=null;
    current=id;
    const title=tools[id];
    $('title').textContent=title;
    document.title=title+' · Orbit Studio · Loop Harness';
    for(const link of document.querySelectorAll('[data-tool]')){
      if(link.dataset.tool===id) {
        link.setAttribute('aria-current','page');
        const section = link.closest('details');
        if (section) section.open = true;
      }
      else link.removeAttribute('aria-current');
    }
    // A new mount gets a clean listener and style boundary, even when resetting in place.
    const next=document.createElement('main');
    next.id='work'; next.className='orbit-panel'; next.tabIndex=-1;
    next.setAttribute('aria-labelledby','or-title');
    root.replaceWith(next);
    root=next;
    root.dataset.panel=id;
    root.scrollTop=0;
    if(focus) root.focus({preventScroll:true});
    panel=O.panels.get(id)?.(root,O);
    chrome();
  }
  function fragment() {
    const id=location.hash.slice(1);
    return Object.hasOwn(tools,id) ? id : 'scene';
  }
  O.open = id=>{
    if (!Object.hasOwn(tools,id)) return;
    if (fragment()!==id) history.pushState(null,'','#'+id);
    if (current!==id) load(id);
    else if(id==='mobile' && O.state.step===10) O.emit('decision');
  };
  window.addEventListener('hashchange',()=>{if(fragment()!==current)load(fragment());});
  function guideStep() {
    const n=O.state.step;
    return current===stops[n] && n!==10 ? n+1 : n;
  }
  O.guide = () => {
    const n=guideStep();
    if(n===12) return O.replay();
    if(n!==O.state.step) O.seek(n);
    else if(!O.state.paused) O.pause();
    O.open(stops[n]);
  };
  function chrome() {
    const {step,paused}=O.state;
    const label=step===11?'Replay workday':step===10?'Open decision':paused?'Play workday':'Pause workday';
    $('play').setAttribute('aria-label',label);
    $('play').title=label;
    $('play').innerHTML=O.icon(step===11?'replay':step===10?'mobile':paused?'play':'pause',22);
    $('next').disabled=step>=10;
    $('head').max=step===11?11:10;
    $('head').value=step;
    $('head').style.setProperty('--elapsed',`${step/Number($('head').max)*100}%`);
    const text=`${step+1} / 12　${O.events[step].title}`;
    $('head').setAttribute('aria-valuetext',text);
    if($('event').textContent!==text) $('event').textContent=text;
    $('guide').textContent=directions[guideStep()] || 'Replay workday';
    $('guide').hidden=step===10 && current==='mobile';
  }
  O.emit=reason=>{
    if(['reset','replay','restore'].includes(reason)) {
      const keep=reason!=='reset' ? $('watch').value : '';
      watch('');
      load(current,false);
      if(keep) watch(keep);
      return;
    }
    chrome();
    panel?.update?.(reason);
    watcher?.update?.(reason);
  };
  $('head').oninput=e=>O.seek(e.target.valueAsNumber);
  $('next').onclick=()=>O.seek(O.state.step+1);
  $('play').onclick=()=>O.state.step===10?O.open('mobile'):O.state.step===11?O.replay():O.state.paused?O.play():O.pause();
  $('guide').onclick=O.guide;
  $('replay').onclick=O.replay;
  $('reset').onclick=()=>{O.pause();$('confirm').showModal();};
  $('confirm').onclose=()=>{
    if($('confirm').returnValue==='reset') O.reset();
    $('confirm').returnValue='';
  };
  $('log').onbeforetoggle=e=>{
    if(e.newState!=='open') return;
    O.pause();
    const note=O.state.decision?'<p>Jumping back rewinds feedback.<br>Restore it from this menu.</p>':O.state.previous?'<button id="or-restore">Restore feedback, plan<br>and providers ↶</button>':'';
    $('log').innerHTML=note+O.events.map(({title},i)=>`<button data-index="${i}" ${i===O.state.step?'aria-current="step"':''} ${i===11 && !O.state.decision?'disabled':''}>${i+1}. ${title}</button>`).join('');
  };
  $('log').onclick=e=>{
    if(e.target.id==='or-restore') {
      $('log').hidePopover();
      O.restoreFeedback();
      return O.open('learning');
    }
    const n=Number(e.target.dataset.index);
    if(!Number.isInteger(n)) return;
    $('log').hidePopover();
    O.seek(n); O.open(stops[n]);
  };
  load(fragment(),false);
})();
