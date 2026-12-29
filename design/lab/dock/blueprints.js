import { $, clamp, reduced } from './context';
// An instrument carries its own blueprint, independent of its current leaf,
// the other tabs sharing that leaf, and the layout undo stack.
window.dockBlueprints = function (bench,names,workspace,canFlip) {
  const defaults={
    presets:[280,460,'A tall list keeps more patches within reach.'],
    wave:[620,420,'Leave room for the waveform and scan control.'],
    phase:[380,380,'A square keeps the orbit easy to read.'],
    tone:[320,450,'Leave room above the dials for the filter curve.'],
    seq:[800,280,'Wide fits 16 steps. In a tall slot, time runs down.'],
    master:[320,240,'A short panel keeps the meters near the fader.'],
  };
  for (const key in names) defaults[key] ??= [760,520,workspace.description(key)];
  const fresh=k=>({w:defaults[k][0],h:defaults[k][1],guided:true,limit:k==='seq'?'h':'',locked:k==='master'});
  const defaultsForDesk=()=>Object.fromEntries(Object.keys(names).map(k=>[k,fresh(k)]));
  let settings=defaultsForDesk();
  const toggle=$('inspect');
  let open=false, revision=0;

  const max=(key,axis)=>settings[key].limit.includes(axis) ? settings[key][axis] : Infinity;
  function bounds(seam) {
    const axis=seam.x?'w':'h';
    let low=seam.lo, high=seam.hi, lowerKey, upperKey;
    function visit(n,second) {
      if (n.tabs) {
        const limit=max(n.active,axis);
        if (second && seam.span-limit>low) {low=seam.span-limit;lowerKey=n.active;}
        if (!second && limit<high) {high=limit;upperKey=n.active;}
      } else if ((n.axis==='x')!==seam.x) {
        visit(n.a,second);visit(n.b,second);
      }
    }
    const parent=seam.pair?.parent;
    for (const bank of parent?.linked ? [parent.a,parent.b] : [seam.n]) {
      visit(bank.a,false);visit(bank.b,true);
    }
    // A full rack has no empty space. Share unavoidable excess between conflicting limits.
    if (low>high) low=high=clamp(Math.round((low+high)/2),seam.lo,seam.hi);
    return {low,high,lowerKey,upperKey};
  }
  function resist(value,low,high,live,key) {
    const edge=clamp(value,low,high);
    if (value===edge || !live || reduced.matches) return edge;
    if (open) return value;
    const material=workspace.local.get(key) || document.documentElement.dataset.finish;
    return edge+(window.elasticity?.(material,value-edge) || 0);
  }
  function share(key,axis,dest,gap) {
    const p=settings[key];
    if (!p.guided) return .5;
    const want=p[axis]/(dest[axis]-gap);
    return Math.abs(want-.5)<.06 ? .5 : clamp(want,.32,.68);
  }
  function floatSize(key,old) {
    const p=settings[key];
    return p.guided ? {w:p.w,h:p.h} : {w:clamp(old.w,324,530),h:clamp(old.h,260,400)};
  }
  // A short flat spot at the preferred dimension. Rejoin the pointer
  // continuously on either side, including on a reversal. Never trap a
  // keyboard step or move the divider on pickup if it started in the well.
  function catchSize(raw,start,marks) {
    const stops=marks.filter(v=>Math.abs(start-v)>10);
    stops.sort((a,b)=>Math.abs(raw-a)-Math.abs(raw-b));
    const nearest=stops[0];
    if (nearest===undefined) return raw;
    // Neighboring wells share a zero-pull midpoint so the divider never
    // jumps between close preferences when the pointer reverses.
    const delta=nearest-raw;
    const radius=Math.min(28,Math.abs(start-nearest),...stops.slice(1).map(v=>Math.abs(v-nearest)/2));
    const flat=Math.min(8,radius*.48);
    return raw+delta*clamp((radius-Math.abs(delta))/(radius-flat),0,1);
  }
  function guide(seam) {
    const axis=seam.x?'w':'h', marks=[];
    function visit(n,second) {
      if (n.tabs) {
        const p=settings[n.active];
        if (p.guided) marks.push(second?seam.span-p[axis]:p[axis]);
      } else if ((n.axis==='x')!==seam.x) {
        // Both children inherit this dimension in a perpendicular split.
        visit(n.a,second);visit(n.b,second);
      }
    }
    visit(seam.n.a,false);visit(seam.n.b,true);
    // Give the midpoint a continuous catch too, unless it would narrow an
    // instrument's own well. Shift bypasses both without a final snap.
    const stops=new Set(marks.filter(v=>v>=seam.lo && v<=seam.hi));
    const mid=seam.span/2;
    if (mid>=seam.lo && mid<=seam.hi && ![...stops].some(v=>Math.abs(v-mid)<28)) stops.add(mid);
    return [...stops];
  }
  function catchFloat(key,r,axis,value) {
    const p=settings[key];
    return p.guided ? catchSize(value,r[axis],[p[axis]]) : value;
  }

  function diagram(svg,w,h,p) {
    // Draw both outlines at a common scale, centered on the crosshair.
    const scale=Math.min(144/Math.max(p.w,w),90/Math.max(p.h,h));
    for (const [rect,width,height] of [[svg.children[1],w,h],[svg.children[2],p.w,p.h]]) {
      const a=width*scale,b=height*scale;
      rect.setAttribute('x',80-a/2);rect.setAttribute('y',52-b/2);
      rect.setAttribute('width',a);rect.setAttribute('height',b);
    }
  }
  function createBack(el) {
    const back=document.createElement('aside');
    back.className='blueprint';
    const tabs=[...el.querySelectorAll('[data-tab]')].map(btn=>btn.dataset.tab);
    let key=el.dataset.voice;
    const slider=(axis,label,max)=>`<label class="measure">${label}<output></output>
      <input type="range" aria-label="Preferred ${label.toLowerCase()}" min="180" step="10" max="${max}" data-axis="${axis}"></label>`;
    back.innerHTML=`<div class="blue-title"><i></i>${tabs.length===1 ? `<strong>${names[key]}</strong>` :
      `<select aria-label="Instrument blueprint">${tabs.map(k=>`<option value="${k}">${names[k]}</option>`).join('')}</select>`}
      <button class="factory" title="Reset this blueprint">${icon('reset')}</button></div>
      <div class="blue-body">
        <div class="draft"><svg viewBox="0 0 160 104" aria-hidden="true">
          <path d="M80 0v104M0 52h160M4 9V4h5m142 0h5v5M4 95v5h5m142 0h5v-5"/>
          <rect rx="4"/><rect rx="4"/></svg><div class="actual"></div></div>
        <div class="prefs"><p></p>${slider('w','Width',1100)}${slider('h','Height',800)}
          <label class="guide-size"><input type="checkbox" role="switch">Guide splits &amp; resizing</label>
          <label>Limit<select class="limit"><option value="">No limit</option><option value="w">Width</option><option value="h">Height</option><option value="wh">Both axes</option></select></label>
          <label>Finish<select class="skin"><option value="">Inherit</option>${[...$('surfaces').children].map(b=>`<option value="${b.dataset.material}">${b.querySelector('i').nextSibling.textContent}</option>`).join('')}</select></label>
          <label class="guide-size"><input type="checkbox" class="lock">Lock against closing</label>
        </div>
      </div>`;
    const select=back.querySelector('.blue-title select');
    const limit=back.querySelector('.limit'), lock=back.querySelector('.lock'), skin=back.querySelector('.skin');
    limit.onchange=()=>{settings[key].limit=limit.value;revision++;};
    lock.onchange=()=>settings[key].locked=lock.checked;
    skin.onchange=()=>{
      if (skin.value) workspace.local.set(key,skin.value);else workspace.local.delete(key);
      if (key===el.dataset.voice) workspace.attach(el,key);
    };
    const guided=back.querySelector('[role=switch]'), ranges=[...back.querySelectorAll('[data-axis]')];
    const plot=back.querySelector('.draft svg');
    const current=back.querySelector('.actual');
    const measure=({w,h})=>{
      current.textContent=`Now ${Math.round(w)} × ${Math.round(h)}`;
      diagram(plot,w,h,settings[key]);
    };
    const update=()=>{
      const p=settings[key];
      measure({w:el.offsetWidth,h:el.offsetHeight});
      for (const r of ranges) {
        const value=p[r.dataset.axis];
        r.value=value;r.setAttribute('aria-valuetext',value+' pixels');
        r.previousElementSibling.textContent=value+' px';
        r.style.setProperty('--fill',100*(value-r.min)/(r.max-r.min)+'%');
      }
      limit.value=p.limit;lock.checked=p.locked;skin.value=workspace.local.get(key) || '';
      guided.checked=p.guided;
      back.toggleAttribute('data-free',!p.guided);
    };
    function load() {
      back.dataset.tabKey=key;
      back.setAttribute('aria-label',names[key]+' sizing blueprint');
      back.querySelector('.factory').setAttribute('aria-label','Reset '+names[key]+' blueprint');
      back.querySelector('.blue-title i').innerHTML=workspace.glyph(key);
      back.querySelector('p').textContent=defaults[key][2];
      update();
    }
    if (select) { select.value=key;select.onchange=()=>{key=select.value;load();}; }
    for (const r of ranges) r.oninput=()=>{
      const axis=r.dataset.axis;
      settings[key][axis]=r.valueAsNumber;
      if (settings[key].limit.includes(axis)) revision++;
      update();
    };
    guided.onchange=()=>{settings[key].guided=guided.checked;update();};
    back.querySelector('.factory').onclick=()=>{revision++;settings[key]=fresh(key);skin.value='';skin.onchange();load();};
    el.append(back);
    return {measure,activate(){key=el.dataset.voice;if (select) select.value=key;load();}};
  }
  const refresh=new WeakMap();
  function face(el) {
    if (open && !refresh.has(el)) refresh.set(el,createBack(el));
    for (const child of el.children) {
      if (!child.matches('.sizer')) child.inert=child.matches('.blueprint')!==open;
    }
    if (open) refresh.get(el).activate();
  }
  function mount(el) {
    el.querySelector('section').inert=open;
    if (open) face(el);
  }
  function flip(animate) {
    if (!canFlip()) return;
    open=!open;
    toggle.setAttribute('aria-pressed',open);
    toggle.querySelector('span').textContent=open?'Done':'Inspect';
    toggle.title=open?'Return to instruments (Esc)':'Inspect panel sizing (I)';
    toggle.focus({preventScroll:true});
    for (const el of bench.querySelectorAll('.panel')) face(el);
    bench.toggleAttribute('data-turn',animate && !reduced.matches);
    // Establish both faces before the first turn; subsequent clicks reverse
    // the same CSS transition from its current angle, with no stale callback.
    if (animate) bench.getBoundingClientRect();
    document.body.toggleAttribute('data-inspect',open);
    $('shelf').inert=open;
    $('instruments').disabled=open;
    $('notice').textContent=open?'Sizing blueprints. Escape to return.':'Instruments ready.';
    window.dockPaint();
  }
  toggle.onclick=e=>flip(e.detail>0);
  document.addEventListener('keydown',e=>{
    if (!bench.childElementCount || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
        document.querySelector('dialog[open],:popover-open') || document.body.dataset.drag) return;
    if (e.key==='Escape' && open || e.key.toLowerCase()==='i' && !e.target.matches('input,select,textarea')) {
      e.preventDefault();flip(false);
    }
  });
  return {mount,share,floatSize,catchFloat,catchSize,guide,bounds,max,resist,closable:key=>!settings[key].locked,get open(){return open;},
    save:()=>({settings,revision,local:new Map(workspace.local)}),
    load(saved) {
      settings=saved ? structuredClone(saved.settings) : defaultsForDesk();
      revision=saved?.revision ?? 0;
      workspace.local.clear();
      saved?.local.forEach((value,key)=>workspace.local.set(key,value));
    },
    get revision(){return revision;},
    refresh(el,r){ if (open) refresh.get(el)?.measure(r); }};
};
