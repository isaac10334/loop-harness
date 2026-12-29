import { dockMove } from './workspace';
import { clamp, reduced } from './context';
// Only the free edges have mass during pickup. Seats settle after release,
// so the visible instrument and its hit geometry agree while aiming.
window.dockKinetics = function (bench,viewport) {
  const axes = ['x','y','w','h'];
  const sides = ['west','east','top','bottom'];
  const seats = () => [...bench.querySelectorAll('.panel')];
  let landing, frame;
  const flush = (driving=false) => (window.dockFlush || window.dockPaint)?.(driving);
  function rect(el, bounds) {
    const r=el.getBoundingClientRect();
    return {x:r.x-bounds.x,y:r.y-bounds.y+viewport.scrollTop,w:r.width,h:r.height};
  }
  function body(r) { return {r:{...r},v:{x:0,y:0,w:0,h:0}}; }
  function step({r,v}, goal, dt, rate) {
    let moving=false;
    const decay=Math.exp(-dt*rate);
    for (const k of axes) {
      const gap=r[k]-goal[k], impulse=v[k]+rate*gap;
      if (reduced.matches || (Math.abs(gap)<.12 && Math.abs(v[k])<5)) {
        r[k]=goal[k];v[k]=0;
      } else {
        r[k]=goal[k]+(gap+impulse*dt)*decay;
        v[k]=(v[k]-rate*impulse*dt)*decay;
        moving=true;
      }
    }
    return moving;
  }
  // Allow 118 px per named key, 32 per glyph and 140 for the full grip
  // and action cluster. Only write on a density change, not every frame.
  function fitKeys(el,w) {
    const n=Number(el.dataset.count);
    if (!n || el.classList.contains('held')) return;
    const buttons=n===1 ? 0 : ['fan','drum'].includes(el.dataset.view) ? 92 : 31;
    const room=w-buttons-(el.classList.contains('floating') ? 30 : 0);
    const density=n===1 || room>=118*n+140 ? 'full' :
      room>=118+32*(n-1)+140 ? 'spares' :
      room>=118+32*(n-1)+70 ? 'strip' :
      room>=32*n+70 ? 'icons' : 'rows';
    if (el.dataset.density!==density) el.dataset.density=density;
  }
  function paint(el,r,base) {
    fitKeys(el,r.w);
    const pixel=n=>Math.round(n*devicePixelRatio)/devicePixelRatio;
    el.style.transform=`translate3d(${pixel(r.x-base.x)}px,${pixel(r.y-base.y)}px,0)`;
    el.style.width=r.w+'px';el.style.height=r.h+'px';
  }
  function begin(d,grid) {
    const source=document.getElementById('p-'+d.n.id);
    const start=source ? rect(source,d.bounds) : {x:d.x-d.bounds.left-48,y:d.y-d.bounds.top+viewport.scrollTop-19,w:250,h:170};
    d.grabX=d.x-d.bounds.left-start.x;
    d.grabY=d.y-d.bounds.top+viewport.scrollTop-start.y;
    d.source=source;
    if (d.launcher) {d.grabX=55;d.grabY=18;}
    const handle=source?.querySelector('.bar>.grip');
    if (handle && !d.key) {
      const grip=rect(handle,d.bounds);
      d.grip={center:grip.x+grip.w/2-start.x,width:Math.min(43,grip.w-8)};
    }
    d.seats=seats().map(el=>({el,base:grid.panes[el.dataset.group]}));
    d.carry=body(start);
    d.grabRight=Math.min(start.w,d.grabX+24);
    d.flow={x:d.x,y:d.y,vx:0,vy:0,pressure:0};
    d.time=performance.now()-8;
    if (d.key) {
      const tab=document.getElementById('tab-'+d.key);
      const face=rect(tab,d.bounds);
      d.face={x:face.x-start.x,y:face.y-start.y,w:face.w,glyph:face.w<42};
      d.grabRight=Math.min(start.w,Math.max(d.grabRight,d.face.x+face.w+8));
      if (d.n.tabs.length>1) {
        d.tab=tab;
        d.chip=document.createElement('div');d.chip.id='tab-carry';
        d.chip.innerHTML=d.glyph(d.key);d.chip.append(tab.ariaLabel);d.overlay.append(d.chip);
      }
    }
  }
  function lift(d) {
    if (d.held) return;
    if (!d.source) {
      const el=document.createElement('article');el.className='panel';
      el.dataset.voice=d.n.active;
      el.innerHTML='<div class="bar"><div role="tablist"></div><span class="grip"></span></div>';
      el.querySelector('[role=tablist]').innerHTML=d.launcher?.innerHTML || document.querySelector(`[data-shelf="${d.n.id}"]`).innerHTML;
      bench.append(el);dockMove(el,document.getElementById(d.n.active));d.held=el;
      d.attach?.(el,d.n.active);
    } else d.held=d.source;
    d.held.classList.add('held');
    d.held.dataset.count=d.n.tabs.length;
    if (d.grip) {
      d.held.dataset.grip='';
      d.held.style.setProperty('--pin',`${d.grip.center-1}px`);
      d.held.style.setProperty('--ribs',`${d.grip.width}px`);
      d.grabRight=Math.max(d.grabRight,d.grip.center+d.grip.width/2+6);
    }
    if (d.face) {
      const tab=document.getElementById('tab-'+d.key);
      tab.style.width=d.face.w+'px';
      tab.toggleAttribute('data-glyph',d.face.glyph);
      // Measure once in the lifted style. Integer offsets lose half-pixel
      // centering and don't account for scrolled or two-tier tab strips.
      d.held.style.width=d.carry.r.w+'px';
      const card=d.held.getBoundingClientRect(), face=tab.getBoundingClientRect();
      const x=d.face.x-(face.x-card.x), y=d.face.y-(face.y-card.y);
      tab.parentElement.style.transform=`translate(${x}px,${y}px)`;
    }
  }
  // Only compliant finishes pull their free edges towards the opening.
  const response={wax:[.22,20],jello:[.52,30],pool:[.86,44],liquid:[.76,39]};
  function move(d) {
    const now=performance.now(), ms=clamp(now-d.time,1,50), dt=ms/1000;
    d.time=now;
    const {clientX:x,clientY:y}=d.event, flow=d.flow;
    if (d.tab) {
      d.chip.hidden=!d.movingKey;
      if (d.movingKey) {
        if (d.held) {
          d.held.classList.remove('held');
          d.tab.parentElement.style.transform='';d.tab.style.width='';d.tab.removeAttribute('data-glyph');
          paint(d.held,d.r,d.r);d.held=null;window.dockFlow=null;flush();
        }
        const left=clamp(x-d.bounds.left+14,0,d.bounds.width-162);
        const top=y-d.bounds.top+viewport.scrollTop+(y>d.bounds.bottom-50?-42:14);
        d.chip.style.transform=`translate(${left}px,${top}px)`;
        return false;
      }
    }
    lift(d);
    const r=d.carry.r, w=d.r?.w || 324, h=d.r?.h || 220;
    r.x=x-d.bounds.left-d.grabX;r.y=y-d.bounds.top+viewport.scrollTop-d.grabY;
    let active=false;
    const material=d.held.dataset.finish || document.documentElement.dataset.finish;
    if (!response[material]) {
      r.w=w;r.h=h;d.carry.v.w=d.carry.v.h=0;
    } else {
      const [attraction,rate]=response[material];
      const release=clamp((Math.hypot(x-d.x,y-d.y)-8)/106,0,1);
      let width=clamp(w*.66,Math.min(286,w),Math.max(286,Math.min(490,d.bounds.width*.5)));
      let height=clamp(h*.75,Math.min(208,h),274);
      // Only the two free edges can be pulled into the opening. The grip and
      // pointer never take part in the attraction, even when the split flips.
      if (d.drop && (sides.includes(d.zone) || d.zone==='splice' || d.zone==='float')) {
        const slot=d.drop.next.panes[d.drop.id];
        const reach=clamp(slot.x+slot.w-r.x,Math.min(width,210),width+88);
        const depth=clamp(slot.y+slot.h+d.offset-r.y,Math.min(height,174),height+62);
        width+=attraction*(reach-width);height+=attraction*(depth-height);
      }
      active=step(d.carry,{x:r.x,y:r.y,w:Math.max(d.grabRight,w+(width-w)*release),h:h+(height-h)*release},dt,rate);
    }
    const direct=reduced.matches ? 1 : 1-Math.exp(-ms/30);
    flow.vx=reduced.matches ? 0 : flow.vx+direct*(clamp((x-flow.x)/ms,-2,2)-flow.vx);
    flow.vy=reduced.matches ? 0 : flow.vy+direct*(clamp((y-flow.y)/ms,-2,2)-flow.vy);
    flow.x=x;flow.y=y;
    const pen=d.event.pointerType==='pen' ? d.event.pressure : 0;
    const squeeze=d.locked ? d.ratio : Math.min(1,Math.hypot(flow.vx,flow.vy)*.52);
    const push=d.drop ? Math.min(1,.7+.3*Math.max(pen,squeeze)) : pen*.6;
    flow.pressure+=direct*(push-flow.pressure);
    if (Math.abs(flow.pressure-push)<.01) flow.pressure=push;
    window.dockFlow=flow;
    // Never move a target out from under its hit zones. The outline previews
    // the final allocation; only the drop can redistribute the vacated space.
    for (const {el,base} of d.seats) {
      const held=el===d.held;
      el.classList.toggle('contact',!held && !!d.drop && d.target?.id===el.dataset.group);
      if (!held && el.style.transform) {
        // A group can become a single peeled tab when a modifier is released.
        el.style.transform='';
        el.style.width=base.w+'px';el.style.height=base.h+'px';fitKeys(el,base.w);
      }
    }
    paint(d.held,r,d.held===d.source?d.r:{x:0,y:0});
    const driving=active || flow.pressure!==push || Math.hypot(flow.vx,flow.vy)>.02;
    flush(driving);
    return driving;
  }
  function snapshot(key,flow={x:0,y:0,vx:0,vy:0}) {
    const poses={}, bounds=viewport.getBoundingClientRect();
    for (const el of seats()) {
      const active=el.querySelector('section')?.id;
      if (active) poses[active]=rect(el,bounds);
    }
    return {poses,scroll:viewport.scrollTop,key,flow};
  }
  function capture(d) {
    window.dockFlow=null;
    const before=snapshot(d.held?.querySelector('section').id,d.flow);
    if (d.drop && (d.zone==='stack' || d.zone==='insert')) {
      // The selected tab changes, but its new frame is the recipient's. Don't
      // replay the pointer velocity or grow the stack out of the lifted tab.
      before.poses[d.drop.active]=d.seats.find(s=>s.el.dataset.group===d.drop.id).base;
      before.key=null;
    }
    return before;
  }
  function stop(reset=true) {
    cancelAnimationFrame(frame);
    if (!landing) return;
    for (const {el,base} of landing.items) {
      if (reset) {
        el.style.transform='';el.style.width=base.w+'px';el.style.height=base.h+'px';
        fitKeys(el,base.w);
      }
      el.classList.remove('arriving');
    }
    window.dockFlow=null;
    landing=null;delete bench.dataset.settling;
  }
  function tick(now) {
    if (!landing) return;
    const dt=clamp(now-landing.last,0,50)/1000;
    landing.last=now;
    let more=false;
    for (const item of landing.items) {
      more=step(item,item.base,dt,36) || more;
      paint(item.el,item.r,item.base);
    }
    const decay=Math.exp(-dt*20);
    const flow=window.dockFlow;
    flow.pressure*=decay;flow.vx*=decay;flow.vy*=decay;
    if (more) frame=requestAnimationFrame(tick);
    else stop();
    flush();
  }
  function settle(before,grid) {
    if (!before || reduced.matches) return flush();
    const items=[];
    for (const el of seats()) {
      const key=el.querySelector('section').id, prev=before.poses[key];
      if (!prev) continue;
      const base=grid.panes[el.dataset.group];
      const item={el,base,...body({...prev,y:prev.y+viewport.scrollTop-before.scroll})};
      if (key===before.key) {
        el.classList.add('arriving');
        item.v.x=before.flow.vx*600; item.v.y=before.flow.vy*600;
      }
      items.push(item);
    }
    bench.dataset.settling='';
    window.dockFlow={...before.flow,pressure:1};
    landing={items,last:performance.now()};
    tick(landing.last);
  }
  return {begin,move,capture,snapshot,settle,stop,fitKeys};
};
