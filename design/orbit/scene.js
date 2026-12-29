(() => {
  const O=window.Orbit;
  // A contour engraving outside the viewfinder, generated from the same fixed tracing on each visit.
  function contours() {
    const lines=Array.from({length:27},(_,i)=>{
      const r=22+i*6;
      const points=Array.from({length:91},(_,j)=>{
        const t=j*Math.PI/45;
        const a=r*(1+Math.sin(3*t+i*.035)*.17+Math.cos(6*t)*.05);
        return `${(160+1.3*a*Math.cos(t)).toFixed(1)},${(93+a*Math.sin(t)).toFixed(1)}`;
      });
      return `<path stroke-width="${i%5===0?1.3:.65}" d="M${points.join('L')}Z"/>`;
    });
    return `<svg class="or-relief" aria-hidden="true" viewBox="0 0 320 180" fill="none" stroke="currentColor">${lines.join('')}</svg>`;
  }
  O.openScene = (variant='original') => {
    const look=['original','amber','glacier'].indexOf(variant);
    if(look<0) return;
    O.state.local.scene={look:look || 1,step:6,split:38,zoom:false,compare:look>0,explicit:true};
    O.open('scene');
    O.emit('pin-scene');
  };
  O.register('scene',root=>{
    const local=O.state.local.scene??={look:1,step:6,split:38,zoom:false};
    root.innerHTML=`<div class="or-scene">
      <section class="or-view">
        <div class="or-cap"><span class="or-locator"></span> Lakeshore <span>Seed 72　 /　 Water 6</span>
          <button class="or-info">Brief</button>
          <button class="or-mode" aria-pressed="false">Compare</button></div>
        <path-lens></path-lens>
      </section>
      <aside class="or-notes">
        <div class="or-brief">
          <div><span>${O.avatar('isaac',30)} Isaac</span>Creative direction</div>
          <h2>Find the tower</h2>
          <p>“I lose the path at the first turn. Can we lead players across the causeway without a tutorial?”</p>
          <button class="or-pin">Show first turn</button>
        </div>
        <div class="or-report">
          <div class="or-stage">${contours()}<div class="or-speaker"></div></div>
          <div class="or-copy"></div>
          <button class="or-action"></button>
        </div>
        <div class="or-crew"></div>
      </aside></div>`;
    const $=selector=>root.querySelector(selector);
    const lens=$('path-lens');
    lens.show({seed:72,water:6,step:local.step,look:local.look});
    lens.zoom(local.zoom);
    function compare(on) {
      local.compare=on;
      $('.or-view').classList.toggle('or-alone',!on);
      $('.or-mode').setAttribute('aria-pressed',on);
      $('.or-mode').textContent=on?'Original only':'Compare';
      lens.range.value=on?local.split:100;
      lens.range.oninput();
      lens.range.disabled=!on;
    }
    const evidence=O.state.step>=9 && !local.explicit;
    delete local.explicit;
    if(evidence) {
      lens.seek(6);
      if(local.split===100 || local.split===0) local.split=38;
    }
    compare(Boolean(evidence || local.compare));
    lens.addEventListener('click',e=>{
      if(e.target.closest('.providers button:not(.detail)') && lens.range.valueAsNumber===100) {
        local.split=38;
        compare(true);
      }
    });
    lens.range.addEventListener('input',()=>{local.split=lens.range.valueAsNumber;});
    $('.or-mode').onclick=()=>compare(!local.compare);
    $('.or-info').onclick=()=>{
      $('.or-notes').scrollIntoView({block:'nearest'});
      $('.or-pin').focus({preventScroll:true});
    };
    const pinned=()=>lens.hasAttribute('zoomed') && lens.frame.step===6;
    const syncPin=()=>{$('.or-pin').textContent=pinned()?'Show full route':'Show first turn';};
    lens.addEventListener('input',syncPin);
    $('.or-pin').onclick=()=>{
      const zoom=!pinned();
      lens.seek(6);lens.zoom(zoom);syncPin();
      $('.or-view').scrollIntoView({block:'nearest'});
      $('.or-mode').focus({preventScroll:true});
    };
    syncPin();
    $('.or-action').hidden=root.id!=='work';
    $('.or-action').onclick=O.guide;
    let lastStep;
    function update(reason) {
      if(['play','pause','message','mute'].includes(reason)) return;
      if(reason==='pin-scene') {
        Object.assign(local,O.state.local.scene);
        O.state.local.scene=local;
        lens.show({seed:72,water:6,step:6,look:local.look});
        lens.zoom(false);compare(local.compare);syncPin();
      }
      const {step,people,tasks}=O.state;
      const focused=root.contains(document.activeElement)?document.activeElement:null;
      if(step>=9 && lastStep<9) {
        lens.pause();lens.seek(6);syncPin();
        if(local.split===100 || local.split===0) local.split=38;
        compare(true);
      }
      lastStep=step;
      const {actor,title,text}=O.events[step];
      const p=people[actor];
      const pose=step===7 && O.status(tasks.find(t=>t.id==='glacier'))==='blocked'?'blocked':step===10?'attention':step===0?'idle':'speaking';
      $('.or-speaker').innerHTML=O.avatar(actor,p.human?85:144,pose);
      const f=O.forecast();
      $('.or-copy').innerHTML=`<strong>${O.esc(O.name(actor))}</strong> <span>${O.esc(p.role)}</span>
        <h3>${title}</h3><p>${O.esc(text)}</p>${step>=4?`<button class="or-est">${tasks.filter(t=>O.status(t)==='verified').length}/${tasks.length} verified　·　${f.low}–${f.high} min forecast</button>`:''}`;
      if($('.or-est')) $('.or-est').onclick=()=>O.open('plan');
      $('.or-action').textContent=step===0?'Start guided run':step===9?'Send to companion':step===10?'Open decision':step===11?'See learning record':'Continue guided run';
      if(!$('.or-crew').childElementCount || reason==='people') $('.or-crew').innerHTML=Object.values(people).filter(person=>!person.human).map(({id})=>
        `<button data-member="${id}" aria-label="Customize ${O.esc(O.name(id))}" title="Customize ${O.esc(O.name(id))}">${O.avatar(id,35)}</button>`).join('');
      if(focused?.dataset.member) $(`[data-member="${focused.dataset.member}"]`).focus({preventScroll:true});
      if(focused?.matches('.or-est')) ($('.or-est') || $('.or-pin')).focus({preventScroll:true});
    }
    $('.or-crew').onclick=e=>{
      const member=e.target.closest('button')?.dataset.member;
      if(member){ O.state.selected=member;O.open('foundry'); }
    };
    update();
    return {update,destroy(){
      lens.pause();
      Object.assign(local,{step:lens.frame.step,zoom:lens.hasAttribute('zoomed'),look:lens.dataset.provider==='Amber'?1:2});
      if(local.compare) local.split=lens.range.valueAsNumber;
    }};
  });
})();
