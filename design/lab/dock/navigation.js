// Transient pointer intent. Layout proposals never mutate the current session.
window.dockNavigation = function (d, { state, groups, grid, propose, restore, viewport, place, box, moving, fit, reveal }) {
  const controls = window.dragControls;
  const wheel = window.steer;
  const overlay = d.overlay;
  const b = d.bounds;
  const size = wheel.size(b.width, b.height);
  const directions = { ArrowLeft:'west', ArrowRight:'east', ArrowDown:'bottom', ArrowUp:'top' };
  const sides = Object.values(directions);
  const labels = { west:'Split left', east:'Split right', top:'Split above', bottom:'Split below', stack:'Stack', float:'Float', restore:'Dock', swap:'Swap' };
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
    return [n,{track,stops}];
  }));
  const cursor = document.createElement('i'); cursor.id='tab-slot';
  d.compass = wheel.create(); d.compass.hidden = true;
  overlay.append(d.compass);
  d.ratio = controls.ratio();
  strip.hidden = false;
  strip.innerHTML = icon(returning?'dock':'fold') + (returning?'Return to dock':'Fold to shelf');
  const cache = new Map();
  function proposal(zone, target, slot) {
    const token = [d.movingKey,zone,target?.id,slot,d.ratio].join(':');
    if (!cache.has(token)) cache.set(token, zone==='restore' ? restore(d.n) : propose(d.n.id,d.movingKey,target?.id,zone,slot,d.ratio));
    return cache.get(token);
  }
  function lock() {
    if (d.locked) { d.locked=null; d.side=null; }
    else if (d.target) d.locked={target:d.target, x:d.event.clientX-b.left, y:d.event.clientY-b.top};
  }
  function key(e) {
    d.keys=e;
    if (e.type==='keydown' && !e.repeat) {
      if (e.code==='Space') lock();
      if (directions[e.key] && d.target) {
        d.locked ||= {target:d.target,x:d.cx-b.left,y:d.cy-b.top};
        d.pinX=d.event.clientX;d.pinY=d.event.clientY;
        d.side = directions[e.key];
      }
      if (['1','2','3'].includes(e.key)) d.ratio = [.33,.5,.67][Number(e.key)-1];
    }
    update(d.event,e);
  }
  function spin(delta) {
    d.ratio = Math.round(clamp(d.ratio - Math.sign(delta)*.05,.2,.8)*100)/100;
    update(d.event);
  }
  function insert(track,stops,hit,x) {
    let slot=0;
    while (slot+1<stops.length && x>=(stops[slot]+stops[slot+1])/2) slot++;
    d.drop=proposal('insert',hit,slot);
    if (d.drop) {
      place(cursor,box(clamp(stops[slot],track.x,track.x+track.w)-1.5,track.y+5,3,track.h-10));
      if (!cursor.isConnected) overlay.append(cursor);
    } else cursor.remove();
  }
  function chooseTarget(hit,x,y) {
    if (d.locked) return d.locked.target;
    const from=d.target;
    const target = from && !hit?.rect && inBox(grid.panes[from.id],x,y,from.rect?4:14) ? from : hit;
    return target===d.n && (d.movingKey==null || d.n.tabs.length===1 || d.n.rect || y<d.r.y+42) ? null : target;
  }
  function steerInto(target,x,y,scroll,mode) {
    const r=grid.panes[target.id];
    const anchor=d.locked || {x:r.x+r.w/2,y:r.y+r.h/2-scroll};
    const radius=size/2;
    const cx=clamp(anchor.x,radius,b.width-radius), cy=clamp(anchor.y,radius,b.height-radius);
    d.cx=cx+b.left; d.cy=cy+b.top;
    place(d.compass,box(cx-radius,cy-radius+scroll,size,size));
    const dx=x-cx, dy=y-cy-scroll;
    let zone = d.side || wheel.pick(dx,dy,target===d.target?d.zone:null,r,size);
    if (mode==='split' && zone==='stack') zone=sides.includes(d.zone)?d.zone:(dx<0?'west':'east');
    if (mode==='stack' || target.rect) zone='stack';
    if (mode==='swap') zone='swap';
    const options = {};
    for (const z of [...sides,'stack']) options[z]=proposal(z,target);
    if (zone==='swap') options.swap=proposal('swap',target);
    d.drop=options[zone];
    const result=d.drop?.next.panes;
    const axis=['west','east'].includes(zone)?'w':'h';
    const ratio = result && sides.includes(zone) ? result[d.drop.id][axis]/(result[d.drop.id][axis]+result[target.id][axis]) : d.ratio;
    wheel.paint(d.compass,{zone,options,ratio,locked:!!d.locked});
    d.percent=Math.round(ratio*100);
    return zone;
  }
  function update(e, keys=d.keys || e) {
    const mode=controls.action(keys), x=e.clientX-b.left, sy=e.clientY-b.top;
    const scroll=viewport.scrollTop, y=sy+scroll;
    const over=x>=0 && x<b.width && sy>=0 && sy<b.height;
    const top=sy<0 && e.clientY>=0 && e.clientX>=0 && e.clientX<=innerWidth;
    const bottom=sy>=b.height && e.clientY<innerHeight && e.clientX>=0 && e.clientX<innerWidth;
    if (mode!==d.modeKey) {
      d.modeKey=mode; d.movingKey=mode==='group'?undefined:d.key;
      moving(d);
    }
    const hit=over && available.find(n=>inBox(n===d.n && n.rect?strips.get(n).track:grid.panes[n.id],x,y) && (n!==d.n || (d.movingKey && n.tabs.length>1)));
    const header=strips.get(hit);
    let zone='', target=null;
    d.drop=null;
    if (top) {
      zone=returning?'restore':'fold'; d.drop=proposal(zone);
    } else if (bottom || (over && mode==='float')) {
      zone='float'; d.drop=proposal('float');
    } else if (over && !d.locked && ['auto','group'].includes(mode) && header && inBox(header.track,x,y) && y>=header.track.y+5) {
      zone='insert';insert(header.track,header.stops,hit,x);
    } else if (over) {
      target=chooseTarget(hit,x,y);
      if (target) zone=steerInto(target,x,y,scroll,mode);
    }
    if (zone!=='insert') cursor.remove();
    d.compass.hidden=!target;
    strip.classList.toggle('armed',top && !!d.drop);
    rail.classList.toggle('armed',zone==='float' && !!d.drop);
    // Alt placement follows the pointer instead of opening at the source. Reuse the
    // proposed tree, but move only its prospective window, never a live pane.
    let placed=false;
    if (zone==='float' && d.drop) {
      const {next,s,id}=d.drop, r=next.panes[id];
      const actual=fit({...r,x:Math.round(x-r.w/2),y:Math.round(y-21)},next.frame);
      placed=r.x!==actual.x || r.y!==actual.y;
      if (placed) s.floats.find(n=>n.id===id).rect=next.panes[id]=actual;
    }
    const changed = placed || d.zone!==zone || d.target!==target || d.scroll!==scroll || d.lastRatio!==d.ratio || d.lastMode!==mode || d.lastLock!==d.locked;
    Object.assign(d,{zone,target,scroll,lastRatio:d.ratio,lastMode:mode,lastLock:d.locked});
    controls.legend(d.locked?'steer':mode==='auto' && zone?zone:mode,d.ratio);
    if (!changed) return;
    if (d.drop && zone!=='insert' && zone!=='fold') {
      const r=d.drop.next.panes[d.drop.id], frame=d.drop.next.frame;
      const offset=scroll-reveal(r,frame);
      place(d.preview,{...r,y:r.y+offset});
      d.preview.dataset.zone=zone;
      d.preview.firstChild.textContent=labels[zone]+(sides.includes(zone)?` · ${d.percent}%`:'');
      if (!d.preview.isConnected) overlay.prepend(d.preview);
    } else d.preview.remove();
    window.dockPaint?.();
  }
  return {update, key, spin, lock, close(){strip.hidden=true;strip.classList.remove('armed');}};
};
