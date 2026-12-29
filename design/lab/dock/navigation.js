import { clamp } from './context';
// Resolve intent against the resting tree, never against the moving glass.
window.dockNavigation = function (d, { state, groups, grid, propose, restore, viewport, place, box, fit, reveal, names, gap }) {
  const controls = window.dragControls;
  const b = d.bounds;
  const directions = { ArrowLeft:'west', ArrowRight:'east', ArrowDown:'bottom', ArrowUp:'top' };
  const sides = Object.values(directions);
  const labels = { west:'Left', east:'Right', top:'Above', bottom:'Below', stack:'Stack', float:'Float', restore:'Dock', swap:'Swap', insert:'Insert', fold:'Fold' };
  const inBox = (r,x,y,pad=0) => x>=r.x-pad && y>=r.y-pad && x<=r.x+r.w+pad && y<=r.y+r.h+pad;
  const returning = d.n.rect || state.folded.includes(d.n);
  const strip = document.getElementById('return-strip');
  const rail = document.getElementById('rail');
  const available = groups(state).reverse();
  const strips = new Map(available.map(n => {
    const list = document.querySelector(`#p-${n.id} [role=tablist]`), r = list.getBoundingClientRect();
    const track = box(r.left-b.left,r.top-b.top+viewport.scrollTop,r.width,r.height);
    const stops = [...list.children].map(tab => track.x+tab.offsetLeft-list.scrollLeft);
    stops.push(stops.at(-1)+list.lastElementChild.offsetWidth);
    const bar=list.parentElement.getBoundingClientRect();
    return [n,{track,stops,bar:box(bar.left-b.left,bar.top-b.top+viewport.scrollTop,bar.width,bar.height)}];
  }));
  const cursor = document.createElement('i'); cursor.id='tab-slot';
  const string = document.createElement('div'); string.id='string';
  const thread = document.createElement('div'); thread.id='thread';
  d.overlay.append(thread);
  const readout = document.createElement('div'); readout.id='intent';
  d.overlay.append(string,readout);
  d.ratio = controls.ratio();
  strip.hidden = !!d.launcher;
  strip.innerHTML = icon(returning?'dock':'fold') + (returning?'Return to dock':'Fold to shelf');
  const cache = new Map();
  const guides=document.createElement('div');guides.id='projected-cuts';d.overlay.prepend(guides);
  let projected;
  function project(drop) {
    if (projected===drop && guides.dataset.offset===String(d.offset)) return;
    projected=drop;guides.dataset.offset=d.offset;guides.replaceChildren();
    if (!drop) return;
    for (const [id,r] of Object.entries(drop.next.panes)) {
      const old=grid.panes[id];
      if (id===drop.id || !old || (d.zone!=='swap' && ['x','y','w','h'].every(k=>old[k]===r[k]))) continue;
      if (d.zone==='swap' && id!==d.n.id) continue;
      const outline=document.createElement('i');
      if (d.zone==='swap') {outline.dataset.swap='';outline.textContent=names[d.target.active];}
      place(outline,{...r,y:r.y+d.offset});guides.append(outline);
    }
  }
  // Point at the resting edge, not the future cut. Keep the cue on its
  // visible span and leave room for a carried tab beside the pointer.
  function edgeCue(side,target,scroll,px,py) {
    const r=target ? grid.panes[target.id] : box(0,scroll,grid.frame.w,viewport.clientHeight);
    const top=Math.max(scroll,r.y), bottom=Math.min(scroll+viewport.clientHeight,r.y+r.h);
    const chip=d.tab && d.movingKey;
    const midX=chip ? clamp(px-70,r.x+54,r.x+r.w-54) : r.x+r.w/2;
    const midY=chip ? clamp(py-30,top+16,bottom-16) : (top+bottom)/2;
    const x=side==='west' ? r.x : side==='east' ? r.x+r.w : midX;
    const y=side==='top' ? top : side==='bottom' ? bottom : midY;
    readout.dataset.edge=side;
    readout.style.transform=`translate(${x}px,${y}px)`;
  }
  function proposal(zone, target, slot) {
    const guide=!d.locked && !d.manual;
    const key = [d.movingKey,zone,target?.id,slot,d.ratio,guide].join(':');
    if (!cache.has(key)) {
      if (cache.size>=64) cache.clear();
      cache.set(key,zone==='restore' ? restore(d.n) : propose(d.n.id,d.movingKey,target?.id,zone,slot,d.ratio,guide));
    }
    return cache.get(key);
  }
  function lock() {
    if (d.locked) { d.locked=null; d.side=null; d.ratio=d.base; }
    else if (d.target) {
      d.locked={target:d.target, x:d.event.clientX-b.left, y:d.event.clientY-b.top};
      d.base=d.ratio;
    }
  }
  function size(value) {
    d.manual=true;
    d.ratio=value;
    if (d.locked) { d.base=value; d.locked.manual=true; }
  }
  function key(e) {
    d.keys=e;
    if (e.type==='keydown' && !e.repeat) {
      if (e.code==='Space') lock();
      if (directions[e.key] && d.target) {
        if (!d.locked) lock();
        d.pinX=d.event.clientX;d.pinY=d.event.clientY;
        d.side = directions[e.key];
      }
      if (['1','2','3'].includes(e.key)) size([.33,.5,.67][Number(e.key)-1]);
    }
    update(d.event,e);
  }
  function spin(delta) {
    size(Math.round(clamp(d.ratio - Math.sign(delta)*.05,.2,.8)*100)/100);
    update(d.event);
  }
  function insert({track,stops},hit,x) {
    let slot=0;
    while (slot+1<stops.length && x>=(stops[slot]+stops[slot+1])/2) slot++;
    d.drop=proposal('insert',hit,slot);
    if (d.drop) {
      place(cursor,box(clamp(stops[slot],track.x,track.x+track.w)-1.5,track.y+5,3,track.h-10));
      if (!cursor.isConnected) d.overlay.append(cursor);
    } else cursor.remove();
  }
  function chooseTarget(hit,x,y) {
    if (d.locked) return d.locked.target;
    const from=d.target;
    const target = from && !hit?.rect && inBox(grid.panes[from.id],x,y,from.rect?4:14) ? from : hit;
    return target===d.n && (d.movingKey==null || d.n.tabs.length===1 || d.n.rect || y<d.r.y+42) ? null : target;
  }
  function aim(target,x,y,scroll,mode) {
    const r=grid.panes[target.id], prior=target===d.target ? d.zone : null;
    let zone = steer.edge(x,y,r,prior,mode==='split',mode==='split'?0:strips.get(target).bar.h);
    if (d.locked) {
      const dx=x-d.locked.x, dy=y-scroll-d.locked.y, length=Math.hypot(dx,dy);
      zone=d.side || steer.pull(dx,dy,prior,mode==='split');
      if (!d.side && !d.locked.manual) d.ratio=zone==='stack' ? d.base : steer.tension(length);
      place(string,box(d.locked.x,d.locked.y+scroll,length,2));
      string.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;
    }
    if (mode==='stack' || target.rect) zone='stack';
    if (mode==='swap') zone='swap';
    d.drop=proposal(zone,target);
    const result=d.drop?.next.panes;
    const axis=['west','east'].includes(zone)?'w':'h';
    const ratio = result && sides.includes(zone) ? result[d.drop.id][axis]/(result[d.drop.id][axis]+result[target.id][axis]) : d.ratio;
    d.percent=Math.round(ratio*100);
    return zone;
  }
  // Crossing a divider is free. Tracing along it opens the whole shared span.
  function trace(x,y,enabled) {
    let cut=d.trace;
    if (!enabled || !cut || !inBox(cut.seam.r,x,y,16)) {
      const seam=enabled && grid.seams.find(s=>inBox(s.r,x,y,7));
      d.trace=cut=seam ? {seam,x,y,index:grid.seams.indexOf(seam)} : null;
    }
    thread.hidden=true;
    if (!cut) return;
    const vertical=cut.seam.x, {r}=cut.seam;
    const travel=Math.abs(vertical?y-cut.y:x-cut.x);
    if (travel>30) cut.open=true;
    if (cut.open) return proposal('splice',null,cut.index);
    if (travel>4 && proposal('splice',null,cut.index)) {
      thread.hidden=false;
      thread.classList.toggle('row',!vertical);
      place(thread,vertical ? box(r.x+r.w/2-1.5,y-66,3,132) : box(x-66,r.y+r.h/2-1.5,132,3));
    }
  }
  // A diagnostic layer in bench coordinates. Draw the neutral boundaries once
  // per mode, then highlight the real winner (including hysteresis) on top.
  const showZones=document.getElementById('show-zones');
  let map, mapKey, active;
  function debug(mode,zone,target,rim,x,y) {
    if (!showZones.checked || d.locked || mode==='float') {
      map?.remove();map=null;return;
    }
    const key=`${mode}:${!!d.departed}`;
    if (!map || key!==mapKey) {
      map?.remove();mapKey=key;
      const svg=(tag,attrs,parent)=>{
        const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
        for (const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
        parent?.append(el);return el;
      };
      map=svg('svg',{id:'zones',width:grid.frame.w,height:grid.frame.h},d.overlay);
      function draw(id,r,band,center) {
        const l=r.x,t=r.y,h=t+r.h,w=l+r.w;
        const a=l+band.west,b=w-band.east,c=t+band.top,f=h-band.bottom;
        const area=(side,points)=>svg('polygon',{'data-hit':`${id}-${side}`,points},map);
        area('west',`${l},${t} ${a},${c} ${a},${f} ${l},${h}`);
        area('east',`${w},${t} ${b},${c} ${b},${f} ${w},${h}`);
        area('top',`${l},${t} ${w},${t} ${b},${c} ${a},${c}`);
        area('bottom',`${l},${h} ${w},${h} ${b},${f} ${a},${f}`);
        if (center) {
          area(center,`${a},${c} ${b},${c} ${b},${f} ${a},${f}`);
          svg('text',{x:(a+b)/2,y:(c+f)/2},map).textContent=labels[center];
        }
      }
      for (const n of available.slice().reverse()) {
        const own=n===d.n;
        if (own && (!d.movingKey || !d.tab)) continue;
        const r=grid.panes[n.id], {bar}=strips.get(n);
        const header=['auto','group','stack'].includes(mode)?bar.h:0;
        if (header) svg('rect',{'data-hit':n.id+'-insert',x:r.x,y:r.y,width:r.w,height:header},map);
        if (own && !d.departed && mode==='auto') continue;
        const only=mode==='swap'?'swap':mode==='stack'||n.rect?'stack':null;
        const band=only?{west:0,east:0,top:0,bottom:0}:steer.bands(r,header,mode==='split');
        draw(n.id,box(r.x,r.y+header,r.w,r.h-header),band,only || (mode!=='split' && !own && 'stack'));
      }
      if (['auto','group','split'].includes(mode)) {
        draw('desk',grid.frame,steer.rim);
      }
      svg('circle',{r:4},map);
    }
    const winner=map.querySelector(`[data-hit="${rim?'desk':target?.id}-${zone}"]`);
    if (winner!==active) {active?.classList.remove('hit');winner?.classList.add('hit');active=winner;}
    map.lastElementChild.setAttribute('transform',`translate(${x},${y})`);
  }
  function update(e, keys=d.keys || e) {
    const mode=d.swap && !keys.shiftKey && !keys.ctrlKey && !keys.altKey && !keys.metaKey ? 'swap' : controls.action(keys);
    const x=e.clientX-b.left, sy=e.clientY-b.top;
    const scroll=viewport.scrollTop, y=sy+scroll;
    const over=x>=0 && x<grid.frame.w && sy>=0 && sy<viewport.clientHeight;
    const beside=!over && sy>=0 && sy<viewport.clientHeight && e.clientX>=0 && e.clientX<innerWidth;
    const top=sy<0 && e.clientY>=0 && e.clientX>=0 && e.clientX<=innerWidth;
    const bottom=sy>=b.height && e.clientY<innerHeight && e.clientX>=0 && e.clientX<innerWidth;
    d.modeKey=mode; d.movingKey=mode==='group'?undefined:d.key;
    const hit=over && available.find(n=>inBox(n===d.n && n.rect?strips.get(n).bar:grid.panes[n.id],x,y,n.rect?0:gap/2) && (n!==d.n || (d.movingKey && n.tabs.length>1)));
    const header=strips.get(hit);
    const inserting=header && !d.locked && ['auto','group','stack'].includes(mode) && inBox(header.bar,x,y,2);
    // A torn tab must cross its own seat before auto-splitting it. Keep
    // the target for explicit pin/arrow intent even in the departure band.
    if (d.tab && !inBox(d.r,x,y,6)) d.departed=true;
    let zone='', target=null;
    const free=!d.locked && ['auto','group','split'].includes(mode);
    // The window edge is a second catch beyond the fold/float strips. It
    // still works over a floating panel and when the rack is scrolled.
    const edge=free && steer.windowEdge(e,b);
    const rim=edge || (free && (over || beside) && steer.perimeter(x,y,grid.frame,d.rim));
    const splice=trace(x,y,over && !inserting && !rim && free && !hit?.rect);
    d.rim=rim;
    d.drop=null;
    if (rim) {
      zone=rim;d.drop=proposal('rim',null,rim);
      if (d.drop) d.percent=Math.round(d.drop.share*100);
    } else if (splice) {
      zone='splice'; d.drop=splice; d.percent=Math.round(splice.share*100);
    } else if (top) {
      zone=returning?'restore':'fold'; d.drop=proposal(zone);
    } else if (bottom || (over && mode==='float')) {
      zone='float'; d.drop=proposal('float');
    } else if (inserting) {
      zone='insert';target=hit;insert(header,hit,x);
    } else if (over) {
      target=chooseTarget(hit,x,y);
      const leaving=target===d.n && !d.departed && !d.locked && mode==='auto';
      if (target && !leaving) zone=aim(target,x,y,scroll,mode);
    }
    if (zone!=='insert') cursor.remove();
    strip.classList.toggle('armed',(zone==='fold' || zone==='restore') && !!d.drop);
    rail.classList.toggle('armed',zone==='float' && !!d.drop);
    string.hidden=!d.locked || !target;
    d.overlay.toggleAttribute('data-locked',!!d.locked);
    if (zone==='float' && d.drop) {
      const {next,s,id}=d.drop, r=next.panes[id];
      const actual=fit({...r,x:Math.round(x-Math.min(d.grabX,r.w-24)),y:Math.round(y-d.grabY)},next.frame);
      s.floats.find(n=>n.id===id).rect=next.panes[id]=actual;
    }
    Object.assign(d,{zone,target,scroll});
    const split=zone==='splice' || sides.includes(zone);
    controls.legend(d.locked?'steer':mode==='auto' && zone?zone:mode,split && d.drop ? d.percent/100 : d.ratio);
    const side=d.drop && sides.includes(zone) && thread.hidden;
    const action=(rim?'Desk · ':'') + labels[zone];
    const label = !thread.hidden ? (d.trace.seam.x ? 'Trace ↕ to splice' : 'Trace ↔ to splice') :
      !d.drop ? (rim ? 'No room at desk edge' : zone ? 'No change' : 'Release to cancel') : zone==='splice' ? `Splice · ${d.percent}%` : action +
      (side ? ` · ${d.percent}%` : target ? ` · ${names[target.active]}` : '');
    // Keep the full percentage in the accessible preview and footer. Only
    // bring it to the hand for explicit sizing, pinning or tracing a splice.
    const simple=side && !d.locked && !d.manual;
    const intent=simple ? action : label;
    if (intent!==readout.textContent) readout.textContent=intent;
    readout.hidden=(!over && !rim) || (!zone && !d.locked);
    d.preview.toggleAttribute('data-rim',!!rim);
    debug(mode,zone,target,rim,x,y);
    const cue=simple && !showZones.checked;
    d.preview.toggleAttribute('data-cue',!!cue);
    if (cue) edgeCue(zone,target,scroll,x,y);
    else {
      delete readout.dataset.edge;
      const labelY=clamp(sy+(sy<62?33:-57),10,b.height-40);
      readout.style.transform=`translate(${clamp(x,80,b.width-80)}px,${scroll+labelY}px) translateX(-50%)`;
    }
    d.offset=0;
    if (d.drop && zone!=='insert' && zone!=='fold') {
      const r=d.drop.next.panes[d.drop.id], frame=d.drop.next.frame;
      // A stack is a tab change, not a cut. Outline the recipient under the
      // pointer, not the larger slot it may inherit from a departing sibling.
      d.offset=scroll-reveal(r,frame);
      // In a scrolling rack the recipient may change scroll origin. Show
      // exactly where it will be revealed there, even at the last row.
      const goal=zone==='stack' && !d.offset ? grid.panes[target.id] : {...r,y:r.y+d.offset};
      place(d.preview,goal);
      d.preview.dataset.zone=zone;
      d.preview.toggleAttribute('data-row',zone==='splice' && !d.trace.seam.x);
      if (d.preview.firstChild.textContent!==label) d.preview.firstChild.textContent=label;
      if (!d.preview.isConnected) d.overlay.prepend(d.preview);
    } else d.preview.remove();
    d.overlay.toggleAttribute('data-compact',!!(d.tab && d.movingKey));
    project((split && showZones.checked) || zone==='swap' ? d.drop : null);
  }
  return {update, key, spin, lock, close(){strip.hidden=true;strip.classList.remove('armed');}};
};
