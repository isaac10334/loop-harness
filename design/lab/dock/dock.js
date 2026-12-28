"use strict";
const $ = id => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
Object.assign(paths, {
  back:'M20 12H4M10 6L4 12l6 6', undo:'M3 11h12a6 6 0 0 1 0 12M9 5l-6 6 6 6', reset:'M4 10a8.5 8.5 0 1 1 .5 6M4 4v6h6',
  guide:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1',
  play:'M6 3l14 9-14 9Z', pause:'M6 4h4v16H6zM14 4h4v16h-4z', stop:'M5 5h14v14H5z', left:'M15 6l-6 6 6 6',
  move:'M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3M12 3v18M9 6l3-3 3 3M9 18l3 3 3-3',
  grip:'M8 5h.1M16 5h.1M8 12h.1M16 12h.1M8 19h.1M16 19h.1', arrange:'M3 3h8v8H3zM15 3h6v6h-6zM3 15h6v6H3zM13 13h8v8h-8z',
  float:'M14 4h6v6M20 4l-9 9M10 5H4v15h15v-6', dock:'M3 4h18v16H3zM3 10h18M13 10v10',
  presets:'M3 4v16M8 4v16M13 4v16M17 5l4 14', wave:'M2 12h3l3-9 5 18 4-14 2 5h3', phase:'M2 12C2-3 22 27 22 12S2 27 2 12Z',
  tone:'M5 3v7m0 5v6M12 3v3m0 5v10M19 3v11m0 5v2M2 13h6M9 8h6M16 16h6', seq:'M2 4h5v6H2zM10 4h4v6h-4zM17 4h5v6h-5zM2 14h5v6H2zM10 14h4v6h-4zM17 14h5v6h-5z',
  master:'M4 20v-7m5 7V4m6 16V9m5 11V6', volume:'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  dice:'M3 7q0-4 4-4h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4ZM8 8h.2M16 16h.2M12 12h.2M8 16h.2M16 8h.2', clear:'M9 20h12M7 20l-5-5 12-12 8 8-9 9zm0-10 9 8',
  top:'M3 4h18v16H3ZM3 11h18M6 7.5h12', bottom:'M3 4h18v16H3ZM3 13h18M6 16.5h12',
  west:'M3 4h18v16H3ZM11 4v16M7 7v10', east:'M3 4h18v16H3ZM13 4v16M17 7v10'
});
document.querySelectorAll('[data-icon]').forEach(i => i.outerHTML = icon(i.dataset.icon));

(() => {
  const names = {presets:'Presets', wave:'Wavetable', phase:'Phase', tone:'Tone', seq:'Sequencer', master:'Master'};
  const zones = {top:'Above', west:'Left', stack:'Stack', east:'Right', bottom:'Below'};
  const bench = $('bench'), viewport = bench.parentElement, history = [], gap = 10;
  const group = (...tabs) => ({id:tabs[0], tabs, active:tabs[0]});
  const split = (axis, f, a, b) => ({axis, f, a, b});
  const initial = () => {
    const [p,w,t,s,m] = [group('presets'),group('wave','phase'),group('tone'),group('seq'),group('master')];
    const root = innerWidth < 730 ? split('y',.222,w,split('y',.246,s,split('y',.38,t,split('y',.60,p,m))))
      : split('x',.77,split('y',.625,split('x',.296,p,w),s),split('y',.625,t,m));
    return {root, floats:[], next:0};
  };
  const leaves = n => n.tabs ? [n] : [...leaves(n.a),...leaves(n.b)];
  const groups = s => [...leaves(s.root),...s.floats];
  const byId = (s,id) => groups(s).find(n => n.id === id);
  const pane = n => $('p-'+n.id);
  const box = (x,y,w,h) => ({x,y,w,h});
  const place = (el,r) => Object.assign(el.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
  const tag = (action, label, glyph=action) => `<button data-act="${action}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;
  const main = () => box(0,0,viewport.clientWidth,viewport.clientHeight);
  const fit = (r,frame) => {
    const w = clamp(r.w,160,frame.w), h = clamp(r.h,165,frame.h);
    return box(clamp(r.x,0,frame.w-w),clamp(r.y,0,frame.h-h),w,h);
  };
  let state = initial(), grid, drag, menu, suppress = false;

  // One geometry pass serves both the live layout and the proposed drop.
  function layout(s) {
    const panes = {}, seams = [], frame = main();
    function measure(n) {
      if (n.tabs) return {n,w:156,h:165};
      const a = measure(n.a), b = measure(n.b);
      const x = n.axis === 'x' && a.w+b.w+gap <= frame.w;
      return {n,a,b,x,w:x ? a.w+b.w+gap : Math.max(a.w,b.w),h:x ? Math.max(a.h,b.h) : a.h+b.h+gap};
    }
    function assign(m, r) {
      const {n,a,b,x} = m;
      if (n.tabs) { panes[n.id] = r; return; }
      const axis = x ? 'w':'h', span = r[axis]-gap, size = clamp(Math.round(n.f*span), a[axis],span-b[axis]);
      const part = (offset, length) => x ? box(r.x+offset,r.y,length,r.h) : box(r.x,r.y+offset,r.w,length);
      seams.push({n,x,span,size,r:part(size,gap),lo:a[axis],hi:span-b[axis]});
      assign(a,part(0,size)); assign(b,part(size+gap,span-size));
    }
    const tree = measure(s);
    frame.h = Math.max(frame.h, Math.round(tree.h * (innerWidth<730 ? 1.68 : 1))); assign(tree,frame);
    return {frame,panes,seams};
  }
  function geometry(s) {
    const g = layout(s.root);
    for (const n of s.floats) g.panes[n.id] = fit(n.rect,g.frame);
    return g;
  }
  function position() {
    grid = geometry(state); bench.style.height = grid.frame.h+'px';
    for (const n of groups(state)) place(pane(n),grid.panes[n.id]);
    grid.seams.forEach(({r,x,span,size,lo,hi},i) => {
      const el = $('seam'+i); place(el,r); el.className = 'seam '+(x?'x':'y');
      el.setAttribute('aria-orientation',x?'vertical':'horizontal');
      for (const [key,v] of Object.entries({now:size,min:lo,max:hi})) el.setAttribute('aria-value'+key,Math.round(100*v/span));
    });
  }
  function render(focus) {
    // Park the instruments instead of reinitializing sound, scroll or controls.
    for (const key in names) $('rack').append($(key));
    bench.innerHTML = groups(state).map(n => {
      const tabs = n.tabs.map(k => `<button role="tab" id="tab-${k}" data-tab="${k}" aria-controls="${k}" aria-selected="${k===n.active}" tabindex="${k===n.active?0:-1}" title="Drag ${names[k]}">${icon(k)}${names[k]}</button>`).join('');
      return `<article id="p-${n.id}" data-group="${n.id}" class="panel${n.rect?' floating':''}"><div class="bar">
        <span class="grip" title="${n.rect?'Move window':'Drag group'}">${icon('grip')}</span><div role="tablist" aria-label="${names[n.active]} group">${tabs}</div>
        ${n.rect?tag('dock','Dock group'):tag('float','Float '+names[n.active])}${tag('arrange','Arrange '+names[n.active])}</div>
        ${n.rect?'<button class="sizer" aria-label="Resize window with arrow keys"></button>':''}</article>`;
    }).join('')+leaves(state.root).slice(1).map((n,i) => `<div role="separator" aria-label="Resize split ${i+1}" data-seam="${i}" id="seam${i}" tabindex="0"></div>`).join('');
    for (const n of groups(state)) {
      const content = $(n.active); content.setAttribute('role','tabpanel'); content.setAttribute('aria-labelledby','tab-'+n.active);
      pane(n).append(content);
    }
    position();
    bench.querySelectorAll('[aria-selected=true]').forEach(tab => tab.parentElement.scrollLeft = tab.offsetLeft);
    $('undo').disabled = !history.length;
    const count = leaves(state.root).length;
    $('counts').textContent = `${count} docked  /  ${state.floats.length} floating`;
    if (focus) $('tab-'+focus)?.focus({preventScroll:true});
  }
  function save(previous) {
    if (history.length >= 40) history.shift();
    history.push(previous); $('undo').disabled = false;
  }
  function commit(next,active,message,animate=false) {
    save(state); state=next; render(active); $('notice').textContent = message;
    if (active) {
      const el = $('tab-'+active).closest('article'); el.scrollIntoView({block:'nearest'});
      if (animate && !reduced.matches) el.animate([{transform:'scale(.986)',opacity:.78},{transform:'none',opacity:1}],{duration:155,easing:'cubic-bezier(.16,1,.3,1)'});
    }
  }
  const signature = n => leaves(n).map(g=>g.id).join('/');
  function origin(n,id) {
    if (n.tabs) return;
    if (n.a.id===id || n.b.id===id) {
      const first = n.a.id===id;
      return {first,axis:n.axis,f:n.f,sibling:signature(first?n.b:n.a)};
    }
    return origin(n.a,id) || origin(n.b,id);
  }
  function replace(n,id,value) {
    if (signature(n)===id) return typeof value==='function' ? value(n) : value;
    if (n.tabs) return n;
    n.a = replace(n.a,id,value); n.b = replace(n.b,id,value);
    return n.a && n.b ? n : n.a || n.b;
  }
  // Remove before inserting so vacating a split never leaves a dead tile.
  function propose(from,key,to,zone,rect) {
    const s = structuredClone(state), src = byId(s,from), moving = key ? [key] : src.tabs;
    const active = key || src.active, whole = src.tabs.length === moving.length;
    if (from===to && (whole || zone==='stack')) return;
    if (whole) {
      if (!src.rect && !s.root.axis) return;
      s.root = replace(s.root,from,null); s.floats = s.floats.filter(n => n.id!==from);
    } else {
      src.tabs = src.tabs.filter(k=>k!==key);
      if (src.active===key) src.active=src.tabs[0];
    }
    const piece = {id:whole ? from : 'g'+(++s.next),tabs:moving,active};
    let id=piece.id;
    if (zone==='float') {
      const old = grid.panes[from], w = clamp(old.w,324,530), h = clamp(old.h,260,400);
      piece.rect = rect || box(old.x+(old.w-w)/2+26,old.y+30,w,h);
      piece.home = whole ? src.home || origin(state.root,from) : from;
      s.floats.push(piece);
    } else if (zone==='restore') {
      const {sibling,first,axis,f}=src.home;
      s.root=replace(s.root,sibling,n=>first ? split(axis,f,piece,n) : split(axis,f,n,piece));
      if (!byId(s,id)) return;
    } else {
      const target = byId(s,to); if (!target) return;
      if (zone==='stack') {
        target.tabs.push(...moving); target.active=active; id=to;
      } else {
        if (target.rect) return;
        const [a,b] = ['west','top'].includes(zone) ? [piece,target] : [target,piece];
        s.root = replace(s.root,to,split(['west','east'].includes(zone)?'x':'y',.5,a,b));
      }
    }
    const next = geometry(s);
    if (['west','east'].includes(zone) && next.panes[id].y!==next.panes[to].y) return;
    return {s,id,active,next,zone};
  }
  function apply(p,animate=false) {
    if (p) commit(p.s,p.active,`${names[p.active]}: ${zones[p.zone] || (p.zone==='restore'?'Docked':'Floating')}`,animate);
    else $('notice').textContent = 'Keep at least one panel docked.';
  }
  function activate(n,k) {
    if (n.active===k) return;
    n.active=k; render(k);
  }
  function arrange(n) {
    menu=n;
    $('moving').innerHTML = n.tabs.map(k => `<option value="${k}">${names[k]}</option>`).join('')+(n.tabs.length>1?'<option value="">Whole group</option>':'');
    $('moving').value=n.active; options(); $('arranger').showModal();
  }
  function options() {
    const key=$('moving').value, dest=$('destination'), last=dest.value;
    dest.innerHTML=groups(state).filter(n=>n!==menu || (key && menu.tabs.length>1 && !menu.rect)).map(n=>`<option value="${n.id}">${n.tabs.map(k=>names[k]).join(' + ')}${n.rect?' (floating)':''}</option>`).join('');
    if (Array.from(dest.options).some(o=>o.value===last)) dest.value=last;
    $('choices').innerHTML=Object.entries(zones).map(([zone,label])=>`<button data-zone="${zone}" ${propose(menu.id,key,dest.value,zone)?'':'disabled'}>${icon(zone)}${label}</button>`).join('');
    $('detach').disabled=!propose(menu.id,key,null,'float') || (menu.rect && (!key || menu.tabs.length===1));
  }
  $('moving').onchange=$('destination').onchange=options;
  $('arranger').onclick = e => {
    const button=e.target.closest('button'); if (!button) return;
    $('arranger').close();
    if (button.id!=='cancel') apply(propose(menu.id,$('moving').value,$('destination').value,button.dataset.zone || 'float'),!!e.detail);
  };
  $('help').onclick = ()=>$('guide').showModal();
  $('reset').onclick = ()=>{ if (!drag) {commit(initial(),null,'Layout reset'); viewport.scrollTop=0;} };
  $('undo').onclick = ()=>{ if (!drag && history.length) {state=history.pop(); render(); $('notice').textContent='Layout restored';} };
  bench.addEventListener('click',e=>{
    const btn=e.target.closest('button'), article=btn?.closest('article'); if (!article || suppress) return;
    const n=byId(state,article.dataset.group);
    if (btn.dataset.tab) activate(n,btn.dataset.tab);
    if (btn.dataset.act==='arrange') arrange(n);
    if (btn.dataset.act==='float') apply(propose(n.id,n.active,null,'float'),!!e.detail);
    if (btn.dataset.act==='dock') {
      const home=leaves(state.root).find(g=>g.id===n.home), target=home || leaves(state.root).at(-1);
      const restored=n.home?.sibling && propose(n.id,null,null,'restore');
      apply(restored || propose(n.id,null,target.id,home?'stack':'bottom'),!!e.detail);
    }
  });
  function elevate(n) {
    if (!n?.rect || state.floats.at(-1)===n) return;
    state.floats=state.floats.filter(f=>f!==n).concat(n);
    state.floats.forEach((f,i)=>pane(f).style.zIndex=5+i);
  }
  bench.addEventListener('focusin',e=>e.target.closest('article') && elevate(byId(state,e.target.closest('article').dataset.group)));
  function resize(seam,delta) {
    let length=seam.size+delta;
    if (Math.abs(length-seam.span/2)<5) length=seam.span/2;
    seam.n.f=clamp(length,seam.lo,seam.hi)/seam.span;
    position();
  }
  function windowRect(n,r,dx,dy,size) {
    n.rect=fit(size ? box(r.x,r.y,Math.min(r.w+dx,grid.frame.w-r.x),Math.min(r.h+dy,grid.frame.h-r.y)) : box(r.x+dx,r.y+dy,r.w,r.h),grid.frame);
    grid.panes[n.id]=n.rect; place(pane(n),n.rect);
  }
  document.addEventListener('keydown',e=>{
    if (document.querySelector('dialog[open]')) return;
    if (drag) { if (e.key==='Escape') finish(false); return; }
    if (e.target.matches('input,select')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='z') {e.preventDefault();$('undo').click();return;}
    if (!e.key.startsWith('Arrow')) return;
    const el=e.target, n=byId(state,el.closest('article')?.dataset.group);
    const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
    if (el.dataset.tab && dx) activate(n,n.tabs[(n.tabs.indexOf(n.active)+n.tabs.length+dx)%n.tabs.length]);
    else if (el.matches('.seam')) {
      const seam=grid.seams[el.dataset.seam]; save(structuredClone(state)); resize(seam,(seam.x?dx:dy)*14);
    } else if (el.matches('.sizer')) {save(structuredClone(state));windowRect(n,grid.panes[n.id],dx*16,dy*16,true);}
    else return;
    e.preventDefault();
  });

  const ghost=$('ghost');
  function locate(e) {
    const r=bench.getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top};
  }
  function inside(r,x,y) {return x>=r.x && y>=r.y && x<=r.x+r.w && y<=r.y+r.h;}
  function guide(e) {
    const d=drag,{x,y}=locate(e), {id:from}=d.n;
    ghost.style.transform=`translate3d(${clamp(e.clientX+15,0,innerWidth-148)}px,${e.clientY-46}px,0)`;
    const target=groups(state).reverse().find(n=>inside(grid.panes[n.id],x,y));
    const rail=e.clientY>=$('rail').parentElement.getBoundingClientRect().top && e.clientY<=innerHeight;
    let zone='',cx,cy;
    if (rail || e.altKey) zone='float';
    else if (target) {
      const r=grid.panes[target.id]; cx=r.x+r.w/2;cy=r.y+r.h/2;
      const u=(x-cx)/r.w,v=(y-cy)/r.h;
      zone=target.rect || (Math.abs(u)<.24 && Math.abs(v)<.24) ? 'stack' : Math.abs(u)>Math.abs(v) ? u<0?'west':'east' : v<0?'top':'bottom';
      if (!target.rect) for (const [name,ox,oy] of [['top',0,-42],['west',-42,0],['stack',0,0],['east',42,0],['bottom',0,42]]) {
        if (Math.abs(x-cx-ox)<=21 && Math.abs(y-cy-oy)<=21) zone=name;
      }
    }
    const token=zone+':'+target?.id;
    if (d.token===token) return;
    d.token=token; d.drop=zone && propose(from,d.key,target?.id,zone);
    $('rail').classList.toggle('armed',!!d.drop && zone==='float');
    d.overlay.replaceChildren();
    if (!d.drop) return;
    const {id,next}=d.drop;
    const preview=document.createElement('div'); preview.id='preview'; preview.dataset.zone=zone;
    preview.innerHTML=`<b>${zone==='stack'?'Stack':zone==='float'?'Float':'Split '+zones[zone].toLowerCase()}</b>`;
    place(preview,next.panes[id]); d.overlay.append(preview);
    if (zone==='float') return;
    const compass=document.createElement('div'); compass.id='compass';
    compass.innerHTML=Object.keys(zones).filter(z=>!target.rect || z==='stack').map(z=>`<i data-zone="${z}" class="${z===zone?'lit':''}">${icon(z)}</i>`).join('');
    place(compass,box(cx-61,cy-61,122,122));d.overlay.append(compass);
  }
  bench.addEventListener('pointerdown',e=>{
    if (drag || e.button!==0 || !e.isPrimary) return;
    const n=byId(state,e.target.closest('article')?.dataset.group); elevate(n);
    const el=e.target.closest('.bar,.sizer,.seam'); if (!el || e.target.closest('[data-act]')) return;
    const key=e.target.closest('[data-tab]')?.dataset.tab, seam=grid.seams[el.dataset.seam];
    const mode=seam?'seam':el.matches('.sizer')?'size':n.rect&&!key?'move':'dock';
    drag={n,mode,key,seam,r:n && grid.panes[n.id],x:e.clientX,y:e.clientY,pointer:e.pointerId,prior:structuredClone(state)};
    suppress=false;
  });
  function motion(e) {
    const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
    if (!d.started) {
      if (Math.hypot(dx,dy)<5) return;
      d.started=true;suppress=true;bench.setPointerCapture(e.pointerId);document.body.dataset.drag=d.mode;
      if (d.mode==='dock') {
        pane(d.n).classList.add('source'); ghost.hidden=false;
        ghost.textContent= !d.key && d.n.tabs.length>1 ? d.n.tabs.length+' tabs' : names[d.key||d.n.active];
        d.overlay=document.createElement('div'); d.overlay.id='overlay'; bench.append(d.overlay);
      }
    }
    if (d.mode==='dock') guide(e);
    else if (d.seam) resize(d.seam,d.seam.x?dx:dy);
    else windowRect(d.n,d.r,dx,dy,d.mode==='size');
  }
  function finish(ok) {
    const d=drag; drag=null;
    if (!d?.started) return;
    cancelAnimationFrame(d.frame);
    if (bench.hasPointerCapture(d.pointer)) bench.releasePointerCapture(d.pointer);
    delete document.body.dataset.drag; $('rail').classList.remove('armed'); ghost.hidden=true;
    if (d.n) pane(d.n).classList.remove('source');
    d.overlay?.remove();
    if (d.mode==='dock') {if (ok && d.drop) apply(d.drop,true);else $('notice').textContent='Move canceled';}
    else if (!ok) {state=d.prior; render();} else save(d.prior);
    setTimeout(()=>suppress=false,0);
  }
  document.addEventListener('pointermove',e=>{
    if (drag?.pointer!==e.pointerId) return;
    cancelAnimationFrame(drag.frame);drag.frame=requestAnimationFrame(()=>motion(e));
  });
  document.addEventListener('pointerup',e=>{
    if (drag?.pointer!==e.pointerId) return;
    cancelAnimationFrame(drag.frame);
    if (drag.started || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=5) motion(e);
    finish(true);
  });
  document.addEventListener('pointercancel',()=>finish(false));
  window.addEventListener('blur',()=>finish(false));
  let narrow=innerWidth<730;
  window.addEventListener('resize',()=>{
    finish(false);
    if (narrow!==(innerWidth<730) && !history.length) {
      const active=byId(state,'wave').active;
      state=initial(); byId(state,'wave').active=active; render();
    } else position();
    narrow=innerWidth<730;
  });
  render();
})();
