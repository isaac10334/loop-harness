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
    window.dockPaint?.();
  }
  function render(focus) {
    // Park the instruments instead of reinitializing sound, scroll or controls.
    for (const key in names) $('rack').append($(key));
    bench.innerHTML = groups(state).map(n => {
      const tabs = n.tabs.map(k => `<button role="tab" id="tab-${k}" data-tab="${k}" aria-controls="${k}" aria-selected="${k===n.active}" tabindex="${k===n.active?0:-1}" aria-keyshortcuts="Control+Shift+ArrowLeft Control+Shift+ArrowRight" title="Drag ${names[k]} or reorder with Ctrl+Shift+←/→">${icon(k)}${names[k]}</button>`).join('');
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
  // Project the new scroll origin too: removing a row can shorten the entire desk.
  function reveal(r,frame) {
    const end=r.y+r.h-viewport.clientHeight;
    return clamp(clamp(viewport.scrollTop,Math.min(r.y,end),Math.max(r.y,end)),0,frame.h-viewport.clientHeight);
  }
  function commit(next,active,message,animate=false) {
    save(state); state=next; render(active); $('notice').textContent = message;
    if (active) {
      const el=$('tab-'+active).closest('article');
      viewport.scrollTop=reveal(grid.panes[el.dataset.group],grid.frame);
      if (animate && !reduced.matches) el.animate([
        {transform:'scale(.979)',opacity:.75},{transform:'scale(1.002)',opacity:1,offset:.66},{transform:'none'}
      ],{duration:175,easing:'cubic-bezier(.2,.76,.35,1)'});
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
  function propose(from,key,to,zone,slot) {
    const s = structuredClone(state), src = byId(s,from), moving = key ? [key] : src.tabs;
    const active = key || src.active, whole = src.tabs.length === moving.length;
    if (from===to && (whole || zone==='stack')) return;
    if (zone==='insert' && from===to) {
      const index=src.tabs.indexOf(key);
      if (slot>index) slot--; // The cursor denotes a gap in the original strip.
      if (slot===index) return;
    }
    if (whole) {
      if (!src.rect && !s.root.axis) return;
      s.root = replace(s.root,from,null); s.floats = s.floats.filter(n => n.id!==from);
    } else {
      src.tabs = src.tabs.filter(k=>k!==key);
      if (src.active===key) src.active=src.tabs[0];
    }
    const join=zone==='stack' || zone==='insert';
    const piece = {id:whole || join ? from : 'g'+(++s.next),tabs:moving,active};
    let id=piece.id;
    if (zone==='float') {
      const old = grid.panes[from], w = clamp(old.w,324,530), h = clamp(old.h,260,400);
      piece.rect = box(old.x+(old.w-w)/2+26,old.y+30,w,h);
      piece.home = whole ? src.home || origin(state.root,from) : from;
      s.floats.push(piece);
    } else if (zone==='restore') {
      const {sibling,first,axis,f}=src.home;
      s.root=replace(s.root,sibling,n=>first ? split(axis,f,piece,n) : split(axis,f,n,piece));
      if (!byId(s,id)) return;
    } else {
      const target = byId(s,to); if (!target) return;
      if (join) {
        target.tabs.splice(slot??target.tabs.length,0,...moving); target.active=active; id=to;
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
    if (p) {
      const result=p.zone==='insert' ? `Tab ${byId(p.s,p.id).tabs.indexOf(p.active)+1}` : zones[p.zone] || (p.zone==='restore'?'Docked':'Floating');
      commit(p.s,p.active,`${names[p.active]}: ${result}`,animate && p.zone!=='insert');
    }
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
    grid.panes[n.id]=n.rect; place(pane(n),n.rect); window.dockPaint?.();
  }
  document.addEventListener('keydown',e=>{
    if (document.querySelector('dialog[open]')) return;
    if (drag) {
      if (e.key==='Escape') {e.preventDefault();finish(false);}
      else if (['Tab','Enter',' '].includes(e.key)) e.preventDefault();
      return;
    }
    if (e.target.matches('input,select')) return;
    if (e.target.dataset.tab && (e.key==='ContextMenu' || (e.shiftKey && e.key==='F10'))) {
      e.preventDefault(); arrange(byId(state,e.target.closest('article').dataset.group));return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='z') {e.preventDefault();$('undo').click();return;}
    if (!e.key.startsWith('Arrow')) return;
    const el=e.target, n=byId(state,el.closest('article')?.dataset.group);
    const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
    if (el.dataset.tab && dx && e.ctrlKey && e.shiftKey) {
      const index=n.tabs.indexOf(el.dataset.tab)+dx;
      if (index>=0 && index<n.tabs.length) apply(propose(n.id,el.dataset.tab,n.id,'insert',index+(dx>0)));
    } else if (el.dataset.tab && dx) activate(n,n.tabs[(n.tabs.indexOf(n.active)+n.tabs.length+dx)%n.tabs.length]);
    else if (el.matches('.seam')) {
      const seam=grid.seams[el.dataset.seam]; save(structuredClone(state)); resize(seam,(seam.x?dx:dy)*14);
    } else if (el.matches('.sizer')) {save(structuredClone(state));windowRect(n,grid.panes[n.id],dx*16,dy*16,true);}
    else return;
    e.preventDefault();
  });

  const ghost=$('ghost');
  // One small bitmap per pickup. Sample visible instruments, never clone live controls or IDs.
  function sample(key,canvas) {
    const c=canvas.getContext('2d'), src=$(key); c.scale(2,2);
    if (key==='wave' || key==='phase') {
      const plot=key==='wave'?$('terrain'):$('orbit');
      if (!plot.clientWidth) {
        src.classList.add('sampling'); $('scan').dispatchEvent(new Event('input')); src.classList.remove('sampling');
      }
      c.drawImage(plot,0,0,164,76);
    } else if (key==='seq') {
      src.querySelectorAll('.pad').forEach((pad,i)=>{
        c.fillStyle=pad.ariaPressed==='true' ? pad.style.getPropertyValue('--color') : '#373941';
        c.globalAlpha=pad.classList.contains('muted') ? .42 : 1;
        c.fillRect(4+(i%16)*9.8,9+(i>>4)*15,8,12);
      });
    } else if (key==='presets') {
      const rows=[...src.querySelectorAll('.patch-row:not([hidden])')];
      rows.sort((a,b)=>(b.firstElementChild.ariaPressed==='true')-(a.firstElementChild.ariaPressed==='true'));
      c.font='600 11px Segoe UI'; c.fillStyle='#eee';
      rows.slice(0,3).forEach((row,i)=>{
        c.drawImage(row.querySelector('canvas'),7,4+i*24,20,20);
        c.fillText(row.querySelector('.load span').firstChild.data,34,18+i*24);
      });
      if (!rows.length) c.fillText('No matching presets',15,40);
    } else if (key==='tone') {
      src.querySelectorAll('#dials input').forEach((input,i)=>{
        const x=23+i*39; c.lineWidth=3.5;
        for(const amount of [100,+input.value]) {
          c.beginPath(); c.arc(x,36,14,Math.PI*.75,Math.PI*(.75+amount*.015));
          c.strokeStyle=amount===+input.value?input.closest('label').style.getPropertyValue('--color'):'#373941'; c.stroke();
        }
        c.fillStyle='#eee'; c.textAlign='center'; c.fillText(input.value,x,40);
      });
    } else {
      src.querySelectorAll('#meters i').forEach((meter,i)=>{
        for(let j=0;j<30;j++) {
          c.fillStyle=j/30<parseFloat(meter.style.getPropertyValue('--level'))/100 ? (j>20?'#ffcb72':'#73e0bd') : '#41424a';
          c.fillRect(7+j*5,14+i*13,4,10);
        }
      });
      c.fillStyle='#ddd';c.font='12px Bahnschrift';c.fillText($('db').textContent,8,60);
    }
  }
  function pickup(d) {
    const key=d.key||d.n.active, count=d.key?1:d.n.tabs.length;
    pane(d.n).classList.add('source');
    ghost.innerHTML=`<div class="mini"><strong>${icon(key)}${names[key]}${count>1?' +'+(count-1):''}${icon('grip')}</strong><canvas width="328" height="152"></canvas></div>`;
    ghost.setAttribute('aria-hidden','true'); ghost.hidden=false;
    sample(key,ghost.querySelector('canvas'));
    d.overlay=document.createElement('div'); d.overlay.id='overlay'; d.overlay.setAttribute('aria-hidden','true');
    d.preview=document.createElement('div');d.preview.id='preview';d.preview.innerHTML='<b></b>';
    d.compass=document.createElement('div');d.compass.id='compass';d.compass.hidden=true;
    d.compass.innerHTML=Object.keys(zones).map(z=>`<i data-zone="${z}">${icon(z)}</i>`).join('');
    d.overlay.append(d.compass);bench.append(d.overlay);
    d.bounds=viewport.getBoundingClientRect();d.width=ghost.offsetWidth;d.height=ghost.offsetHeight;
    d.targets=groups(state).reverse().filter(n=>n!==d.n || count<n.tabs.length);
    d.cursor=document.createElement('i');d.cursor.id='tab-slot';
    d.strips=new Map(d.targets.map(n=>{
      const list=pane(n).querySelector('[role=tablist]'), r=list.getBoundingClientRect();
      const track=box(r.left-d.bounds.left,r.top-d.bounds.top+viewport.scrollTop,r.width,r.height);
      const stops=[...list.children].map(tab=>track.x+tab.offsetLeft-list.scrollLeft);
      stops.push(stops.at(-1)+list.lastElementChild.offsetWidth);
      return [n,{track,stops}];
    }));
    d.tilt=0; d.lastX=d.x; d.lastTime=performance.now();
    d.floating=propose(d.n.id,d.key,null,'float');
  }
  // The pickup stays locked 1:1 to the cursor. Only its lean has inertia.
  function carry(d,x,y) {
    const now=performance.now(), dt=Math.min(48,now-d.lastTime);
    d.tilt=reduced.matches?0:clamp((d.tilt+(x-d.lastX)*.039)*Math.exp(-dt/67),-4,4);
    d.lastX=x;d.lastTime=now;
    // Glide along the top edge. Ease the offset (never the pointer) only in a tight corner.
    const margin=d.corner?76:25;
    d.corner=y<d.height+margin && x>innerWidth-d.width-margin;
    const inset=d.zone==='insert'?65:18;
    const offset=d.corner?-d.width-inset:inset;
    d.offset=offset+((d.offset??offset)-offset)*(reduced.matches?0:Math.exp(-dt/42));
    d.sliding=Math.abs(d.offset-offset)>.25;
    const left=clamp(x+d.offset,9,innerWidth-d.width-9);
    const space=14+(d.target ? clamp(118-Math.hypot(x-d.cx,y-d.cy),0,54) : 0);
    const top=Math.max(8,y-d.height-space);
    ghost.style.transform=`translate3d(${left}px,${top}px,0) rotate(${d.tilt.toFixed(2)}deg)`;
  }
  const inside=(r,x,y,pad)=>x>=r.x-pad && y>=r.y-pad && x<=r.x+r.w+pad && y<=r.y+r.h+pad;
  function direction(dx,dy,prior,r) {
    // Radial near the compass, proportionate to the panel at its edges.
    const ax=Math.abs(dx),ay=Math.abs(dy), radius=Math.max(ax,ay);
    if (radius<(prior==='stack'?27:21)) return 'stack';
    const h=dx<0?'west':'east',v=dy<0?'top':'bottom';
    const k=clamp((radius-64)/68,0,1), min=Math.min(r.w,r.h);
    return ax*(1-k+k*min/r.w)+(prior===h?7:0)>ay*(1-k+k*min/r.h)+(prior===v?7:0)?h:v;
  }
  function guide(d,e) {
    const {clientX:px,clientY:py}=e, b=d.bounds, scroll=viewport.scrollTop;
    const x=px-b.left,y=py-b.top+scroll, onDesk=px>=b.left && px<=b.right && py>=b.top && py<b.bottom;
    const floating=(py>=b.bottom && py<innerHeight && px>=0 && px<innerWidth) || (e.altKey && onDesk);
    let target,zone,drop;
    const hit=onDesk && d.targets.find(n=>inside(n===d.n && n.rect ? d.strips.get(n).track : grid.panes[n.id],x,y,0));
    const strip=d.strips.get(hit);
    // Restrict insertion to actual tab faces, leaving the outer edge available to split.
    if (!floating && strip && inside(strip.track,x,y,0) && y>=strip.track.y+5) {
      const {track,stops}=strip;
      let slot=0;
      while(slot+1<stops.length && x>=(stops[slot]+stops[slot+1])/2) slot++;
      if (d.zone==='insert' && d.strip===hit && d.slot===slot) return;
      d.zone='insert';d.strip=hit;d.slot=slot;d.target=null;
      d.drop=propose(d.n.id,d.key,hit.id,'insert',slot);
      d.compass.hidden=true;d.preview.remove();$('rail').classList.remove('armed');
      if (d.drop) {
        place(d.cursor,box(clamp(stops[slot],track.x,track.x+track.w)-1.5,track.y+5,3,track.h-10));
        d.overlay.append(d.cursor);
      } else d.cursor.remove();
      window.dockPaint?.();return;
    }
    if (d.zone==='insert') d.cursor.remove();
    if (floating) {zone='float';drop=d.floating;}
    else if (onDesk) {
      // Cross the full gutter plus 4px before handing off. Floating layers win immediately.
      target=d.target && !hit?.rect && inside(grid.panes[d.target.id],x,y,d.target.rect?4:gap+4) ? d.target : hit;
      if (target===d.n && y<d.r.y+42) target=null;
      if (target) {
        const r=grid.panes[target.id],cx=r.x+r.w/2,cy=r.y+r.h/2;
        d.cx=cx+b.left;d.cy=cy+b.top-scroll;
        if (target!==d.target) {
          d.options={};
          for (const item of d.compass.children) {
            const z=item.dataset.zone;
            d.options[z]=propose(d.n.id,d.key,target.id,z);
            item.classList.toggle('disabled',!d.options[z]);
            item.hidden=!!target.rect && z!=='stack';
          }
          place(d.compass,box(cx-64,cy-64,128,128));
        }
        zone=target.rect?'stack':direction(x-cx,y-cy,target===d.target?d.zone:null,r);
        drop=d.options[zone];
      }
    }
    if (d.ready && target===d.target && zone===d.zone && d.scroll===scroll) return;
    Object.assign(d,{ready:true,target,zone,drop,scroll});
    $('rail').classList.toggle('armed',!!drop && floating);
    d.compass.hidden=!target;
    for (const item of d.compass.children) item.classList.toggle('lit',!!drop && item.dataset.zone===zone);
    if (drop) {
      const r=drop.next.panes[drop.id], offset=scroll-reveal(r,drop.next.frame);
      place(d.preview,{...r,y:r.y+offset});
      d.preview.dataset.zone=zone;
      d.preview.firstChild.textContent=zone==='stack'?'Stack':zone==='float'?'Float':'Split '+zones[zone].toLowerCase();
      if (!d.preview.isConnected) d.overlay.prepend(d.preview);
    } else d.preview.remove();
    window.dockPaint?.();
  }
  bench.addEventListener('pointerdown',e=>{
    if (drag || e.button!==0 || !e.isPrimary) return;
    const n=byId(state,e.target.closest('article')?.dataset.group); elevate(n);
    const el=e.target.closest('.bar,.sizer,.seam'); if (!el || e.target.closest('[data-act]')) return;
    const key=e.target.closest('[data-tab]')?.dataset.tab, seam=grid.seams[el.dataset.seam];
    const mode=seam?'seam':el.matches('.sizer')?'size':n.rect&&!key?'move':'dock';
    drag={n,mode,key,seam,r:n && grid.panes[n.id],x:e.clientX,y:e.clientY,pointer:e.pointerId,prior:structuredClone(state),startScroll:viewport.scrollTop};
    suppress=false;
  });
  function schedule(d) {
    if (!d.frame) d.frame=requestAnimationFrame(()=>{d.frame=0;motion(d,d.event);});
  }
  function motion(d,e,release=false) {
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if (!d.started) {
      if (Math.hypot(dx,dy)<5) return;
      d.started=true;suppress=true;document.body.dataset.drag=d.mode;
      if (!release) bench.setPointerCapture(e.pointerId);
      if (d.mode==='dock') pickup(d);
    }
    if (d.mode==='dock') {
      const {left,right,top,bottom}=d.bounds, {clientX:x,clientY:y}=e;
      const before=viewport.scrollTop;
      if (!release && x>left && x<right && y>=top && y<bottom && !e.altKey) {
        const speed=Math.max(0,36-Math.min(y-top,bottom-y));
        if (speed) viewport.scrollTop+=Math.ceil(speed*.45)*(y-top<36?-1:1);
      }
      guide(d,e);carry(d,x,y);
      if (!release && (d.sliding || viewport.scrollTop!==before || Math.abs(d.tilt)>.04)) schedule(d);
    } else if (d.seam) resize(d.seam,d.seam.x?dx:dy);
    else windowRect(d.n,d.r,dx,dy,d.mode==='size');
  }
  function finish(ok) {
    const d=drag;drag=null;
    if (!d) return;
    cancelAnimationFrame(d.frame);
    if (!d.started) return;
    if (bench.hasPointerCapture(d.pointer)) bench.releasePointerCapture(d.pointer);
    delete document.body.dataset.drag;
    if (d.mode==='dock') {
      $('rail').classList.remove('armed'); ghost.hidden=true;ghost.replaceChildren();
      pane(d.n).classList.remove('source'); d.overlay.remove();
      if (ok && d.drop) apply(d.drop,true);
      else {viewport.scrollTop=d.startScroll;$('notice').textContent='Move canceled';}
      window.dockPaint?.();
    } else if (!ok) {state=d.prior; render();} else save(d.prior);
    setTimeout(()=>suppress=false,0);
  }
  document.addEventListener('pointermove',e=>{
    if (drag?.pointer!==e.pointerId) return;
    drag.event=e; schedule(drag);
  });
  document.addEventListener('pointerup',e=>{
    if (drag?.pointer!==e.pointerId) return;
    motion(drag,e,true);finish(true);
  });
  viewport.addEventListener('scroll',()=>{
    if (drag?.overlay && drag.scroll!==viewport.scrollTop) schedule(drag);
    window.dockPaint?.();
  });
  document.addEventListener('pointercancel',e=>{if (drag?.pointer===e.pointerId) finish(false);});
  bench.addEventListener('lostpointercapture',e=>{if (e.target===bench && drag?.pointer===e.pointerId) finish(false);});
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
