(() => {
  const recipes = {
    enamel: { name: 'Fire enamel', control: 'Crackle', start: 58 },
    sail: { name: 'Sailcloth', control: 'Tension', start: 40 },
    copper: { name: 'Verdigris', control: 'Oxidation', start: 65 },
  };
  const stops = [ ['original', 'Original', 5], ['amber', 'Amber', 9], ['glacier', 'Glacier', 10] ];
  const vert = `#version 300 es
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(p * 2. - 1., 0., 1.);
    }`;
  const frag = `#version 300 es
    precision highp float;
    uniform vec2 size, scale, spot;
    uniform vec4 wheel, key, pod, track, screenBox;
    uniform float angle, amount, lift, press;
    uniform int finish;
    out vec4 colour;

    vec2 hash(vec2 p) {
      vec3 h = fract(p.xyx * vec3(.1031,.1030,.0973));
      h += dot(h, h.yzx+33.33);
      return fract((h.xx+h.yz)*h.zy);
    }
    float cloud(vec2 p) {
      vec2 i=floor(p), t=fract(p); t=t*t*(3.-2.*t);
      return mix(mix(hash(i).x,hash(i+vec2(1,0)).x,t.x),
                 mix(hash(i+vec2(0,1)).x,hash(i+1.).x,t.x),t.y);
    }
    // Distance to the two closest hammer strikes, plus the slope within one strike.
    vec3 cell(vec2 p) {
      vec2 n=floor(p), f=fract(p), delta=vec2(0.);
      float first=9., second=9.;
      for (int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) {
        vec2 o=vec2(i,j), v=f-o-.1-.8*hash(n+o);
        float d=dot(v,v);
        if(d<first) { second=first; first=d; delta=v; }
        else second=min(second,d);
      }
      return vec3(delta,sqrt(second)-sqrt(first));
    }
    float box(vec2 p, vec4 rect, float r) {
      vec2 d=abs(p-rect.xy)-rect.zw+r;
      return length(max(d,0.))+min(0.,max(d.x,d.y))-r;
    }
    float bell(float x, float w) { float t=x/w; return exp(-t*t); }
    float coat(vec3 n, vec3 h, float exponent) { return pow(max(dot(n,h),0.),exponent); }
    vec3 shade(vec2 p, vec2 uv, float depth, float roundness, float prominence, vec2 slope) {
      float grit=hash(floor(uv*1.6)).x;
      float shadeNoise=cloud(uv*.072);
      float rim=bell(depth-1.6,1.25), side=bell(depth,3.2);
      float flute=0.;
      if (roundness>0.) {
        float phase=atan(uv.y,uv.x)*roundness;
        flute=cos(phase)*bell(depth-4.,2.7);
        slope+=.34*flute*vec2(-slope.y,slope.x);
      }
      vec3 light=normalize(vec3(sin(angle),-cos(angle),.91));
      vec3 local=normalize(vec3(spot-p,146.));
      float reach=bell(length(spot-p),170.);
      vec3 h=normalize(light+vec3(0,0,1)), h2=normalize(local+vec3(0,0,1));
      vec2 bulge=uv*prominence;
      vec2 tilt=roundness==42. ? lift*vec2(-.18,-.21) : vec2(0.);
      vec3 n=vec3(slope*(1.24*bell(depth,6.)+.08)+bulge+tilt,1.);
      vec3 base, shine;
      float diffuse;
      if(finish==0) {
        // Glaze crazing lives beneath a continuous polished coat.
        vec2 warp=vec2(shadeNoise,cloud(uv*.083+8.))-.5;
        vec3 chip=cell((uv+3.*warp)*.039);
        float fissure=1.-smoothstep(.003,.041,chip.z);
        float metal=step(.955,grit)*(.3+.7*shadeNoise);
        n=normalize(n+vec3(warp*.074+.013*(grit-.5),0.));
        diffuse=max(dot(n,light),0.);
        base=mix(vec3(.48,.065,.032),vec3(1.,.34,.087),.62+.24*shadeNoise-.55*amount*fissure);
        base*=.59+.56*diffuse+.11*reach+.055*grit;
        base+=vec3(.39,.23,.06)*metal*(.38+.62*reach);
        vec3 reflection=reflect(vec3(0,0,-1),n);
        float softbox=bell(dot(reflection.xy-light.xy,vec2(.86,.51))-.12,.14);
        shine=vec3(1.,.91,.76)*(.54*coat(n,h,68.)+.63*coat(n,h2,90.)*reach
                +.12*softbox+.22*rim+.072*bell(depth-7.,1.));
      } else if(finish==1) {
        // A bias-cut two-over-two twill. Pulling the shuttle gathers the cloth.
        vec2 nearPod=p-pod.xy;
        float tension=(1.-amount)*(.35+lift*bell(length(nearPod),135.));
        float fold=sin(.087*nearPod.x+.018*nearPod.y+.8*sin(nearPod.y*.058));
        vec2 loom=mat2(.966,.259,-.259,.966)*uv;
        loom+=tension*vec2(4.*fold,2.*sin(loom.x*.048));
        vec2 fibre=loom/3.1, thread=fract(fibre)-.5;
        float warp=step(2.,mod(floor(fibre.x)+floor(fibre.y),4.));
        float yarn=mix(thread.x,thread.y,warp);
        vec2 grid=abs(fract(loom/28.)-.5)*28.;
        float cord=bell(min(grid.x,grid.y),.98);
        float stitches=bell(depth-7.,.89)*smoothstep(-.1,.4,sin((uv.x+uv.y)*.81));
        n=normalize(n+vec3(.85*yarn*vec2(1.-warp,warp)+vec2(tension*fold*.36,.08*grit),0.));
        diffuse=max(dot(n,light),0.);
        base=mix(vec3(.135,.19,.36),vec3(.39,.51,.83),.29*warp+.29*shadeNoise+.33*cord+.11*grit);
        base*=(.6+.62*diffuse+.17*reach+.11*tension*fold)*(1.1-.60*abs(yarn));
        float fibreLight=mix(abs(light.y),abs(light.x),warp);
        shine=vec3(.44,.6,.96)*(.15*fibreLight*coat(n,h,9.)+.095*reach+.045*grit+.12*rim)
              +vec3(.98,.79,.52)*stitches*.78;
      } else {
        vec3 dent=cell(uv*.078+.055*shadeNoise);
        float corrosion=.42*cloud(uv*.021)+.32*shadeNoise+.17*cloud(uv*.29)+.09*grit;
        float patina=smoothstep(.45,.58,corrosion+.65*(amount-.5)-.35*side-.14*bell(dent.z,.07));
        vec2 slopeInDent=-dent.xy*(.43-.29*patina);
        n=normalize(n+vec3(slopeInDent+.18*(hash(floor(uv))-.5),0.));
        diffuse=max(dot(n,light),0.);
        vec3 copper=vec3(.83,.45,.245)*(.39+.67*diffuse+.19*grit);
        vec3 oxide=mix(vec3(.026,.19,.16),vec3(.29,.76,.63),shadeNoise*.75+.3*grit);
        base=mix(copper,oxide*(.59+.52*diffuse),patina);
        shine=vec3(1.,.78,.55)*(.52*coat(n,h,22.)+.55*reach*coat(n,h2,29.)+.31*rim)
              *(1.-patina*.84)+vec3(.09,.13,.11)*reach;
      }
      float fresnel=pow(1.-clamp(n.z,0.,1.),3.);
      return (base+shine+fresnel*.41)*(1.-.43*side+.17*flute);
    }
    void main() {
      vec2 p=gl_FragCoord.xy/scale;
      p.y=size.y-p.y;
      float knob=length(p-wheel.xy)-wheel.z;
      float token=length(p-pod.xy)-pod.z;
      float cap=box(p,key,12.);
      float body=box(p,vec4(size*.5,size*.5),21.);
      float rail=box(p,track,track.w);
      float glass=box(p,screenBox,12.);
      float d=body;
      vec2 uv=p-size*.5;
      float ribs=0., curve=.00031;
      bool dial=knob<=0., button=cap<=0., badge=token<=0.;
      if(dial) {
        d=knob; ribs=66.; curve=.005;
        uv=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*(p-wheel.xy);
      } else if(button) {
        d=cap; uv=p-key.xy; curve=.002;
      } else if(badge) {
        d=token; uv=p-pod.xy; curve=.008; ribs=42.;
      }
      vec2 grad=vec2(dFdx(d),-dFdy(d))*scale;
      vec3 c=shade(p,uv,-d,ribs,curve,grad);
      if(dial||badge||button) {
        c*=1.-.32*press*float(button);
        c=mix(c,vec3(.08,.084,.066),.29*bell(d+9.,.83));
      } else {
        c*=1.-.52*bell(glass,6.)-.14*bell(glass-9.,2.);
        c*=1.-.38*bell(rail,3.);
        if(rail<0.) {
          float x=abs(p.x-track.x);
          float pitch=track.z*2./3.;
          float seat=length(vec2(min(x,abs(x-pitch)),p.y-track.y));
          c=vec3(.071,.114,.126)+.036*hash(floor(p)).x+.09*bell(rail+2.,1.);
          float contact=lift*step(abs(p.x-pod.x),pitch*.5);
          vec3 metal=finish==2 ? vec3(.43,.96,.81) : vec3(1.,.72,.33);
          c+=vec3(.27,.24,.175)*bell(seat-track.w*.77,1.4);
          c+=metal*contact*(.64*bell(seat-track.w*.77,2.)+.13*bell(seat,track.w));
          c*=1.-.64*bell(p.y-track.y,4.);
          c+=vec3(.23,.207,.15)*bell(p.y-track.y-4.,.72);
        }
        float shadow=length(p-pod.xy-vec2(1.,4.+lift*6.))-pod.z;
        c*=1.-.71*exp(-max(shadow,0.)/(5.+lift*5.));
        c*=1.-.83*exp(-max(knob-3.,0.)/6.);
        c*=1.-.74*exp(-max(cap-2.+press*2.,0.)/4.);
        c+=vec3(.24,.21,.16)*(bell(knob-4.,.93)+bell(cap-3.,.8));
      }
      colour=vec4(c,1.);
    }`;

  function renderer(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('Proof camera shader unavailable', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    const locations = new Map();
    function uniform(name) {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name);
    }
    return {
      draw({ width, height }, boxes, recipe, parameters, light) {
        const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(1100000 / (width * height)));
        const w = Math.round(width * ratio), h = Math.round(height * ratio);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }
        gl.uniform2f(uniform('size'), width, height);
        gl.uniform2f(uniform('scale'), w / width, h / height);
        gl.uniform2fv(uniform('spot'), light);
        gl.uniform1i(uniform('finish'), Object.keys(recipes).indexOf(recipe));
        for (const [id, box] of Object.entries(boxes)) gl.uniform4fv(uniform(id), box);
        for (const [id, value] of Object.entries(parameters)) gl.uniform1f(uniform(id), value);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      destroy() {
        gl.useProgram(null);
        gl.deleteProgram(program);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
  }

  window.Orbit.register('materials', (root, O) => {
    const state = O.state.local.materials ??= {
      finish: 'enamel', levels: Object.fromEntries(Object.entries(recipes).map(([k, r]) => [k, r.start])),
      stop: 1, split: false, angle: -40, gpu: true,
    };
    root.innerHTML = `
      <div class="mt-bench">
        <div class="mt-top">
          <div class="mt-samples" role="group" aria-label="Camera finish">
            ${Object.entries(recipes).map(([id, recipe]) => `<button data-coat="${id}"><i></i>${recipe.name}</button>`).join('')}
          </div>
          <label class="mt-agent">Agent<select aria-label="Agent for proof camera"></select></label>
        </div>
        <div class="mt-camera">
          <canvas class="mt-film" aria-hidden="true"></canvas>
          <div class="mt-window">
            <div class="mt-proof"></div>
            <div class="mt-result" aria-live="polite"></div>
          </div>
          <div class="mt-rail">
            <div class="mt-track"></div>
            ${stops.map(([, name], i) => `<button data-seat="${i}"><span>${name}</span></button>`).join('')}
            <div class="mt-puck" aria-hidden="true"></div>
          </div>
          <div class="mt-tools">
            <label class="mt-lamp">
              <span class="mt-scale"><span class="mt-dial"></span><input type="range" min="-150" max="150" step="5" aria-label="Light angle"></span>
              <span class="mt-label">Light <output></output></span>
            </label>
            <button class="mt-compare"><span>Split view</span></button>
            <label class="mt-recipe"><span><b></b> <output></output></span><input type="range" min="0" max="100"></label>
          </div>
        </div>
        <div class="mt-foot">
          <span>Drag the agent or choose a dock to inspect a route.</span>
          <button class="mt-engine" aria-label="Use WebGL 2 lighting"></button>
        </div>
      </div>`;
    const $ = q => root.querySelector(q);
    const camera = $('.mt-camera'), canvas = $('.mt-film'), puck = $('.mt-puck');
    const track = $('.mt-track'), lamp = $('.mt-lamp input'), level = $('.mt-recipe input');
    const key = $('.mt-compare'), engine = $('.mt-engine'), select = $('.mt-agent select');
    const samples = [...root.querySelectorAll('[data-coat]')];
    const seats = [...root.querySelectorAll('[data-seat]')];
    const nodes = { wheel: $('.mt-dial'), key, track, pod: puck, screenBox: $('.mt-window') };
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let gpu, frame = 0, light, drag, candidate, knownPeople, disposed = false;
    const listeners = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: listeners.signal });

    function draw() {
      frame = 0;
      if (!gpu || !state.gpu || disposed) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const boxes = {};
      for (const [id, node] of Object.entries(nodes)) {
        const r = node.getBoundingClientRect();
        boxes[id] = [r.left - rect.left + r.width / 2, r.top - rect.top + r.height / 2, r.width / 2, r.height / 2];
      }
      gpu.draw(rect, boxes, state.finish, {
        amount: state.levels[state.finish] / 100, angle: state.angle * Math.PI / 180,
        lift: drag && !reduce.matches ? 1 : 0, press: state.split && state.stop ? 1 : 0,
      }, light ?? [rect.width * .27, rect.height * .19]);
      camera.classList.add('mt-lit');
    }
    function dirty() {
      if (!disposed && gpu && state.gpu && !frame) frame = requestAnimationFrame(draw);
    }
    function engineState() {
      const active = Boolean(gpu && state.gpu);
      engine.disabled = !gpu;
      engine.setAttribute('aria-pressed', active);
      engine.textContent = active ? 'WebGL 2' : 'CSS finish';
      if (!active) camera.classList.remove('mt-lit');
      dirty();
    }
    function attach() {
      gpu = renderer(canvas);
      engineState();
    }
    on(canvas, 'webglcontextlost', event => {
      event.preventDefault();
      gpu = null;
      engineState();
    });
    on(canvas, 'webglcontextrestored', attach);
    on(engine, 'click', () => { state.gpu = !state.gpu; engineState(); });
    on(camera, 'pointermove', e => {
      if (reduce.matches || e.pointerType === 'touch' || !gpu || !state.gpu) return;
      const r = canvas.getBoundingClientRect();
      light = [e.clientX - r.left, e.clientY - r.top];
      dirty();
    });
    on(camera, 'pointerleave', () => { light = null; dirty(); });
    on(reduce, 'change', () => { light = null; dirty(); });

    function finish() {
      const recipe = recipes[state.finish];
      camera.dataset.finish = state.finish;
      samples.forEach(el => el.setAttribute('aria-pressed', el.dataset.coat === state.finish));
      level.value = state.levels[state.finish];
      level.setAttribute('aria-label', recipe.control);
      $('.mt-recipe b').textContent = recipe.control;
      $('.mt-recipe output').textContent = level.value + '%';
      camera.style.setProperty('--mt-density', level.value / 100);
      lamp.value = state.angle;
      $('.mt-lamp output').textContent = `${state.angle}°`;
      lamp.setAttribute('aria-valuetext', `${state.angle} degrees`);
      camera.style.setProperty('--mt-angle', `${state.angle}deg`);
      dirty();
    }
    samples.forEach(el => on(el, 'click', () => { state.finish = el.dataset.coat; finish(); }));
    on(level, 'input', () => { state.levels[state.finish] = +level.value; finish(); });
    on(lamp, 'input', () => { state.angle = +lamp.value; finish(); });
    // Pointer turns follow the bezel; without a pointer the native range still owns keys.
    function turn(e) {
      const r = lamp.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      if (Math.hypot(x, y) < 8) return;
      const next = Math.atan2(x, -y) * 180 / Math.PI;
      if (Math.abs(next) > 150 && Math.abs(next - state.angle) > 260) return;
      state.angle = Math.max(-150, Math.min(150, Math.round(next / 5) * 5));
      finish();
    }
    on(lamp, 'pointerdown', e => {
      if (e.button || !e.isPrimary) return;
      e.preventDefault(); lamp.focus({ preventScroll: true });
      lamp.setPointerCapture(e.pointerId); turn(e);
    });
    on(lamp, 'pointermove', e => { if (lamp.hasPointerCapture(e.pointerId)) turn(e); });

    function dock(i) {
      state.stop = i;
      const [variant, title, count] = stops[i];
      const split = state.split && i !== 0;
      const proof = $('.mt-proof');
      proof.innerHTML = `<div>${O.scene(variant)}</div>` + (split ? `<div class="mt-before">${O.scene('original')}</div>` : '');
      $('.mt-result').innerHTML = `<b>${split ? 'Original / ' : ''}${title}</b><span><em>Preview: </em>${split ? '5 vs ' : ''}${count}/12 found tower</span>`;
      $('.mt-result em').hidden = O.state.step >= 9;
      key.disabled = !i;
      key.setAttribute('aria-pressed', split);
      seats.forEach((el, index) => el.setAttribute('aria-pressed', i === index));
      puck.style.left = (i + .5) * 100 / 3 + '%';
      dirty();
    }
    seats.forEach((el, i) => on(el, 'click', () => dock(i)));
    on(key, 'click', () => { state.split = !state.split; dock(state.stop); });
    const rail = $('.mt-rail');
    on(rail, 'pointerdown', e => {
      if (e.button || !e.isPrimary || drag || e.target.closest('button') !== seats[state.stop]) return;
      drag = { id: e.pointerId, start: e.clientX, bounds: track.getBoundingClientRect() };
      candidate = state.stop;
      puck.setPointerCapture(e.pointerId);
      puck.classList.add('mt-held');
      dirty();
    });
    on(puck, 'pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      const x = state.stop + (e.clientX - drag.start) * 3 / drag.bounds.width;
      const position = Math.max(0, Math.min(2, x));
      candidate = Math.round(position);
      puck.style.left = (position + .5) * 100 / 3 + '%';
      seats.forEach((el, i) => el.classList.toggle('mt-aim', candidate === i));
      dirty();
    });
    function release(e) {
      if (drag?.id !== e.pointerId) return;
      drag = null;
      puck.classList.remove('mt-held');
      seats.forEach(el => el.classList.remove('mt-aim'));
      dock(e.type === 'pointerup' ? candidate : state.stop);
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(puck, type, release);
    let lastAvatar;
    function update() {
      $('.mt-result em').hidden = O.state.step >= 9;
      const people = Object.keys(O.state.people).filter(id => !O.state.people[id].human || id === O.state.selected);
      const options = people.map(id => `<option value="${O.esc(id)}">${O.esc(O.name(id))}</option>`).join('');
      if (knownPeople !== options) { select.innerHTML = options; knownPeople = options; }
      if (select.value !== O.state.selected) select.value = O.state.selected;
      const avatar = O.avatar(O.state.selected, 44);
      if (lastAvatar !== avatar) { puck.innerHTML = avatar; lastAvatar = avatar; }
      dirty();
    }
    on(select, 'change', () => { O.state.selected = select.value; O.emit('people'); });
    const resize = new ResizeObserver(dirty);
    resize.observe(camera);
    attach(); finish(); dock(state.stop); update();
    return {
      update,
      destroy() {
        disposed = true;
        listeners.abort();
        resize.disconnect();
        cancelAnimationFrame(frame);
        gpu?.destroy();
      },
    };
  });
})();
