"use strict";
const $ = id => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
Object.assign(paths, {
  back:'M20 12H4M10 6L4 12l6 6', undo:'M3 11h12a6 6 0 0 1 0 12M9 5l-6 6 6 6', reset:'M4 10a8.5 8.5 0 1 1 .5 6M4 4v6h6',
  inspect:'M9 4 3 6v12l6 2zM15 4l6 2v12l-6 2zM12 2v2m0 4v2m0 4v2m0 4v2',
  guide:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1',
  play:'M6 3l14 9-14 9Z', pause:'M6 4h4v16H6zM14 4h4v16h-4z', stop:'M5 5h14v14H5z', left:'M15 6l-6 6 6 6',
  move:'M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3M12 3v18M9 6l3-3 3 3M9 18l3 3 3-3',
  grip:'M8 5h.1M16 5h.1M8 12h.1M16 12h.1M8 19h.1M16 19h.1', arrange:'M3 3h8v8H3zM15 3h6v6h-6zM3 15h6v6H3zM13 13h8v8h-8z',
  float:'M14 4h6v6M20 4l-9 9M10 5H4v15h15v-6', dock:'M3 4h18v16H3zM3 10h18M13 10v10',
  pixels:'M3 8h3V5h3v3h6V5h3v3h3v9h-3v3H6v-3H3zM8 12v1m8-1v1M11 16h2',
  swarm:'M5 6h.5m9-3h.5M10 9h.5M4 14h.5M10 20h.5M20 15h.5M14 13h.5M20 7h.5M16 19h.5',
  foil:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM14 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0ZM6 12a6 6 0 0 1 6-6m6 6a6 6 0 0 1-6 6',
  filament:'M3 4Q12 4 21 20M3 9Q12 4 21 15M3 14Q12 4 21 10M3 19Q12 4 21 5',
  relief:'M2 9l10-6 10 6-10 6zM2 15l10 6 10-6', liquid:'M12 2Q4 12 5 16a7 7 0 0 0 14 0Q20 12 12 2Z',
  widget:'M3 5h18v14H3zM3 10h18m-6 0v9',library:'M2 6h8l2 3h10v11H2z',pulse:'M2 12h5l3-8 4 16 3-8h5',
  patch:'M3 4h6v6H3zM15 14h6v6h-6zM9 7h8v7',relay:'M3 4v16l16-8zM21 4v16',forecast:'M6 19a4 4 0 0 1-1-8 7 7 0 0 1 14 0 4 4 0 0 1-1 8z',
  presets:'M3 4v16M8 4v16M13 4v16M17 5l4 14', wave:'M2 12h3l3-9 5 18 4-14 2 5h3', phase:'M2 12C2-3 22 27 22 12S2 27 2 12Z',
  tone:'M5 3v7m0 5v6M12 3v3m0 5v10M19 3v11m0 5v2M2 13h6M9 8h6M16 16h6', seq:'M2 4h5v6H2zM10 4h4v6h-4zM17 4h5v6h-5zM2 14h5v6H2zM10 14h4v6h-4zM17 14h5v6h-5z',
  master:'M4 20v-7m5 7V4m6 16V9m5 11V6', volume:'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  dice:'M3 7q0-4 4-4h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4ZM8 8h.2M16 16h.2M12 12h.2M8 16h.2M16 8h.2', clear:'M9 20h12M7 20l-5-5 12-12 8 8-9 9zm0-10 9 8',
  top:'M3 4h18v16H3ZM3 11h18M6 7.5h12', bottom:'M3 4h18v16H3ZM3 13h18M6 16.5h12',
  west:'M3 4h18v16H3ZM11 4v16M7 7v10', east:'M3 4h18v16H3ZM13 4v16M17 7v10'
});
document.querySelectorAll('[data-icon]').forEach(i => i.outerHTML = icon(i.dataset.icon));

window.magneticDock = function(host) {
  const names = host?.tools ?? {presets:'Presets', wave:'Wavetable', phase:'Phase', tone:'Tone', seq:'Sequencer', master:'Master'};
  const workspace=dockWorkspace(names,openInstrument,host);
  const zones = {top:'Above', west:'Left', stack:'Stack', east:'Right', bottom:'Below'};
  const bench = $('bench'), viewport = bench.parentElement, history = [], future = [], gap = 18;
  Object.assign(paths, {
    views:'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
    fold:'M4 16h16v4H4zM7 5l5 5 5-5',
    swap:'M4 8h16l-5-5m5 13H4l5 5',
  });
  const group = (...tabs) => ({id:tabs[0], tabs, active:tabs[0]});
  const split = (axis, f, a, b) => ({axis, f, a, b});
  const initial = () => {
    if (host) return host.layout();
    const [p,w,t,s,m] = [group('presets'),group('wave','phase'),group('tone'),group('seq'),group('master')];
    if (workspace.nested) return {root:split('x',.56,group('pixels','foil'),group('swarm','filament')),floats:[],folded:[],next:0};
    if (workspace.lab) {w.tabs.unshift('pixels');w.active='pixels';}
    const root = innerWidth < 730 ? split('y',.222,w,split('y',.246,s,split('y',.38,t,split('y',.60,p,m))))
      : split('x',.77,split('y',.625,split('x',.296,p,w),s),split('y',.625,t,m));
    return {root, floats:[], folded:[], next:0};
  };
  const leaves = n => n.tabs ? [n] : [...leaves(n.a),...leaves(n.b)];
  const groups = s => [...leaves(s.root),...s.floats];
  const byId = (s,id) => groups(s).find(n => n.id === id) || s.folded.find(n => n.id === id);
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
  const physics = dockKinetics(bench,viewport);
  const stacks=dockStacks((id,mode)=>{
    const n=byId(state,id);
    if (!n || drag || plans.open || (n.view || 'tabs')===mode) return;
    const next=structuredClone(state);byId(next,id).view=mode;
    commit(next,n.active,'Stack view: '+mode);
  });
  const plans = dockBlueprints(bench,names,workspace,()=>{
    if (drag) return false;
    stacks.reset();physics.stop();
    if (plans.open) position();
    return true;
  });

  // One geometry pass serves both the live layout and the proposed drop.
  function layout(s,frame=main()) {
    const panes = {}, seams = [];
    function measure(n) {
      if (n.tabs) return {n,w:host?.minWidth ?? 156,h:host?.minHeight(frame.h) ?? 165};
      const a = measure(n.a), b = measure(n.b);
      const x = n.axis === 'x' && a.w+b.w+gap <= frame.w;
      const m={n,a,b,x,w:x ? a.w+b.w+gap : Math.max(a.w,b.w),h:x ? Math.max(a.h,b.h) : a.h+b.h+gap};
      // Parallel cuts in adjacent banks share an origin and span. Suspend
      // the link if a responsive column has wrapped into a scrolling row.
      if (a.a && b.a && a.x===b.x && a.x!==x && x===(n.axis==='x') && a.x===(a.n.axis==='x') && a.n.axis===b.n.axis) {
        const axis=x?'h':'w';
        const lo=Math.max(a.a[axis],b.a[axis]), tail=Math.max(a.b[axis],b.b[axis]);
        if (x || lo+gap+tail<=frame.w) {
          a.pair=b.pair={parent:n,lo,tail};
          if (n.linked) m[axis]=lo+gap+tail;
        }
      }
      return m;
    }
    function assign(m, r, parent) {
      const {n,a,b,x} = m;
      if (n.tabs) { panes[n.id] = r; return; }
      const axis = x ? 'w':'h', span = r[axis]-gap;
      const pair=m.pair, linked=pair?.parent.linked;
      const lo=linked ? pair.lo : a[axis], hi=span-(linked ? pair.tail : b[axis]);
      // A newly exposed tab inherits its seat. Only a resize, a changed span
      // or an edited limit should move an existing cut to suit its contents.
      const held=drag?.mode==='seam' && (drag.seam.n===n || (linked && drag.seam.pair?.parent===pair.parent));
      const anchor=n.anchor;
      const fixed=anchor?.span===span && anchor.x===x && anchor.revision===plans.revision && anchor.f===n.f;
      const limits=held || fixed ? {low:lo,high:hi} : plans.bounds({n,x,span,lo,hi,pair});
      const size=clamp(fixed ? anchor.size : Math.round(n.f*span),limits.low,limits.high);
      const part = (offset, length) => x ? box(r.x+offset,r.y,length,r.h) : box(r.x,r.y+offset,r.w,length);
      const crossing=other=>other && other.x!==x && other.n.axis!==n.axis;
      const joint=crossing(parent) ? parent : null;
      const branches=[a,b].filter(side=>side.a && crossing(side)).map(side=>side.n);
      seams.push({n,x,span,size,r:part(size,gap),lo,hi,pair,joint,branches});
      assign(a,part(0,size),m); assign(b,part(size+gap,span-size),m);
    }
    const tree = measure(s);
    frame.h = Math.max(frame.h, Math.round(tree.h * (!host && innerWidth<730 ? 1.68 : 1))); assign(tree,frame);
    return {frame,panes,seams};
  }
  function geometry(s,frame) {
    const g = layout(s.root,frame);
    for (const n of s.floats) {
      const rect=fit(n.rect,g.frame);
      for (const axis of ['w','h']) rect[axis]=Math.min(rect[axis],plans.max(n.active,axis));
      g.panes[n.id]=rect;
    }
    return g;
  }
  function position(resizing=false) {
    // A live split changes neither topology nor viewport. Keep reads out of
    // the write loop, especially when the sizing blueprints are showing.
    const previous=resizing ? grid : null;
    grid=geometry(state,previous ? {...previous.frame} : undefined);
    if (!previous) bench.style.height=grid.frame.h+'px';
    for (const n of groups(state)) {
      const el=pane(n), r=grid.panes[n.id], old=previous?.panes[n.id];
      if (old && old.x===r.x && old.y===r.y && old.w===r.w && old.h===r.h) continue;
      place(el,r);physics.fitKeys(el,r.w);plans.refresh(el,r);
    }
    grid.seams.forEach(({n,r,x,span,size,lo,hi,pair,joint,branches},i) => {
      const el = $('seam'+i); place(el,r);
      for (const [key,v] of Object.entries({now:size,min:lo,max:hi})) {
        const name='aria-value'+key, value=String(Math.round(100*v/span));
        if (el.getAttribute(name)!==value) el.setAttribute(name,value);
      }
      if (previous) return;
      el.className = 'seam '+(x?'x':'y');
      const parent=pair?.parent;
      if (joint || branches.length) {
        el.dataset.end='both';
        el.title=parent?.linked?'Pull either end to separate · Enter':pair?'Pull either end to snap dividers together · Enter or Shift+Enter':joint?'Pull either end to extend · Enter or Shift+Enter':'Pull either end inward to shorten · Enter or Shift+Enter';
      } else {delete el.dataset.end;el.title='Drag to resize · Double-click to equalize';}
      el.setAttribute('aria-description',el.title);
      if (parent?.linked) el.dataset.linked=parent.a===n?'far':'near';
      else delete el.dataset.linked;
      el.setAttribute('aria-orientation',x?'vertical':'horizontal');
    });
    // Motion already runs inside RAF. Draw the finish against these boxes
    // now rather than showing the old rims for a frame on every move.
    if (resizing) window.dockFlush();
    else window.dockPaint?.();
  }
  function render(focus) {
    stacks.reset();physics.stop();
    // Park the instruments instead of reinitializing sound, scroll or controls.
    workspace.park(new Set([...groups(state),...state.folded].flatMap(n=>n.tabs)));
    bench.innerHTML = groups(state).map(n => {
      const tabs = n.tabs.map(k => `<button role="tab" id="tab-${k}" data-tab="${k}" aria-label="${names[k]}" aria-controls="${k}" aria-selected="${k===n.active}" tabindex="${k===n.active?0:-1}" aria-keyshortcuts="Control+Shift+ArrowLeft Control+Shift+ArrowRight" title="Drag ${names[k]} or reorder with Ctrl+Shift+←/→"><span class="voice">${workspace.glyph(k)}</span><span class="name">${names[k]}</span></button>`).join('');
      const multi=n.tabs.length>1, view=multi && n.view || 'tabs', reel=view==='fan' || view==='drum';
      return `<article id="p-${n.id}" data-group="${n.id}" data-count="${n.tabs.length}" data-voice="${n.active}" data-view="${view}" class="panel${n.rect?' floating':''}"><div class="bar">
        ${reel?tag('prev','Previous instrument','left'):''}<div role="tablist" aria-label="${names[n.active]} group">${tabs}</div>${reel?tag('next','Next instrument','left'):''}
        <span class="grip" title="${n.rect?'Move window':'Drag group'}" aria-hidden="true"></span>${multi?tag('views','Stack view: '+view):''}${tag('fold','Fold group')}${n.rect?tag('dock','Dock group'):tag('float','Float '+names[n.active])}${tag('arrange','Arrange '+names[n.active])}</div>
        ${n.rect?'<button class="sizer" aria-label="Resize window with arrow keys"></button>':''}</article>`;
    }).join('')+leaves(state.root).slice(1).map((n,i) => `
      <div role="separator" aria-label="Resize split ${i+1}" data-seam="${i}" id="seam${i}" tabindex="0"><i data-tip="near" aria-hidden="true"></i><i data-tip="far" aria-hidden="true"></i></div>`).join('');
    for (const n of groups(state)) {
      const content = $(n.active); content.setAttribute('role','tabpanel'); content.setAttribute('aria-labelledby','tab-'+n.active);
      dockMove(pane(n),content);workspace.attach(pane(n),n.active);
      plans.mount(pane(n),n);
    }
    position();
    bench.querySelectorAll('[role=tab][aria-selected=true]').forEach(tab => tab.parentElement.scrollLeft = tab.offsetLeft);
    $('shelf').innerHTML = state.folded.map(n=>`<button data-shelf="${n.id}" title="Restore ${n.tabs.map(k=>names[k]).join(' + ')} or drag to place">${workspace.glyph(n.active)}${names[n.active]}${n.tabs.length>1?' +'+(n.tabs.length-1):''}${icon('fold')}</button>`).join('');
    $('undo').disabled = !history.length;
    $('redo').disabled = !future.length;
    const count = leaves(state.root).length;
    if (count===1) {
      const last=pane(leaves(state.root)[0]);
      last.querySelector('[data-act=fold]').disabled=true;
      last.querySelector('[data-act=float]').disabled=leaves(state.root)[0].tabs.length===1;
    }
    $('counts').textContent = `${count} docked  /  ${state.floats.length} floating`;
    host?.change();
    if (focus && !plans.open) $('tab-'+focus)?.focus({preventScroll:true});
  }
  function save(previous) {
    future.length=0; $('redo').disabled=true;
    if (history.length>=40) history.shift();
    history.push(previous); $('undo').disabled=false;
  }
  function recall(redo) {
    const from=redo?future:history;
    if (drag || !from.length) return;
    const focus=document.activeElement.dataset.tab;
    (redo?history:future).push(state); state=from.pop(); render(focus);
    $('notice').textContent=redo?'Layout reapplied':'Layout restored';
  }
  // Project the new scroll origin too: removing a row can shorten the entire desk.
  function reveal(r,frame) {
    const end=r.y+r.h-viewport.clientHeight;
    return clamp(clamp(viewport.scrollTop,Math.min(r.y,end),Math.max(r.y,end)),0,frame.h-viewport.clientHeight);
  }
  function commit(next,active,message,animate=false) {
    const before=animate && !reduced.matches ? physics.snapshot(active) : null;
    save(state); state=next; render(active); $('notice').textContent = message;
    if (active) {
      const el=$('tab-'+active).closest('article');
      viewport.scrollTop=reveal(grid.panes[el.dataset.group],grid.frame);
    }
    if (before) physics.settle(before,grid);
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
    const {a,b}=n;
    n.a = replace(a,id,value); n.b = replace(b,id,value);
    if (n.a!==a || n.b!==b) delete n.linked;
    return n.a && n.b ? n : n.a || n.b;
  }
  function anchoredLayout() {
    const {s,cuts}=structuredClone({s:state,cuts:grid.seams.map(c=>c.n)});
    cuts.forEach((n,i)=>{
      const {span,size,x}=grid.seams[i];
      n.anchor={span,size,x,f:n.f,revision:plans.revision};
    });
    return s;
  }
  // Remove before inserting so vacating a split never leaves a dead tile.
  function propose(from,key,to,zone,slot,ratio=.5,guide=true) {
    const s=anchoredLayout();
    if (drag?.launcher && drag.n.id===from) {
      if (zone==='swap' || zone==='fold') return;
      s.folded.push(structuredClone(drag.n));s.next++;
    }
    const src=byId(s,from), moving=key?[key]:src.tabs;
    const active=key || src.active, whole=src.tabs.length===moving.length, folded=s.folded.includes(src);
    if (from===to && (whole || zone==='stack' || zone==='swap')) return;
    if (zone==='swap') {
      const dest=byId(s,to);
      if (folded || !dest) return;
      if (key) {
        src.tabs[src.tabs.indexOf(key)]=dest.active;
        dest.tabs[dest.tabs.indexOf(dest.active)]=key;
        if (src.active===key) src.active=dest.active;
        dest.active=key;
      } else {
        [src.tabs,dest.tabs]=[dest.tabs,src.tabs];
        [src.active,dest.active]=[dest.active,src.active];
        [src.view,dest.view]=[dest.view,src.view];
      }
      return {s,id:to,active,next:geometry(s),zone};
    }
    if (zone==='insert' && from===to) {
      const index=src.tabs.indexOf(key);
      if (slot>index) slot--; // The cursor denotes a gap in the original strip.
      if (slot===index) return;
    }
    if (whole) {
      if (!folded && !src.rect && !s.root.axis) return;
      s.root=replace(s.root,from,null);
      s.floats=s.floats.filter(n=>n!==src);
      s.folded=s.folded.filter(n=>n!==src);
    } else {
      src.tabs = src.tabs.filter(k=>k!==key);
      if (src.active===key) src.active=src.tabs[0];
    }
    const join=zone==='stack' || zone==='insert';
    const piece = {id:whole || join ? from : 'g'+(++s.next),tabs:moving,active};
    if (whole && src.view) piece.view=src.view;
    let id=piece.id;
    if (zone==='fold' || zone==='float') {
      piece.home=whole ? src.home || origin(state.root,from) : {group:from,slot:byId(state,from).tabs.indexOf(key)};
      if (zone==='fold') {
        if (folded) return;
        s.folded.push(piece);
      } else {
        if (src.rect && whole) return;
        const old=grid.panes[from] || box(0,viewport.scrollTop,grid.frame.w,300);
        const {w,h}=plans.floatSize(active,old);
        piece.rect=box(old.x+(old.w-w)/2+26,old.y+30,w,h);
        s.floats.push(piece);
      }
    } else if (zone==='rim') {
      // The outer edge wraps the surviving dock, not whichever leaf happens
      // to touch it. Never silently turn a column into a row on narrow desks.
      const axis=['west','east'].includes(slot)?'x':'y';
      const first=['west','top'].includes(slot);
      s.root=first ? split(axis,ratio,piece,s.root) : split(axis,1-ratio,s.root,piece);
      const next=geometry(s), cut=next.seams[0];
      if (cut.x!==(axis==='x')) return;
      return {s,id,active,next,zone:slot,share:next.panes[id][cut.x?'w':'h']/cut.span};
    } else if (zone==='splice') {
      // Remove the lifted leaf before looking up the two surviving banks.
      const seam=grid.seams[slot];
      const bank=n=>leaves(n).filter(t=>!whole || t.id!==from).map(t=>t.id).join('/');
      const a=bank(seam.n.a), b=bank(seam.n.b);
      if (!a || !b) return;
      const share=ratio, axis=seam.x?'x':'y';
      const first=seam.n.f*(1-share);
      s.root=replace(s.root,a+'/'+b,n=>split(axis,first,n.a,split(axis,share/(1-first),piece,n.b)));
      const next=geometry(s);
      const cuts=next.seams.filter(c=>c.n.a===piece || c.n.b.a===piece);
      if (cuts.length!==2 || cuts.some(c=>c.x!==seam.x)) return;
      return {s,id,active,next,zone,share:next.panes[id][seam.x?'w':'h']/(cuts[0].span-gap)};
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
        const axis=['west','east'].includes(zone)?'x':'y';
        if (guide && ratio===.5) {
          const dest=geometry(s).panes[to];
          ratio=plans.share(active,axis==='x'?'w':'h',dest,gap);
        }
        s.root = replace(s.root,to,split(axis,a===piece?ratio:1-ratio,a,b));
      }
    }
    const next = geometry(s);
    if (['west','east'].includes(zone) && next.panes[id].y!==next.panes[to].y) return;
    return {s,id,active,next,zone};
  }
  // A split remembers the neighboring subtree. A single tab remembers its gap.
  function restore(n) {
    const home=n.home;
    if (home?.sibling) {
      const p=propose(n.id,null,null,'restore');
      if (p) return p;
    }
    const dest=groups(state).find(g=>g.id===home?.group);
    if (dest) return propose(n.id,null,dest.id,'insert',home.slot);
    return propose(n.id,null,leaves(state.root).at(-1).id,'bottom');
  }
  function apply(p,animate=false) {
    if (!p) { $('notice').textContent='Keep at least one panel docked.'; return; }
    if (p.zone==='fold') {
      commit(p.s,null,names[p.active]+': folded');
      const tab=$('shelf').querySelector('[data-shelf="'+p.id+'"]');
      tab.focus({preventScroll:true}); tab.scrollIntoView({block:'nearest',inline:'nearest'});
      if (!reduced.matches) tab.animate([{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:140});
      return;
    }
    const result=p.zone==='insert'?'Tab '+(byId(p.s,p.id).tabs.indexOf(p.active)+1):zones[p.zone] || ({restore:'Docked',swap:'Swapped',float:'Floating',splice:'Spliced'})[p.zone];
    commit(p.s,p.active,names[p.active]+': '+result,animate && p.zone!=='insert');
  }
  function activate(n,k,turn=0) {
    if (n.active===k) return;
    // Change one bay only. Other tabs, scroll positions and form controls
    // stay mounted, including a sequencer playing in another group.
    physics.stop();
    const el=pane(n), prior=$('tab-'+n.active), next=$('tab-'+k);
    stacks.stop(el);
    const outgoing=$(n.active);
    dockMove($('rack'),outgoing);
    n.active=el.dataset.voice=k;
    prior.tabIndex=-1;prior.ariaSelected='false';
    next.tabIndex=0;next.ariaSelected='true';
    const active=$(k);active.inert=false;
    active.setAttribute('role','tabpanel');active.setAttribute('aria-labelledby',next.id);
    dockMove(el,active);workspace.attach(el,k);
    el.querySelector('[role=tablist]').ariaLabel=names[k]+' group';
    for (const b of el.querySelectorAll('[data-act=arrange],[data-act=float]')) {
      b.title=b.ariaLabel=(b.dataset.act==='float'?'Float ':'Arrange ')+names[k];
    }
    position();
    const strip=next.parentElement;
    if (next.offsetLeft<strip.scrollLeft || next.offsetLeft+next.offsetWidth>strip.scrollLeft+strip.clientWidth) strip.scrollLeft=next.offsetLeft;
    next.focus({preventScroll:true});
    host?.change();
    if (turn && !reduced.matches) stacks.turn(el,outgoing,active,turn);
    window.dockPaint();
  }
  function cycle(n,step,animate) {
    activate(n,n.tabs[(n.tabs.indexOf(n.active)+n.tabs.length+step)%n.tabs.length],animate?step:0);
  }
  function openInstrument(key) {
    if (drag || plans.open) return;
    const group=groups(state).find(n=>n.tabs.includes(key));
    if (group) {
      activate(group,key);$('tab-'+key).focus();
      viewport.scrollTop=reveal(grid.panes[group.id],grid.frame);return;
    }
    const folded=state.folded.find(n=>n.tabs.includes(key));
    if (folded) {const p=restore(folded);apply(p);activate(byId(state,p.id),key);return;}
    const next=structuredClone(state);
    const area=n=>grid.panes[n.id].w*grid.panes[n.id].h;
    const target=leaves(next.root).sort((a,b)=>area(b)-area(a))[0];
    target.tabs.push(key);target.active=key;
    commit(next,key,names[key]+': opened');
  }
  function closeTab(n,key) {
    if (!key || !plans.closable(key) || drag || plans.open) return;
    const next=structuredClone(state), src=byId(next,n.id);
    const index=src.tabs.indexOf(key);
    src.tabs.splice(index,1);
    if (!src.tabs.length) {
      if (src===next.root) { $('notice').textContent='Keep at least one instrument docked.';return; }
      next.root=replace(next.root,src.id,null);next.floats=next.floats.filter(g=>g!==src);
    } else if (src.active===key) src.active=src.tabs[Math.min(index,src.tabs.length-1)];
    commit(next,src.tabs.length?src.active:leaves(next.root)[0].active,names[key]+': closed');
  }
  bench.addEventListener('auxclick',e=>{
    const tab=e.target.closest('[data-tab]');
    if (tab && e.button===1) {e.preventDefault();closeTab(byId(state,tab.closest('article').dataset.group),tab.dataset.tab);}
  });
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
    const list=$('splices').querySelector('div');
    list.innerHTML=grid.seams.map(({n,x},i)=>{
      if (!propose(menu.id,key,null,'splice',i)) return '';
      const label=node=>leaves(node).filter(g=>g!==menu || (key && menu.tabs.length>1)).map(g=>names[g.active]).join(' + ');
      return `<button data-splice="${i}">${icon(x?'east':'bottom')}${label(n.a)} / ${label(n.b)}</button>`;
    }).join('');
    $('splices').hidden=!list.childElementCount;
    $('close-tab').disabled=!key || !plans.closable(key) || (menu===state.root && menu.tabs.length===1);
    $('exchange').disabled=!propose(menu.id,key,dest.value,'swap');
    $('compact').disabled=!propose(menu.id,key,null,'fold');
    $('detach').disabled=!propose(menu.id,key,null,'float') || (menu.rect && (!key || menu.tabs.length===1));
  }
  $('moving').onchange=$('destination').onchange=options;
  $('arranger').onclick = e => {
    const button=e.target.closest('button'); if (!button) return;
    $('arranger').close();
    if (button.id==='close-tab') closeTab(menu,$('moving').value);
    else if (button.hasAttribute('data-splice')) apply(propose(menu.id,$('moving').value,null,'splice',Number(button.dataset.splice),dragControls.ratio()),!!e.detail);
    else if (button.id!=='cancel') apply(propose(menu.id,$('moving').value,$('destination').value,button.dataset.zone || 'float'),!!e.detail);
  };
  $('help').onclick = ()=>$('guide').showModal();
  $('reset').onclick = ()=>{ if (!drag) {commit(initial(),null,'Layout reset'); viewport.scrollTop=0;} };
  $('undo').onclick=()=>recall(false);
  $('redo').onclick=()=>recall(true);
  $('shelf').addEventListener('click',e=>{
    const item=e.target.closest('[data-shelf]');
    if (item && !suppress) apply(restore(byId(state,item.dataset.shelf)),true);
  });
  bench.addEventListener('click',e=>{
    const btn=e.target.closest('button'), article=btn?.closest('article');
    if (suppress || drag || !article || !btn.closest('.bar')) return;
    const n=byId(state,article.dataset.group);
    const {act,tab}=btn.dataset;
    if (tab) activate(n,tab,e.detail?Math.sign(n.tabs.indexOf(tab)-n.tabs.indexOf(n.active)):0);
    if (act==='views') stacks.choose(article,btn);
    if (act==='prev' || act==='next') {
      cycle(n,act==='next'?1:-1,e.detail);
      btn.focus({preventScroll:true});
    }
    if (act==='arrange') arrange(n);
    if (btn.dataset.act==='float') apply(propose(n.id,n.active,null,'float'),!!e.detail);
    if (btn.dataset.act==='dock') apply(restore(n),true);
    if (btn.dataset.act==='fold') apply(propose(n.id,null,null,'fold'));
  });
  bench.addEventListener('dblclick',e=>{
    if (suppress || drag || e.target.closest('[data-act]')) return;
    const seam=grid.seams[e.target.closest('.seam')?.dataset.seam];
    if (seam) {
      if (seam.n.f!==.5) {save(structuredClone(state));resize(seam,seam.span/2-seam.size);}
      return;
    }
    const bar=e.target.closest('.bar'); if (!bar) return;
    const n=byId(state,bar.closest('article').dataset.group);
    if (n.rect && e.target.closest('.grip')) apply(restore(n),true);
    else apply(propose(n.id,null,null,'fold'));
  });
  function elevate(n) {
    if (!n?.rect || state.floats.at(-1)===n) return;
    state.floats=state.floats.filter(f=>f!==n).concat(n);
    state.floats.forEach((f,i)=>pane(f).style.zIndex=5+i);
  }
  bench.addEventListener('focusin',e=>e.target.closest('article') && elevate(byId(state,e.target.closest('article').dataset.group)));
  // The two cuts can meet at either existing position. Project both on
  // copies, including shared minimums, before offering either to the hand.
  function link(seam,other=false) {
    const anchor=other ? grid.seams.find(v=>v.pair===seam.pair && v!==seam) : seam;
    const {parent,lo,tail}=seam.pair, index=grid.seams.indexOf(seam);
    const {s,bank}=structuredClone({s:state,bank:parent});
    bank.linked=!parent.linked;
    if (bank.linked) {
      delete bank.a.anchor;delete bank.b.anchor;
      bank.a.f=bank.b.f=clamp(anchor.size,lo,seam.span-tail)/seam.span;
    }
    const next=geometry(s), cut=next.seams[index];
    if (cut.pair?.parent!==bank || cut.x!==seam.x) return;
    const peer=next.seams.find(v=>v.pair===cut.pair && v!==cut);
    // A clamped third position is not either of the two existing endpoints.
    if (bank.linked && (cut.size!==anchor.size || peer.size!==anchor.size)) return;
    const [a,b]=bank.a===cut.n ? [cut.r,peer.r] : [peer.r,cut.r];
    const r=!bank.linked ? cut.r : cut.x ? box(a.x,a.y,gap,b.y+b.h-a.y) : box(a.x,a.y,b.x+b.w-a.x,gap);
    return {s,index,r,tiles:[],label:bank.linked?'Link dividers':'Separate dividers'};
  }
  // Rotate a T without inventing a new panel. For example Y(X(P,W),S)
  // becomes X(P,Y(W,S)); pulling the long cut back reverses the rotation.
  // Work on a copy so the projected and committed minimum sizes agree.
  function turn(seam,travel,alternate) {
    const {n,joint,branches,x}=seam;
    const extend=joint && (joint.n.a===n ? travel>0 : travel<0);
    const outer=extend ? joint.n : n;
    const inner=extend ? n : branches[alternate ? branches.length-1 : 0];
    if (!inner) return;
    const slot=outer.a===inner?'a':'b', grow=(extend ? !alternate : travel>0)?'a':'b';
    const rest=grow==='a'?'b':'a';
    const s=structuredClone(state);
    let rotated,cut;
    s.root=replace(s.root,signature(outer),bank=>{
      const branch=bank[slot];
      delete bank.linked;delete branch.linked;
      bank[slot]=branch[rest];branch[rest]=bank;
      rotated=branch;cut=extend ? branch : bank;
      return branch;
    });
    const next=geometry(s), index=next.seams.findIndex(v=>v.n===cut);
    if (index<0 || next.seams[index].x!==x || next.seams.some(v=>v.x!==(v.n.axis==='x'))) return;
    const tiles=leaves(rotated[grow]);
    const label=tiles.map(g=>names[g.active]).join(' + ');
    return {s,index,r:next.seams[index].r,tiles:tiles.map(g=>next.panes[g.id]),name:label,label:`${extend?'Extend':'Shorten'} · ${label}`};
  }
  function applyTurn(change) {
    if (!change) return;
    save(state);state=change.s;position();
    $('seam'+change.index).focus({preventScroll:true});
    $('notice').textContent=change.label;
  }
  // Anchor choices to the resting cuts, not the first few pixels of travel.
  // Read each physical handle once; pointer moves only compare cached points.
  function connections(d,travel) {
    const {seam}=d, {x,n,r,joint,pair,branches}=seam;
    const toward=joint?.n.a===n ? 1 : -1;
    const endpoint=(cut,dir)=>{
      const el=$('seam'+grid.seams.indexOf(cut));
      const tip=el.querySelector(`[data-tip=${dir>0?'far':'near'}]`).getBoundingClientRect();
      return {x:tip.left+tip.width/2-d.bounds.left,y:tip.top+tip.height/2-d.bounds.top};
    };
    const targets=[];
    if (pair) {
      const peer=grid.seams.find(v=>v.pair===pair && v!==seam);
      if (pair.parent.linked) d.bridge=$('seam'+grid.seams.indexOf(toward>0?seam:peer));
      // Equal cuts have one destination: the facing tip on the other bank.
      // Offset cuts can each be the stationary end of a valid join.
      for (const anchor of [peer,seam]) {
        if (anchor===seam && (pair.parent.linked || peer.size===seam.size)) break;
        const change=link(seam,anchor===peer);
        if (!change) continue;
        const dir=anchor===seam?toward:-toward;
        const bank=dir>0 ? (x?'top':'left') : (x?'bottom':'right');
        targets.push({...endpoint(anchor,dir),change,action:'keep '+bank});
      }
      if (targets.length===1) targets[0].action=pair.parent.linked?'separate dividers':x?'link columns':'link rows';
      targets.sort((a,b)=>x?a.x-b.x:a.y-b.y);
    } else {
      const inward=d.tip==='near'?1:-1;
      const dir=!joint ? (d.tip?inward:Math.sign(travel)) : branches.length && travel*toward<0 ? -toward : toward;
      const extend=joint && dir===toward;
      for (const other of [false,true]) {
        if (other && !extend && branches.length<2) break;
        const change=turn(seam,dir,other);
        if (!change) continue;
        let point;
        if (extend) {
          // Either shoulder of the actual T grows its adjoining panel.
          const along=(x?r.y:r.x)+(toward>0?(x?r.h:r.w)+gap/2:-gap/2);
          const across=(x?r.x:r.y)+gap/2+(other?1:-1)*gap*1.5;
          point=x?{x:across,y:along}:{x:along,y:across};
        } else {
          const branch=branches[other?1:0];
          point=endpoint(grid.seams.find(v=>v.n===branch),branch===n.a?1:-1);
        }
        targets.push({...point,change,action:'grow '+change.name});
      }
    }
    for (const t of targets) {
      const port=document.createElement('div'), label=document.createElement('span');
      port.className='cut-target';label.className='sr';
      label.textContent=t.action[0].toUpperCase()+t.action.slice(1);
      place(port,box(t.x-24,t.y-24,48,48));port.append(label);
      d.layer.append(port);t.port=port;
    }
    d.prompt=targets.length?'Release to cancel':'No connection fits here';
    return targets;
  }
  function aim(d,e) {
    const x=e.clientX-d.bounds.left, y=e.clientY-d.bounds.top;
    // Retain the current endpoint on an exact tie.
    const travel=Math.hypot(e.clientX-d.x,e.clientY-d.y);
    if (travel>24) d.departed=true;
    let best;
    if (travel>=(d.departed?11:5)) {
      const distance=t=>(x-t.x)**2+(y-t.y)**2;
      best=d.selected || d.targets[0];
      for (const t of d.targets) {
        if (distance(t)<distance(best)) best=t;
      }
    }
    if (best!==d.selected) {
      d.selected=best;
      for (const t of d.targets) {
        t.port.toggleAttribute('data-selected',t===best);
      }
    }
    return best?.change;
  }
  function previewSpan(d,e,travel) {
    const {x,r}=d.seam;
    if (!d.layer) {
      d.layer=document.createElement('div');d.layer.className='cut-layer';
      d.layer.setAttribute('aria-hidden','true');
      d.line=document.createElement('div');d.line.id='cut-guide';
      d.hint=document.createElement('div');d.hint.id='cut-hint';
      d.tiles=document.createElement('div');d.tiles.className='cut-tiles';
      document.querySelector('footer').append(d.hint);
      d.layer.append(d.tiles,d.line);
      d.targets=connections(d,travel);
      bench.append(d.layer);
    }
    const change=aim(d,e);
    if (change!==d.turn) {
      d.turn=change;
      d.bridge?.toggleAttribute('data-separating',!!change);
      const rects=change ? change.tiles : [];
      while (d.tiles.children.length<rects.length) d.tiles.append(document.createElement('i'));
      Array.from(d.tiles.children).forEach((tile,i)=>{
        tile.hidden=!rects[i];
        if (rects[i]) place(tile,rects[i]);
      });
    }
    const guide=change ? change.r : r, offset=gap/2-1;
    place(d.line,x ? box(guide.x+offset,guide.y,2,guide.h) : box(guide.x,guide.y+offset,guide.w,2));
    d.line.toggleAttribute('data-ready',!!change);
    const prompt=change ? 'Release to '+d.selected.action : d.prompt;
    if (d.hint.textContent!==prompt) d.hint.textContent=prompt;
  }
  function resize(seam,delta,marks) {
    let length=seam.size+delta;
    if (marks) length=plans.catchSize(length,seam.size,marks);
    length=clamp(length,seam.lo,seam.hi);
    // Returning to the pickup pixel restores the original ratio exactly.
    const live=drag?.seam===seam;
    const limits=live ? drag.limits : plans.bounds(seam);
    const {low,high}=limits;
    const target=clamp(length,low,high);
    if (live) drag.limit=target/seam.span;
    length=plans.resist(length,low,high,live,length<low?limits.lowerKey:limits.upperKey);
    const f=live && Math.round(length)===seam.size ? drag.startRatio : length/seam.span;
    if (!live || f!==seam.n.f) setSplit(seam,f);
  }
  function setSplit(seam,f) {
    const parent=seam.pair?.parent;
    for (const n of parent?.linked ? [parent.a,parent.b] : [seam.n]) {
      delete n.anchor;n.f=f;
    }
    position(drag?.seam===seam);
  }
  // A small capture band and a wider release band keep adjacent seam guides
  // from flickering. Always measure from the pickup, not the snapped window.
  function magnet(d,axis,span,rect,resize,skip) {
    const old=d[axis+'Guide'];
    const offsets=resize?[rect[span]]:[0,rect[span]];
    let pick;
    if (!skip) for (const [id,r] of Object.entries(grid.panes)) {
      if (id===d.n.id) continue;
      for (const line of [r[axis],r[axis]+r[span]]) for (const shift of offsets) {
        const delta=line-rect[axis]-shift;
        const held=old?.line===line;
        if (Math.abs(delta)>(held?11:6)) continue;
        if (resize && rect[span]+delta<(span==='w'?160:165)) continue;
        if (!resize && (rect[axis]+delta<0 || rect[axis]+delta+rect[span]>grid.frame[span])) continue;
        const cost=Math.abs(delta)-(held?8:0);
        if (!pick || cost<pick.cost) pick={cost,delta,line};
      }
    }
    if (pick) {
      rect[resize?span:axis]+=pick.delta;
      pick.el=old?.el || document.createElement('i');
      pick.el.className='snap '+axis;
      pick.el.style[axis==='x'?'left':'top']=Math.min(grid.frame[span]-1,pick.line)+'px';
      if (!old) bench.append(pick.el);
    } else old?.el.remove();
    d[axis+'Guide']=pick;
  }
  function windowRect(n,r,dx,dy,size,d,skip) {
    const span=(axis,v)=>d && !skip ? plans.catchFloat(n.active,r,axis,v) : v;
    n.rect=fit(size ? box(r.x,r.y,Math.min(span('w',r.w+dx),grid.frame.w-r.x),Math.min(span('h',r.h+dy),grid.frame.h-r.y)) : box(r.x+dx,r.y+dy,r.w,r.h),grid.frame);
    if (d) { magnet(d,'x','w',n.rect,size,skip);magnet(d,'y','h',n.rect,size,skip); }
    if (size) for (const axis of ['w','h']) {
      n.rect[axis]=plans.resist(n.rect[axis],0,plans.max(n.active,axis),!!d,n.active);
    }
    grid.panes[n.id]=n.rect; place(pane(n),n.rect); physics.fitKeys(pane(n),n.rect.w); plans.refresh(pane(n),n.rect);window.dockPaint?.();
  }
  document.addEventListener('keydown',e=>{
    if (document.querySelector('dialog[open]')) return;
    if (drag) {
      if (!drag.started && drag.event) {cancelAnimationFrame(drag.frame);drag.frame=0;motion(drag,drag.event);}
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key==='Escape') {finish(false);return;}
      if (!drag.started) return;
      if (e.key==='Enter') {if (drag.drop || drag.mode!=='dock') finish(true);return;}
      if (e.code==='Space' && drag.mode==='move') steerWindow(drag);
      if (drag.navigation) {drag.navigation.key(e);schedule(drag);}
      if (e.key==='Shift' && ['move','size','seam'].includes(drag.mode)) {drag.keys=e;schedule(drag);}
      return;
    }
    if (e.target.matches('input,select,textarea,[contenteditable]') || (host && (!bench.childElementCount || e.target.closest('section')))) return;
    if (e.key==='Delete' && e.target.dataset.tab) {
      e.preventDefault();closeTab(byId(state,e.target.closest('article').dataset.group),e.target.dataset.tab);return;
    }
    if (e.target.dataset.tab && (e.key==='ContextMenu' || (e.shiftKey && e.key==='F10'))) {
      e.preventDefault(); arrange(byId(state,e.target.closest('article').dataset.group));return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='z') {e.preventDefault();recall(e.shiftKey);return;}
    if (e.key==='Enter' && e.target.matches('.seam[data-end]')) {
      e.preventDefault();
      const seam=grid.seams[e.target.dataset.seam];
      if (seam.pair) applyTurn(link(seam,e.shiftKey) || link(seam,!e.shiftKey));
      else applyTurn(turn(seam,seam.joint ? (seam.joint.n.a===seam.n?1:-1) : (e.shiftKey?1:-1),e.shiftKey));
      return;
    }
    if (!e.key.startsWith('Arrow')) return;
    const el=e.target, n=byId(state,el.closest('article')?.dataset.group);
    const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
    if (el.dataset.tab && dx && e.ctrlKey && e.shiftKey) {
      const index=n.tabs.indexOf(el.dataset.tab)+dx;
      if (index>=0 && index<n.tabs.length) apply(propose(n.id,el.dataset.tab,n.id,'insert',index+(dx>0)));
    } else if (el.dataset.tab && (dx || n.view==='drum' && dy)) cycle(n,dx || dy,false);
    else if (el.matches('.seam')) {
      const seam=grid.seams[el.dataset.seam], delta=(seam.x?dx:dy)*14;
      if (!delta) return;
      const prior=structuredClone(state);
      resize(seam,delta);
      if (grid.seams[el.dataset.seam].size!==seam.size) save(prior);
    } else if (el.matches('.sizer')) {save(structuredClone(state));windowRect(n,grid.panes[n.id],dx*16,dy*16,true);}
    else return;
    e.preventDefault();
  });

  // Pickup always happens after capture, before any tab is reparented.
  function pickup(d) {
    d.overlay=document.createElement('div');d.overlay.id='overlay';d.overlay.setAttribute('aria-hidden','true');
    const finish=workspace.local.get(d.key || d.n.active);
    if (finish) d.overlay.dataset.dockFinish=finish;
    if (d.r && !d.n.rect) {
      const seat=document.createElement('div');seat.id='lift-seat';
      place(seat,d.r);d.overlay.append(seat);
    }
    d.attach=workspace.attach;
    d.glyph=workspace.glyph;
    d.preview=document.createElement('div');d.preview.id='preview';d.preview.innerHTML='<b class="sr"></b>';
    bench.append(d.overlay);
    d.bounds=viewport.getBoundingClientRect();
    physics.begin(d,grid);
    d.navigation=window.dockNavigation(d,{state,groups,grid,propose,restore,viewport,place,box,fit,reveal,names,gap});
  }
  function steerWindow(d) {
    d.ribbon?.remove();d.returning=null;d.xGuide?.el.remove();d.yGuide?.el.remove();
    pane(d.n).classList.remove('drifting');
    if (d.prior) d.n.rect=byId(d.prior,d.n.id).rect;
    position(); d.mode='dock'; document.body.dataset.drag='dock';
    pickup(d); d.navigation.update(d.event); physics.move(d);
  }
  function begin(e) {
    if (e.button===1 && e.target.closest('[data-tab]')) e.preventDefault();
    if (drag || e.button!==0 || !e.isPrimary || (plans.open && !e.target.closest('.seam,.sizer'))) return;
    if (e.target.closest('.bar,.seam,.sizer,[data-shelf]') && !e.target.closest('[data-act]')) stacks.stop();
    const shelf=e.target.closest('[data-shelf]');
    const n=byId(state,shelf?.dataset.shelf || e.target.closest('article')?.dataset.group);elevate(n);
    const el=shelf || e.target.closest('.bar,.sizer,.seam'); if (!el || e.target.closest('[data-act]')) return;
    // Do not let a pending drag start a native range or drag image. Keep
    // keyboard focus explicit since the default mouse-down is suppressed.
    e.preventDefault();
    getSelection()?.removeAllRanges();
    const tab=e.target.closest('[data-tab]');
    (tab || el).focus({preventScroll:true});
    const key=tab?.dataset.tab, seam=grid.seams[el.dataset.seam];
    const mode=seam?'seam':el.matches('.sizer')?'size':n.rect&&!key?'move':'dock';
    const interrupted=bench.hasAttribute('data-settling');
    physics.stop(mode!=='dock');
    drag={n,mode,key,seam,marks:seam && plans.guide(seam),interrupted,r:n && grid.panes[n.id],x:e.clientX,y:e.clientY,pointer:e.pointerId,prior:structuredClone(state),startScroll:viewport.scrollTop};
    if (mode==='dock' && !shelf) {
      const held=drag;
      drag.press=setTimeout(()=>{
        if (drag!==held || held.started || !held.n) return;
        held.swap=true;held.badge=document.createElement('div');
        held.badge.id='swap-ready';held.badge.textContent='Drag to swap';
        held.badge.style.left=clamp(held.x-55,6,innerWidth-122)+'px';
        held.badge.style.top=clamp(held.y+20,6,innerHeight-36)+'px';
        document.body.append(held.badge);$('notice').textContent='Swap ready. Drag onto another panel.';
      },420);
    }
    if (seam) {
      // Hold even before the first RAF without retargeting a double-click
      // to the bench. The bench takes capture once this becomes a drag.
      el.setPointerCapture(e.pointerId);
      drag.tip=e.target.closest('[data-tip]')?.dataset.tip;
      drag.grip=el;drag.startRatio=seam.n.f;drag.limits=plans.bounds(seam);
      drag.bounds=bench.getBoundingClientRect();
    }
    suppress=false;
  }
  document.addEventListener('selectstart',e=>{ if (drag) e.preventDefault(); });
  document.addEventListener('dragstart',e=>{ if (drag || bench.contains(e.target)) e.preventDefault(); });
  bench.addEventListener('pointerdown',begin);
  $('shelf').addEventListener('pointerdown',begin);
  $('catalog').addEventListener('pointerdown',e=>{
    const launcher=e.target.closest('[data-instrument]:not([data-present])');
    if (!launcher || e.button!==0 || !e.isPrimary || drag || plans.open) return;
    const n={...group(launcher.dataset.instrument),id:'g'+(state.next+1)};
    suppress=false;
    physics.stop();
    drag={n,launcher,mode:'dock',x:e.clientX,y:e.clientY,pointer:e.pointerId,startScroll:viewport.scrollTop};
  });
  window.addEventListener('keyup',e=>{
    if (!drag?.started) return;
    if (e.key==='Shift' && ['move','size','seam'].includes(drag.mode)) {drag.keys=e;schedule(drag);}
    if (drag.navigation) {e.preventDefault();drag.navigation.key(e);schedule(drag);}
  });
  function toggleSteering() {
    if (drag.mode==='move') steerWindow(drag);
    if (drag.navigation) {drag.navigation.lock();drag.navigation.update(drag.event);schedule(drag);}
  }
  document.addEventListener('contextmenu',e=>{
    if (!drag?.started) return;
    e.preventDefault();
    if (e.pointerType!=='touch') toggleSteering();
  });
  // A second finger is the touch equivalent of tapping Space while holding a panel.
  document.addEventListener('pointerdown',e=>{
    if (drag?.started && !e.isPrimary && e.pointerType==='touch') {
      e.preventDefault();e.stopPropagation();toggleSteering();
    }
  },true);
  document.addEventListener('wheel',e=>{
    if (!drag && !plans.open && !e.ctrlKey && e.target.closest('.bar')) {
      const panel=e.target.closest('.panel');
      if (panel && stacks.scroll(panel,e,step=>cycle(byId(state,panel.dataset.group),step,true))) return;
    }
    if (!drag?.navigation) return;
    e.preventDefault(); drag.navigation.spin(e.deltaY);schedule(drag);
  },{passive:false});
  function schedule(d) {
    if (!d.frame) d.frame=requestAnimationFrame(()=>{d.frame=0;if (drag===d) motion(d,d.event);});
  }
  function motion(d,e,release=false) {
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if (!d.started) {
      if (Math.hypot(dx,dy)<5) return;
      if ((d.seam?.joint || d.seam?.branches.length) && (d.tip || Math.abs(d.seam.x?dy:dx)>1.5*Math.abs(d.seam.x?dx:dy))) d.mode='extend';
      d.badge?.remove();clearTimeout(d.press);
      d.started=true;suppress=true;document.body.dataset.drag=d.mode;
      if (!release) bench.setPointerCapture(e.pointerId);
      if (d.launcher) $('catalog').hidePopover();
      if (d.seam) {
        d.grip.toggleAttribute('data-resizing',true);
        if (d.mode==='seam' && d.seam.pair?.parent.linked) {
          const peer=grid.seams.findIndex(s=>s.pair===d.seam.pair && s!==d.seam);
          $('seam'+peer).toggleAttribute('data-resizing',true);
        }
      }
      if (d.mode==='dock') pickup(d);
      if (d.mode==='move') {
        $('return-strip').innerHTML=icon('dock')+'Return to dock';
        $('return-strip').hidden=false;d.bounds=viewport.getBoundingClientRect();
      }
    }
    if (d.mode==='move' && !(d.keys || e).shiftKey && steer.windowEdge(e,d.bounds)) {
      steerWindow(d);
      return;
    }
    if (d.mode==='dock') {
      const {left,right,top,bottom}=d.bounds, {clientX:x,clientY:y}=e;
      const before=viewport.scrollTop;
      if (!release && x>left && x<right && y>=top && y<bottom && !d.locked && d.modeKey!=='float') {
        const speed=Math.max(0,36-Math.min(y-top,bottom-y));
        if (speed) viewport.scrollTop+=Math.ceil(speed*.45)*(y-top<36?-1:1);
      }
      d.navigation.update(e);
      const moving=physics.move(d);
      if (!release && (moving || viewport.scrollTop!==before)) schedule(d);
    } else if (d.mode==='extend') previewSpan(d,e,d.seam.x?dy:dx);
    else if (d.seam) resize(d.seam,d.seam.x?dx:dy,(d.keys || e).shiftKey ? null : d.marks);
    else {
      windowRect(d.n,d.r,dx,dy,d.mode==='size',d,(d.keys || e).shiftKey || (d.mode==='move' && e.clientY<d.bounds.top));
      pane(d.n).classList.add('drifting');
      const ms=Math.max(4,e.timeStamp-(d.sampleTime ?? e.timeStamp-16));
      const vx=clamp((e.clientX-(d.lastX??d.x))/ms,-2,2),vy=clamp((e.clientY-(d.lastY??d.y))/ms,-2,2);
      d.sampleTime=e.timeStamp;d.lastX=e.clientX;d.lastY=e.clientY;
      window.dockFlow={x:e.clientX,y:e.clientY,vx,vy,pressure:d.xGuide || d.yGuide ? 1 : .6};
      window.dockFlush();
      if (!release && (vx || vy)) schedule(d);
      if (d.mode==='move') {
        const home=e.clientY>=0 && e.clientY<d.bounds.top && e.clientX>=0 && e.clientX<innerWidth;
        $('return-strip').classList.toggle('armed',home);
        if (home && !d.returning) {
          d.returning=restore(d.n);
          const r=d.returning.next.panes[d.returning.id];
          d.ribbon=document.createElement('div');d.ribbon.id='preview';d.ribbon.dataset.zone='restore';
          d.ribbon.innerHTML='<b>Return to dock</b>';
          place(d.ribbon,{...r,y:r.y+viewport.scrollTop-reveal(r,d.returning.next.frame)});
          d.ribbon.style.zIndex=19;bench.append(d.ribbon);window.dockPaint?.();
        } else if (!home && d.returning) {d.ribbon.remove();d.returning=null;window.dockPaint?.();}
      }
    }
  }
  function finish(ok) {
    const d=drag;drag=null;
    if (!d) return;
    cancelAnimationFrame(d.frame);clearTimeout(d.press);d.badge?.remove();
    if (d.seam) bench.querySelectorAll('[data-resizing]').forEach(el=>el.removeAttribute('data-resizing'));
    if (!d.started) {
      if (d.grip?.hasPointerCapture(d.pointer)) d.grip.releasePointerCapture(d.pointer);
      if (d.interrupted) {
        // Keep the pressed node alive through click. Rebuilding would swallow it.
        bench.querySelectorAll('.panel').forEach(el=>el.style.transform='');
        position();
      }
      return;
    }
    if (bench.hasPointerCapture(d.pointer)) bench.releasePointerCapture(d.pointer);
    delete document.body.dataset.drag;
    d.xGuide?.el.remove();d.yGuide?.el.remove();
    $('return-strip').hidden=true; $('return-strip').classList.remove('armed'); d.ribbon?.remove();
    if (d.mode==='extend') {
      d.layer.remove();d.hint.remove();d.bridge?.removeAttribute('data-separating');
      if (ok && d.turn) applyTurn(d.turn);
    } else if (d.seam) {
      // A canceled resize only restores ratios, never the panel tree.
      if (!ok) {state=d.prior;position(true);}
      else {
        if (Math.round(d.seam.n.f*d.seam.span)!==Math.round(d.limit*d.seam.span)) {
          const before=physics.snapshot();
          setSplit(d.seam,d.limit);physics.settle(before,grid);
        }
        if (d.seam.n.f!==d.startRatio) save(d.prior);
      }
    } else if (d.mode==='dock') {
      const before=physics.capture(d);
      d.navigation.close(); d.overlay.remove();
      $('rail').classList.remove('armed');
      if (ok && d.drop) {
        apply(d.drop);
        physics.settle(before,grid);
      } else {
        render(d.key || d.n.active);
        viewport.scrollTop=d.startScroll;
        $('notice').textContent='Move canceled';
        window.dockPaint?.();
      }
    } else {
      if (d.n) pane(d.n).classList.remove('drifting');
      window.dockFlow=null;
      if (ok && d.returning) {state=d.prior;apply(d.returning,true);}
      else if (!ok) {state=d.prior; render();}
      else {
        if (d.mode==='size' && ['w','h'].some(axis=>d.n.rect[axis]>plans.max(d.n.active,axis))) {
          const before=physics.snapshot();windowRect(d.n,d.n.rect,0,0,true);physics.settle(before,grid);
        }
        if (JSON.stringify(d.prior)!==JSON.stringify(state)) save(d.prior);
      }
      window.dockPaint();
    }
    setTimeout(()=>suppress=false,0);
  }
  document.addEventListener('pointermove',e=>{
    if (drag?.pointer!==e.pointerId) return;
    // Pointer intent precedes paint: a busy GPU must not turn a drag into a hold.
    if (!drag.started && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=5) clearTimeout(drag.press);
    if (drag.side && Math.hypot(e.clientX-drag.pinX,e.clientY-drag.pinY)>7) drag.side=null;
    drag.keys=null;drag.event=e; schedule(drag);
  });
  document.addEventListener('pointerup',e=>{
    if (drag?.pointer!==e.pointerId) return;
    drag.keys=null;drag.event=e;motion(drag,e,true);finish(true);
  });
  viewport.addEventListener('scroll',()=>{
    if (drag?.mode==='extend' && drag.startScroll!==viewport.scrollTop) finish(false);
    if (drag?.overlay && drag.scroll!==viewport.scrollTop) schedule(drag);
    window.dockPaint?.();
  });
  document.addEventListener('pointercancel',e=>{if (drag?.pointer===e.pointerId) finish(false);});
  bench.addEventListener('lostpointercapture',e=>{
    if (drag?.pointer===e.pointerId && (e.target===bench || (!drag.started && e.target===drag.grip))) finish(false);
  });
  window.addEventListener('blur',()=>finish(false));
  let narrow=innerWidth<730;
  window.addEventListener('resize',()=>{
    finish(false);
    stacks.reset();physics.stop();
    if (host && !bench.childElementCount) return;
    if (!host && !workspace.nested && narrow!==(innerWidth<730) && !history.length && !future.length) {
      const active=byId(state,'wave').active;
      state=initial(); byId(state,'wave').active=active; render();
    } else position();
    narrow=innerWidth<730;
  });
  reduced.addEventListener('change',()=>{finish(false);physics.stop();window.dockPaint?.();});
  if (!host) return render();

  // One set of gesture listeners and one compositor survive desk switches.
  return {
    open(key) {
      finish(false);
      if (plans.open) $('inspect').click();
      openInstrument(key);
    },
    visible:()=>groups(state).map(n=>n.active),
    load(desk) {
      state=structuredClone(desk.layout);
      plans.load(desk.blueprints);
      window.dockAppearance.load(desk);
      workspace.restore(desk.margins);
      render();
      viewport.scrollTop=desk.scroll ?? 0;
    },
    unload() {
      finish(false);
      stacks.reset();
      physics.stop();
      if (plans.open) $('inspect').click();
      history.length=future.length=0;
      const scroll=viewport.scrollTop;
      workspace.park(new Set());
      bench.replaceChildren();
      $('shelf').replaceChildren();
      return {layout:state,scroll,blueprints:plans.save(),margins:new Map(workspace.margins),...window.dockAppearance.save()};
    },
  };
};
if (!document.documentElement.hasAttribute('data-hosted')) window.magneticDock();
