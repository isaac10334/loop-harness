(() => {
  'use strict';

  // Well, body, lit edge, specular. The middle of the title bar stays in shade.
  const inks = {
    fluid: ['#0c1d37', '#116583', '#26ceca', '#dbffef'],
    jello: ['#331631', '#a12859', '#ff735e', '#ffefca'],
    magnet: ['#141923', '#414659', '#e7a061', '#ffe4be'],
    reef: ['#102f32', '#26585b', '#7bb19e', '#d3f3ce'],
    mica: ['#221e37', '#534775', '#b3a2da', '#f1e4fa']
  };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const tau = 2 * Math.PI;

  // Closed chain in clockwise order. Sample the arcs too, so impulse and
  // reflected light both turn corners without seams or duplicated endpoints.
  function perimeter(w, h) {
    const nodes = [];
    const r = 18;
    const corners = [[w-r,r], [w-r,h-r], [r,h-r], [r,r]];
    for (let side = 0; side < 4; side++) {
      const [cx,cy] = corners[side];
      const angle = side * tau / 4;
      const length = (side % 2 ? h : w) - 2*r;
      const count = Math.ceil(length / 3);
      for (let i = -count; i < 10; i++) {
        const a = angle + Math.max(0,i) * tau / 40;
        const nx = -Math.sin(a), ny = Math.cos(a);
        const d = i < 0 ? i * length / count : 0;
        const x = cx - nx*r + ny*d, y = cy - ny*r - nx*d;
        nodes.push({x,y,nx,ny, z:0, v:0, pull:0, aim:0, lean:0});
      }
    }
    return nodes;
  }

  window.OrbitRim = (host, kind) => {
    if (kind === 'sand') return window.OrbitSand(host);
    const [well, body, edge, light] = inks[kind] || inks.reef;
    const gel = kind === 'jello', water = kind === 'fluid';
    const canvas = document.createElement('canvas');
    canvas.className = 'orbit-rim-art';
    canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas);
    const ctx = canvas.getContext('2d');
    const parent = host.parentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const options = {passive:true, capture:true, signal:events.signal};
    let w, h, mask, nodes = [], frame = 0, last = 0, strength = 1;
    let pointer = null, changed = false, bead = null;

    function wake() {
      if (!frame && strength && nodes.length && !document.hidden && !events.signal.aborted)
        frame = requestAnimationFrame(tick);
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = last = 0;
      pointer = bead = null;
      for (const p of nodes) p.z = p.v = p.pull = p.aim = p.lean = 0;
      wake();
    }
    function resize() {
      w = host.clientWidth;
      h = host.clientHeight;
      const scale = Math.min(devicePixelRatio, 2, Math.sqrt(1500000 / (w*h)));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      nodes = [];
      if (w < 36 || h < 36) return;
      ctx.setTransform(canvas.width / w,0,0,canvas.height / h,0,0);
      mask = new Path2D();
      mask.roundRect(0,0,w,h,18);
      if (h > 50) mask.roundRect(10,40,w-20,h-50,8);
      nodes = perimeter(w,h);
      reset();
    }
    function track(e) {
      if (!strength || reduced.matches) return;
      const box = host.getBoundingClientRect();
      const x = (e.clientX-box.left)*w/box.width, y = (e.clientY-box.top)*h/box.height;
      if (Math.min(x,w-x,y-30,h-y) > 75) return leave();
      pointer = {x,y,down:!!e.buttons};
      changed = true;
      wake();
    }
    function leave() {
      if (!pointer) return;
      pointer = null;
      changed = true;
      wake();
    }
    function kick(dx,dy) {
      if (!strength || reduced.matches || document.hidden) return;
      for (const p of nodes) {
        const normal = dx*p.nx + dy*p.ny;
        p.v = clamp(p.v - normal * .12, -4, 4);
        p.lean = clamp(p.lean - (dx*p.ny - dy*p.nx)*.05,-1,1);
      }
      wake();
    }

    // A single pendant follows the finger. Different break and join depths
    // prevent flicker at the pinch point; both events launch a travelling wake.
    function capillary(dt) {
      const active = pointer && pointer.y < 46 && pointer.x > 24 && pointer.x < w-24;
      if (!bead && !active) return false;
      bead ??= {x:pointer.x, y:5, v:0, free:false};
      const target = active ? clamp(pointer.y,5,29) : 5;
      const dx = active ? pointer.x-bead.x : 0;
      bead.x += dx*(1-Math.pow(.6,dt));
      bead.v = (bead.v + (target-bead.y)*.2*dt) * Math.pow(.62,dt);
      bead.y += bead.v*dt;
      if (bead.free ? bead.y < 19 : bead.y > 25) {
        bead.free = !bead.free;
        for (const p of nodes) {
          if (p.y === 0) p.v += (bead.free ? -2 : 2)*Math.exp(-((p.x-bead.x)**2)/200);
        }
      }
      const moving = Math.abs(dx)+Math.abs(bead.v)+Math.abs(target-bead.y) > .04;
      if (!moving && !active) bead = null;
      return moving;
    }

    // Neighbour coupling carries a wake away from the finger. Gel holds to
    // its rest shape more strongly and travels less far before recoiling.
    function step(dt) {
      let moving = water && capillary(dt);
      const n = nodes.length;
      for (let i = 0; i < n; i++) {
        const p = nodes[i];
        if (changed) {
          const dx = pointer ? pointer.x-p.x : 0, dy = pointer ? pointer.y-p.y : 0;
          const along = dx*p.ny-dy*p.nx, depth = dx*p.nx+dy*p.ny;
          const field = pointer ? Math.exp(-(dx*dx+dy*dy)/2100) : 0;
          const focus = Math.exp(-along*along/(gel ? 200 : 440));
          const reach = gel ? clamp(depth-3, 2, pointer?.down ? 28 : 17) : 5;
          p.pull = field * focus * reach;
          p.aim = field * Math.atan2(along, Math.max(2,depth));
        }
        const laplace = nodes[(i+n-1)%n].z + nodes[(i+1)%n].z - 2*p.z;
        const force = (p.pull-p.z)*(water ? .045 : .13) + laplace*(water ? .75 : .26);
        p.v = (p.v + dt*force) * Math.pow(water ? .89 : .82,dt);
        p.lean += (p.aim-p.lean)*(1-Math.pow(.68,dt));
        moving ||= Math.abs(p.v)+Math.abs(force)+Math.abs(p.lean-p.aim) > .004;
      }
      for (const p of nodes) p.z += p.v*dt;
      changed = false;
      return moving;
    }
    function tick(now) {
      frame = 0;
      if (!nodes.length || document.hidden) return;
      // Do not repaint subpixel settling at high-refresh pointer rates.
      if (last && now-last < 15 && !changed) return wake();
      let dt = last ? Math.min(3,(now-last)*.06) : 1;
      let moving = false;
      while (dt > 0) {
        moving = step(Math.min(1,dt));
        dt -= 1;
      }
      last = moving ? now : 0;
      draw();
      if (moving) wake();
    }

    function stroke(path, color, width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
    function gradient(x,y,x2,y2,...colors) {
      const g = ctx.createLinearGradient(x,y,x2,y2);
      colors.forEach((c,i) => g.addColorStop(i/(colors.length-1),c));
      return g;
    }
    function liquid() {
      const crest = new Path2D(), glint = new Path2D(), echo = new Path2D();
      nodes.forEach(({x,y,nx,ny,z},i) => {
        const a = tau*i/nodes.length;
        const swell = Math.sin(9*a)+.6*Math.sin(17*a)+.3*Math.sin(31*a);
        // Taper the long header pulls before the arc, rather than clipping
        // a stretched strand abruptly where the channel narrows.
        const room = y === 0 ? clamp((Math.min(x,w-x)-18)/32,0,1) : 0;
        const lobe = gel ? 5 * room * Math.pow(.5+.5*Math.sin(x*.058+swell),6) : 0;
        const depth = 5 + strength * (swell + z + lobe);
        const d = clamp(depth,2,8+25*room);
        if (water && y === 0) echo.lineTo(x, 36 + strength * (1.4*swell-clamp(z,-2,6)));
        crest.lineTo(x+nx*d,y+ny*d);
        const reflection = d - 2 + .85*Math.cos(12*a+z*.35);
        glint.lineTo(x+nx*reflection,y+ny*reflection);
      });
      crest.closePath();
      glint.closePath();
      ctx.fillStyle = gradient(0,0,0,30,body,well);
      ctx.fill(crest);
      stroke(crest, '#030c1d88', gel ? 9 : 6);
      stroke(crest, body, gel ? 7 : 4);
      stroke(crest, gradient(0,0,w,h,edge,body,edge,body,edge), 2);
      stroke(glint, gradient(0,0,w,h,light,body,edge,light,body,edge), gel ? 1.7 : .85);
      stroke(crest, light+'aa', .6);
      if (water) {
        stroke(echo, gradient(0,0,w,0,body+'00',body,well,body,body+'00'), 5);
        stroke(echo, gradient(0,0,w,0,edge+'00',edge,body,light,edge+'00'), .9);
        if (bead) pendant();
      }
    }
    function pendant() {
      const {x,y,free} = bead;
      const r = 6.4 * clamp((y-7)/9,0,1);
      if (!r) return;
      const drop = new Path2D();
      const neck = clamp((26-y)*.35,.6,5);
      if (!free) {
        drop.moveTo(x-15,6);
        drop.bezierCurveTo(x-neck,6,x-neck, y-5,x-r*.8,y-r*.6);
        drop.arc(x,y,r,Math.PI+.644,-.644,true);
        drop.bezierCurveTo(x+neck,y-5,x+neck,6,x+15,6);
      } else drop.arc(x,y,r,0,tau);
      const lens = ctx.createRadialGradient(x-2,y-3,0,x,y,r+2);
      lens.addColorStop(0,light);
      lens.addColorStop(.3,edge);
      lens.addColorStop(.72,body);
      lens.addColorStop(1,edge);
      ctx.fillStyle = lens;
      ctx.fill(drop);
      stroke(drop,light,1.4);
      ctx.beginPath();
      ctx.arc(x-1.8,y-2,r*.29,0,tau);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
    function texture() {
      const filings = kind === 'magnet';
      const paths = Array.from({length:5},()=>new Path2D());
      nodes.forEach(({x,y,nx,ny,z,lean},i) => {
        const grain = Math.sin(i*73.1)*.5+.5;
        const angle = strength*(lean + .15*z) + (filings ? .44*Math.sin(i*.19) : .95);
        const u = nx*Math.cos(angle)+ny*Math.sin(angle);
        const v = ny*Math.cos(angle)-nx*Math.sin(angle);
        const reach = 4+grain*4 + strength*z*(y===0 ? 3 : .45);
        const path = paths[Math.floor(grain*3.99)];
        const px = x+nx*1.5, py = y+ny*1.5;
        path.moveTo(px,py);
        path.lineTo(px+u*reach,py+v*reach);
        if (filings) {
          paths[4].moveTo(px+u*reach,py+v*reach);
          paths[4].lineTo(px+u*(reach-1),py+v*(reach-1));
        } else {
          path.lineTo(px+ny*9,py-nx*9);
          path.closePath();
        }
      });
      [body,edge+'66',body+'bb',edge+'aa',light].forEach((color,i)=>{
        if (filings) stroke(paths[i],color,1.45);
        else {ctx.fillStyle = color; ctx.fill(paths[i]);}
      });
    }
    function draw() {
      ctx.clearRect(0,0,w,h);
      ctx.save();
      ctx.clip(mask,'evenodd');
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.fillStyle = gradient(0,0,0,41,body,well,well,body);
      ctx.fillRect(0,0,w,h);
      if (water || gel) liquid();
      else if (kind !== 'reef') texture();
      else {
        const tilt = nodes[0].z + nodes[Math.floor(nodes.length/4)].z;
        stroke(mask, gradient(0,0,w,h,edge,body,well,edge), clamp(9+tilt,4,13));
      }
      if (pointer) {
        const {x,y} = pointer;
        const spot = ctx.createRadialGradient(x,y,0,x,y,80);
        spot.addColorStop(0,light+'42');
        spot.addColorStop(1,light+'00');
        ctx.fillStyle = spot;
        ctx.fillRect(x-80,y-80,160,160);
      }
      stroke(mask, gradient(0,0,w,h,light,edge,body,well), 2);
      ctx.restore();
    }

    // Keep the last layer stretched during continuous divider motion. Rebuild
    // backing stores only when the pointer settles, never the content itself.
    let resizeTimer;
    const observer = new ResizeObserver(()=>{
      clearTimeout(resizeTimer);
      if(!nodes.length) resize();
      else resizeTimer=setTimeout(resize,70);
    });
    canvas.addEventListener('contextrestored',resize,options);
    observer.observe(host);
    for (const event of ['pointermove','pointerdown','pointerup']) parent.addEventListener(event,track,options);
    for (const event of ['pointerleave','pointercancel']) parent.addEventListener(event,leave,{...options,capture:false});
    reduced.addEventListener('change',reset,options);
    document.addEventListener('visibilitychange',reset,options);
    return {
      set(value) {
        strength = clamp(value,0,1);
        canvas.style.opacity = strength;
        if (strength) wake();
        else reset();
      },
      kick,
      destroy() {
        events.abort();
        clearTimeout(resizeTimer);
        observer.disconnect();
        cancelAnimationFrame(frame);
        nodes = [];
        canvas.remove();
      }
    };
  };
})();
