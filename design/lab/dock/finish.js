(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('alloy'), root = document.documentElement, viewport = document.querySelector('main');
  const menu = $('finish-shelf'), picker = $('finish'), depth = $('depth');
  const looks = [...$('surfaces').children];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const uniforms = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  const style = { liquid:-1, ember:0, lattice:1, opal:2, ink:3 };
  const cue = { stack:[.27,1,.79], float:[.36,.86,1], restore:[.38,1,.78], swap:[1,.77,.39] };
  const plate = document.createElement('div');
  plate.id = 'optic-back';
  plate.hidden = true;
  canvas.before(plate);
  const film = document.createElement('canvas');
  film.id = 'glass-film';
  film.setAttribute('aria-hidden','true');
  canvas.after(film);
  let frame, dirty = true, last = 0, pointer, scene, disposed = false;
  const gpu = {};

  // Liquid Layout normally paints an opaque grid behind its cards. Expose
  // only chrome and target lenses; keep the instruments pixel-for-pixel clear.
  function aperture(rect, covers) {
    const [x,y,w,h] = rect;
    if (w <= 0 || h <= 0) return '';
    for (let i=0;i<covers.length;i++) {
      const [cx,cy,cw,ch] = covers[i];
      const l=Math.max(x,cx), r=Math.min(x+w,cx+cw), t=Math.max(y,cy), b=Math.min(y+h,cy+ch);
      if (l>=r || t>=b) continue;
      const rest = covers.slice(i+1);
      return [[x,y,w,t-y],[x,b,w,y+h-b],[x,t,l-x,b-t],[r,t,x+w-r,b-t]].map(piece=>aperture(piece,rest)).join('');
    }
    return `M${x} ${y}h${w}v${h}h${-w}Z`;
  }
  function bounds(el) {
    const r = el.getBoundingClientRect();
    return [r.left,r.top,r.width,r.height];
  }
  // A measured sample implements the exact card interface of makeGlass().
  // No temporary elements, layout writes or second read of moving targets.
  function lens([left,top,width,height], hue, selected=false) {
    const rect = {left,top,width,height};
    return {
      dataset:{hue}, selected, active:selected,
      classList:{contains:()=>false},
      getBoundingClientRect:()=>rect,
      getAttribute(name) { return name==='aria-pressed' && this.active ? 'true' : null; },
    };
  }
  function measure() {
    const panels = [...viewport.querySelectorAll('.panel')].sort((a,b)=>(+a.style.zIndex||0)-(+b.style.zIndex||0));
    const clip = uniforms[2] = bounds(viewport);
    clip[2] = viewport.clientWidth;
    clip[3] = viewport.clientHeight;
    const boxes = panels.map(bounds);
    const preview = $('preview'), wheel = $('compass');
    const guide = preview && !preview.hidden ? bounds(preview) : [0,0,0,0];
    uniforms[3] = guide;
    const bar = panels[0]?.querySelector('.bar')?.offsetHeight || 40;
    const flags = uniforms[4] = [panels.length,-1,bar,0];
    const cards = [];
    let path = '', mask = '', wheelBox;
    boxes.forEach(([x,y,w,h],i) => {
      uniforms[i+5] = boxes[i];
      if (y+bar < clip[1] || y > clip[1]+clip[3]) return;
      const header = [x+1,y+1,w-2,bar];
      path += aperture(header,boxes.slice(i+1));
      cards.push(lens(header,.49+.035*(i%5),panels[i].classList.contains('floating')));
    });
    uniforms[11] = [0,0,0,0];
    uniforms[15] = [...(cue[preview?.dataset.zone] || (root.dataset.finish==='ember' ? [1,.54,.21] : [.47,.79,1])),0];
    if (wheel && !wheel.hidden) {
      const [x,y,w,h] = wheelBox = bounds(wheel);
      const cx=x+w/2,cy=y+h/2,r=w/2;
      mask=`radial-gradient(circle at ${cx-guide[0]}px ${cy-guide[1]}px, transparent ${r-1}px, black ${r+2}px)`;
      uniforms[11] = [cx,cy,r*.97,Math.max(1,r*.25)];
      if (w && h) path += `M${cx-r} ${cy}a${r} ${r} 0 1 1 ${w} 0a${r} ${r} 0 1 1 ${-w} 0Z`;
      for (const face of wheel.querySelectorAll('[data-zone] .steer-face')) {
        const zone = face.closest('[data-zone]');
        const rect = bounds(face);
        if (!rect[2] || zone.classList.contains('disabled') || flags[3]===5) continue;
        const j=flags[3]++, lit=zone.classList.contains('lit');
        if (lit) flags[1]=j;
        const xy=uniforms[12+(j>>1)], k=(j%2)*2;
        xy[k]=rect[0]+rect[2]/2; xy[k+1]=rect[1]+rect[3]/2;
        cards.push(lens(rect,lit ? .46 : .61,lit));
      }
    }
    dirty = !reduced.matches && panels.some(panel => panel.getAnimations().length);
    if (dirty) request();
    return { cards, path, clip, wheelBox, preview, mask };
  }
  function draw(now) {
    frame = 0;
    if (disposed || document.hidden) return;
    if (root.dataset.renderer!=='gpu' || !depth.valueAsNumber) {
      plate.hidden=true;
      if ($('preview')) $('preview').style.maskImage='';
      return;
    }
    const changed = dirty;
    if (changed) scene = measure();
    const {cards,path,clip,wheelBox,preview,mask} = scene;
    const key = reduced.matches ? null : pointer;
    const intensity = depth.valueAsNumber;
    const material = root.dataset.finish;
    uniforms[0] = [innerWidth,innerHeight,style[material],intensity/70];
    uniforms[1] = [key?.x ?? innerWidth*.62,key?.y ?? 165,0,0];
    if (material==='liquid') {
      for (const card of cards) {
        const r=card.getBoundingClientRect();
        card.active = card.selected || !!(key && key.x>=r.left && key.x<=r.left+r.width && key.y>=r.top-5 && key.y<=r.top+r.height+5);
      }
      const t=intensity/100;
      gpu.liquid.draw(cards,key,{intensity,merge:2+14*t,refraction:6+33*t,dispersion:4+41*t,bloom:14+123*t*t},Math.min(.05,(now-last)/1000),reduced.matches);
    }
    gpu.coating?.draw(uniforms);
    if (changed) {
      if (material==='liquid') {
        const [x,y,w,h]=clip;
        film.style.clipPath = path ? `path("${path}")` : 'inset(100%)';
        film.style.clip = `rect(${y}px,${x+w}px,${y+h}px,${x}px)`;
      }
      plate.hidden = !wheelBox;
      if (wheelBox) {
        const [x,y,w,h] = wheelBox;
        Object.assign(plate.style,{transform:`translate(${x}px,${y}px)`,width:`${w}px`,height:`${h}px`});
      }
      if (preview) preview.style.maskImage=mask;
    }
    last = now;
  }
  function request() { if (!frame && !disposed && !document.hidden) frame = requestAnimationFrame(draw); }
  window.dockPaint = () => { dirty = true; request(); };
  viewport.addEventListener('focusin', window.dockPaint);
  viewport.addEventListener('scroll', window.dockPaint, {passive:true});
  document.addEventListener('visibilitychange', window.dockPaint);
  function clear() {
    if (!pointer) return;
    pointer = null;
    request();
  }
  window.addEventListener('blur',clear);
  document.addEventListener('pointerleave',clear);
  document.addEventListener('pointercancel',clear);
  reduced.addEventListener('change',clear);
  document.addEventListener('pointermove', e => {
    if (reduced.matches || !depth.valueAsNumber || root.dataset.renderer!=='gpu') return;
    if (!viewport.contains(e.target) && !e.buttons) return clear();
    pointer = {x:e.clientX,y:e.clientY};
    request();
  },{passive:true});

  function placeMenu() {
    const r = picker.getBoundingClientRect();
    menu.style.top = `${r.bottom+7}px`;
    menu.style.left = `${Math.max(8,Math.min(innerWidth-320,r.left-68))}px`;
  }
  menu.addEventListener('beforetoggle', placeMenu);
  window.addEventListener('resize', placeMenu);
  function status() {
    const liquid = root.dataset.finish==='liquid';
    const selected = liquid ? gpu.liquid : gpu.coating;
    const active = !!selected && depth.valueAsNumber>0;
    root.dataset.renderer = selected ? 'gpu' : selected===null ? 'fallback' : 'loading';
    $('renderer').value = $('gpu-status').textContent = selected ? 'vgpu / WebGPU' : selected===null ? 'CSS fallback' : 'Starting…';
    depth.disabled = selected===null;
    root.toggleAttribute('data-flat',!active);
    canvas.toggleAttribute('data-ready',active && !!gpu.coating);
    film.toggleAttribute('data-ready',active && liquid);
    film.style.opacity = Math.sqrt(depth.valueAsNumber/100);
    window.dockPaint();
  }
  function choose(button) {
    const name = button.textContent.trim();
    root.dataset.finish = button.dataset.material;
    picker.querySelector('i').dataset.look = root.dataset.finish;
    picker.querySelector('span').textContent = name;
    picker.title = `Panel material: ${name}`;
    looks.forEach(b => b.setAttribute('aria-pressed', b === button));
    status();
  }
  looks.forEach(button => button.onclick = () => choose(button));
  choose(looks.find(button => button.dataset.material===location.hash.slice(1)) || looks[0]);
  depth.oninput = () => { $('intensity-value').value = depth.value+'%'; status(); };

  async function start(name,init) {
    function fail(error) {
      if (disposed) return;
      if (error) console.warn('Dock material unavailable:',error);
      gpu[name] = null;
      status();
    }
    if (!navigator.gpu || !init) return fail();
    try {
      const renderer = await init(fail);
      if (disposed || gpu[name]===null) return renderer?.dispose();
      gpu[name] = renderer;
      status();
    } catch(error) { fail(error); }
  }
  start('coating', window.createFinish && (onError => window.createFinish(canvas,dockCoating,{onError,onResize:window.dockPaint})));
  start('liquid', window.makeGlass && (fail => window.makeGlass(film,fail)));
  window.addEventListener('pagehide',event=>{
    if (event.persisted) return;
    disposed=true;
    cancelAnimationFrame(frame);
    gpu.liquid?.dispose();
    gpu.coating?.dispose();
  });
})();
