// Each seat keeps its own spring, separate from the immutable hit geometry.
// The held panel has no positional spring: only its free edges have mass.
window.dockKinetics = function (bench,viewport) {
  const axes = ['x','y','w','h'];
  const sides = ['west','east','top','bottom'];
  const seats = () => [...bench.querySelectorAll('.panel')];
  let landing, frame;
  const flush = () => (window.dockFlush || window.dockPaint)?.();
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
    const room=w-(el.classList.contains('floating') ? 30 : 0);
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
    const handle=source?.querySelector('.bar>.grip');
    if (handle && !d.key) {
      const grip=rect(handle,d.bounds);
      d.grip={center:grip.x+grip.w/2-start.x,width:Math.min(43,grip.w-8)};
    }
    d.scrolling=grid.frame.h>viewport.clientHeight;
    d.seats=seats().map(el=>{
      const r=rect(el,d.bounds);
      return {el,base:grid.panes[el.dataset.group],...body(r),opening:body(r)};
    });
    d.carry=body(start);
    d.grabRight=Math.min(start.w,d.grabX+24);
    d.flow={x:d.x,y:d.y,vx:0,vy:0,pressure:0};
    d.time=performance.now()-8;
    d.contact=0;
    if (d.key) {
      const tab=document.getElementById('tab-'+d.key);
      const face=rect(tab,d.bounds);
      d.face={x:face.x-start.x,y:face.y-start.y,w:face.w,glyph:face.w<42};
      d.grabRight=Math.min(start.w,Math.max(d.grabRight,d.face.x+face.w+8));
      if (d.n.tabs.length>1) d.tab={el:tab,list:tab.parentElement,w:tab.offsetWidth,scroll:tab.parentElement.scrollLeft};
    }
  }
  // Peeling a tab borrows its actual instrument. There is never a second
  // sequencer, a frozen canvas, or a copy of the Web Audio graph.
  function lift(d) {
    const peel=d.tab && d.movingKey;
    if (d.held && d.peel===peel) return;
    if (d.held) {
      d.held.classList.remove('held');
      d.held.querySelector('[role=tablist]').style.transform='';
      if (d.backing) {
        d.backing.removeAttribute('data-backing');
        d.source.dataset.voice=d.n.active;
        d.backing=null;
      }
      if (d.peel) {
        d.spacer.replaceWith(d.tab.el);
        d.tab.list.scrollLeft=d.tab.scroll;
        document.getElementById('rack').append(d.held.querySelector('section'));
        d.held.remove();
        const other=d.source.querySelector('section');
        if (other.id!==d.n.active) document.getElementById('rack').append(other);
        d.source.append(document.getElementById(d.n.active));
      }
    }
    d.peel=peel;
    if (peel || !d.source) {
      const el=document.createElement('article'); el.className='panel';
      el.dataset.voice=peel || d.n.active;
      el.innerHTML='<div class="bar"><div role="tablist"></div><span class="grip"></span></div>';
      const list=el.querySelector('[role=tablist]');
      if (peel) {
        d.spacer=document.createElement('span');d.spacer.className='tab-gap';
        d.spacer.style.flex=`0 0 ${d.tab.w}px`;
        d.tab.el.replaceWith(d.spacer);
        list.append(d.tab.el);
        if (d.n.active===peel) {
          const next=d.n.tabs.find(t=>t!==peel);
          d.source.dataset.voice=next;
          d.backing=document.getElementById('tab-'+next);
          d.backing.dataset.backing='';
          d.source.append(document.getElementById(next));
        }
      } else {
        const item=document.querySelector(`[data-shelf="${d.n.id}"]`);
        list.innerHTML=item.innerHTML;
      }
      el.append(document.getElementById(peel || d.n.active));
      bench.append(el);d.held=el;
    } else d.held=d.source;
    d.held.classList.add('held');
    d.held.dataset.count=peel?1:d.n.tabs.length;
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
  function pressure(r,held,side) {
    const crossing=Math.min(held.x+held.w-r.x,r.x+r.w-held.x,held.y+held.h-r.y,r.y+r.h-held.y);
    if (crossing < -28 && !side) return r;
    const depth=1-Math.exp(-Math.max(0,crossing+28)/54);
    const nx=clamp((held.x+held.w/2-r.x-r.w/2)/r.w,-1,1);
    const ny=clamp((held.y+held.h/2-r.y-r.h/2)/r.h,-1,1);
    const dx=side ? (Number(side==='east')-Number(side==='west'))*(28+depth*48) : nx*depth*24;
    const dy=side ? (Number(side==='bottom')-Number(side==='top'))*(28+depth*48) : ny*depth*24;
    return {x:r.x-Math.min(0,dx),y:r.y-Math.min(0,dy),w:r.w-Math.abs(dx),h:r.h-Math.abs(dy)};
  }
  function move(d) {
    const now=performance.now(), ms=clamp(now-d.time,1,50), dt=ms/1000;
    d.time=now;
    // Reordering within the strip doesn't need a second panel, nor a
    // temporary switch of the live instrument underneath the pointer.
    if (!d.held && d.tab && d.zone==='insert' && d.target===d.n) return false;
    lift(d);
    const {clientX:x,clientY:y}=d.event, flow=d.flow;
    const drag=Math.hypot(x-d.x,y-d.y);
    const material=document.documentElement.dataset.finish;
    const rigid=window.rigidDock();
    const release=clamp((drag-8)/106,0,1);
    const r=d.carry.r, w=d.r?.w || 324, h=d.r?.h || 220;
    let width=clamp(w*.66,Math.min(286,w),Math.max(286,Math.min(490,d.bounds.width*.5)));
    let height=clamp(h*.75,Math.min(208,h),274);
    r.x=x-d.bounds.left-d.grabX;r.y=y-d.bounds.top+viewport.scrollTop-d.grabY;
    // Only the two free edges can be pulled into the opening. The grip and
    // pointer never take part in the attraction, even when the split flips.
    if (d.drop && (sides.includes(d.zone) || d.zone==='splice' || d.zone==='float')) {
      const slot=d.drop.next.panes[d.drop.id];
      const reach=clamp(slot.x+slot.w-r.x,Math.min(width,210),width+88);
      const depth=clamp(slot.y+slot.h+d.offset-r.y,Math.min(height,174),height+62);
      width+=.76*(reach-width);height+=.76*(depth-height);
    }
    // Prism translates a rigid plate. Gel trails at the two free edges,
    // never at the grip or the hit-test boundary.
    const rate=({gel:25,jello:30,taba:17})[material] || 39;
    let active=step(d.carry,{x:r.x,y:r.y,w:rigid?w:Math.max(d.grabRight,w+(width-w)*release),h:rigid?h:h+(height-h)*release},dt,rate);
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
    const side=sides.includes(d.zone);
    const contact=d.drop ? `${d.zone}:${d.target?.id}` : '';
    if (d.lastDrop!==contact) {
      d.lastDrop=contact;
      d.contact=0;
    }
    d.contact=Math.min(1,d.contact+dt*6);
    for (const seat of d.seats) {
      const {el,base}=seat;
      if (el===d.held) { el.classList.remove('contact'); continue; }
      const id=el.dataset.group, target=d.target?.id===id && !!d.drop;
      el.classList.toggle('contact',target);
      const next=d.drop?.next.panes[id];
      const fixed=d.zone==='insert' || el.classList.contains('floating');
      // A scrolling rack must stay under the finger: its projected scroll
      // origin can be a whole row away. Indent in place until release.
      let goal=fixed || !next || d.scrolling ? base : {...next,y:next.y+d.offset};
      if (target && d.zone==='swap' && d.r && !d.scrolling) goal=d.r;
      // A fast local indentation leads the slower redistribution of the vacant space.
      active=step(seat.opening,goal,dt,31) || active;
      const aim={...seat.opening.r};
      if (!rigid && !fixed && !(el===d.source && d.peel) && !reduced.matches) {
        const force=pressure(base,r,target && side && d.zone);
        const gain=d.scrolling ? .35 : d.drop ? (1-d.contact)**2 : 1;
        for (const k of axes) aim[k]+=(force[k]-base[k])*gain;
        if (!d.scrolling && gain>0 && d.drop) active=true;
      }
      active=step(seat,aim,dt,58) || active;
      paint(el,seat.r,base);
    }
    paint(d.held,r,d.held===d.source?d.r:{x:0,y:0});
    flush();
    return active || flow.pressure!==push || Math.hypot(flow.vx,flow.vy)>.02;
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
    return snapshot(d.held?.querySelector('section').id,d.flow);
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
