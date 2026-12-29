(() => {
  const O=window.Orbit;
  O.register('dispatch',root=>{
    root.innerHTML=`<div class="cx-sheet">
      <section class="cx-brief"><div>${O.avatar('isaac',28)} Isaac <small>Creative director</small></div>
        <h2>Find the tower</h2><p>${O.esc(O.goal)}</p>
        <button data-show="scene">${O.icon('focus',16)} First turn</button>
        <button data-show="room">${O.icon('room',16)} Discuss</button>
      </section>
      <section class="cx-signal" aria-live="polite"></section>
      <div class="cx-roster"><button data-show="plan">Assignments ${O.icon('arrow-up-right',16)}</button><small></small></div>
      <div class="cx-slips"></div>
      <div class="cx-note">Offline rehearsal. No changes to the live scene.</div>
    </div>`;
    const $=selector=>root.querySelector(selector);
    let key,cast;
    function update(reason) {
      if(['play','pause','message'].includes(reason)) return;
      const {step,tasks,selected,people}=O.state;
      const {actor,title,text}=O.events[step];
      const id=step===0?selected:actor;
      const person=people[id];
      const view=JSON.stringify([id,person,step,title,text]);
      if(key!==view) {
        key=view;
        $('.cx-signal').innerHTML=`<button data-show="${person.human?'room':'foundry'}" aria-label="${person.human?'Open room':'Edit agent'}">${O.avatar(id,96,step===7?'blocked':'idle')}</button><div><strong>${O.esc(O.name(id))}</strong><h3>${O.esc(title)}</h3><p>${O.esc(text)}</p></div>`;
      }
      const forecast=O.forecast();
      $('.cx-roster small').textContent=`${tasks.filter(t=>O.status(t)==='verified').length} / ${tasks.length} verified`;
      const agents=Object.values(people).filter(p=>!p.human);
      const roster=JSON.stringify([agents.map(p=>[p.id,O.name(p.id)]),tasks.map(t=>[t.id,t.title])]);
      if(cast!==roster) {
        cast=roster;
        const options=agents.map(p=>`<option value="${p.id}">${O.esc(O.name(p.id))}</option>`).join('');
        $('.cx-slips').innerHTML=tasks.map(t=>`<label><span></span><b>${O.esc(t.title)}</b><select name="${t.id}" aria-label="Assign ${O.esc(t.title)}">${options}</select><small></small></label>`).join('');
      }
      tasks.forEach((task,i)=>{
        const row=$('.cx-slips').children[i],control=row.querySelector('select');
        const {start,end}=forecast.rows.find(r=>r.id===task.id);
        row.dataset.status=O.status(task);
        const portrait=row.firstElementChild;
        if(portrait.dataset.owner!==task.owner || reason==='people') {
          portrait.dataset.owner=task.owner;
          portrait.innerHTML=O.avatar(task.owner,32);
        }
        control.value=task.owner;control.disabled=step>=5;
        row.lastElementChild.textContent=step>=5?row.dataset.status:`${end-start} min`;
      });
    }
    $('.cx-slips').onchange=e=>{
      if(O.state.step>=5) return;
      const task=O.state.tasks.find(t=>t.id===e.target.name);
      task.owner=e.target.value;O.emit('tasks');
    };
    $('.cx-sheet').onclick=e=>{
      const target=e.target.closest('[data-show]')?.dataset.show;
      if(target==='scene') O.openScene();
      else if(target) {
        if(target==='foundry'&&O.state.step) O.state.selected=O.events[O.state.step].actor;
        O.open(target);
      }
    };
    update();return {update};
  });
})();
