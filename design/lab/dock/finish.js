(() => {
  // CSS-pixel panel geometry in; premultiplied coatings out. No feedback from the shader into hit testing.
  const shader = `
struct Params { data: array<vec4f,16>, }
@group(0) @binding(0) var<uniform> params: Params;

fn grain(p:vec2f) -> f32 {
  let q = fract(p.xyx * vec3f(.1031,.11369,.13787));
  let t = q + dot(q, q.yzx + 19.19);
  return fract((t.x+t.y)*t.z);
}
fn edge(p:vec2f, box:vec4f) -> f32 {
  let h = box.zw*.5;
  let d = abs(p-box.xy-h)-h+9.;
  return 9.-min(max(d.x,d.y),0.)-length(max(d,vec2f(0.)));
}
fn coat(p:vec2f, light:vec2f, k:f32, strength:f32) -> vec3f {
  let r = p-light;
  let phase = p.x*.022+p.y*.013;
  let beam = .5+.5*cos(r.x*.018+r.y*.009+sin(phase)*.55);
  if (k < .5) {
    let brushed = grain(floor(p*vec2f(.029,1.))) * .42 + grain(floor(p))*.12;
    let band = pow(beam,7.)*.7 + pow(beam,62.)*.44;
    return vec3f(1.,.45,.19)*(.28+beam*.43+brushed+strength*.16) + vec3f(.91,.64,.43)*band;
  }
  if (k < 1.5) {
    let cell = floor(p/4.);
    let track = abs(sin(cell.x*.033+sin(cell.y*.09)+light.x*.009)*.7 + cos(cell.y*.13)*.48);
    let spark = smoothstep(.80,1.,grain(cell));
    let pixel = 1.-smoothstep(.20,.46,length(fract(p/4.)-.5));
    return mix(vec3f(.09,.62,.76),vec3f(.35,1.,.66),track)*(.12+pixel*(.47+spark*.8+beam*.63+exp(-13.*track)));
  }
  let ripple = sin(phase+p.y*.04)+1.5*cos(r.x*.011+p.y*.032)+.6*sin(length(r)*.024);
  if (k < 2.5) {
    let hue = .6+.4*cos(vec3f(1.1,3.3,0.)+ripple*1.9);
    let vein = pow(.5+.5*cos(ripple*14.),10.);
    return hue*(.68+.55*beam+vein*.75)+vec3f(.26,.14,.5);
  }
  let curl = cos(ripple*1.47+r.y*.036+sin(r.x*.028)*.9);
  let reflection = smoothstep(.45,.54,curl)-smoothstep(.58,.98,curl);
  return vec3f(.07,.19,.41)*(.75+beam)+vec3f(.25,.49,.9)*reflection+vec3f(1.,.86,.61)*pow(max(0.,1.-abs(curl-.55)),24.);
}
@fragment fn fs_main(@location(0) uv:vec2f) -> @location(0) vec4f {
  let view = params.data[0];
  let p = uv * view.xy;
  let src = params.data[1];
  let clip = params.data[2];
  if (any(p < clip.xy) || any(p >= clip.xy+clip.zw)) {return vec4f(0.);}
  let guide = params.data[3];
  let flags = params.data[4];
  let dst = edge(p, guide);
  let landing = guide.z > 0. && dst >= 0.;
  var box = vec4f(0.);
  for (var i = 0; i < i32(flags.x); i++) {
    let b = params.data[5+i];
    if (all(p>=b.xy) && all(p<b.xy+b.zw)) {box=b;}
  }
  let border = edge(p,box);
  let header = p.y-box.y<flags.z;
  let near = clamp(1.-length(p-src.xy)/270.,0.,1.);
  if (!landing && (box.z==0. || border<0. || (!header && border>14.))) {return vec4f(0.);}
  let ink = coat(p,src.xy,view.z,src.z);
  let glow = exp(-max(border,0.)*.29);
  let sx = (p.x-box.x)/max(1.,box.z);
  let rail = smoothstep(.06,.59,sx)*(1.-smoothstep(.80,1.,sx));
  var opacity = (.20 + .27*near)*glow;
  if (header) {
    let fall = clamp((p.y-box.y)/flags.z,0.,1.);
    opacity += (.087+rail*.21+near*.09)*(1.-fall*.57)+pow(fall,13.)*.12;
  }
  var colour = ink;
  if (landing) {
    let ramp = exp(-dst*.034);
    let etch = .5+.5*cos(dst*.46+sin(p.x*.04)+sin(p.y*.03));
    opacity = .13+(.34+.21*etch+near*.22)*ramp + .22*near;
    colour = mix(ink,vec3f(.38,1.,.78),flags.y*.4) + .35*pow(ramp,10.);
  }
  let a = min(.88,opacity*view.w);
  return vec4f(clamp(colour,vec3f(0.),vec3f(1.))*a,a);
}`;
  const $ = id => document.getElementById(id);
  const canvas = $('alloy'), root = document.documentElement, viewport = document.querySelector('main');
  const menu = $('finish-shelf'), picker = $('finish'), depth = $('depth');
  const looks = [...$('surfaces').children];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const uniforms = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  let frame, gpu, dirty = true, style = 0;
  const key = uniforms[1];
  key[0] = innerWidth * .62;
  key[1] = 165;
  function bounds(el) {
    const r = el.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height];
  }
  function draw() {
    frame = 0;
    if (!gpu || document.hidden) return;
    if (dirty) {
      const panels = [...document.querySelectorAll('.panel')].sort((a,b) => (+a.style.zIndex||0) - (+b.style.zIndex||0));
      uniforms[2] = bounds(viewport);
      const preview = $('preview');
      uniforms[3] = preview && !preview.hidden ? bounds(preview) : [0,0,0,0];
      uniforms[4] = [panels.length, Number(['stack','float'].includes(preview?.dataset.zone)), panels[0]?.firstElementChild.offsetHeight || 40, 0];
      panels.forEach((panel,i) => uniforms[5+i] = bounds(panel));
      dirty = panels.some(panel => panel.getAnimations().length > 0);
      if (dirty) request();
    }
    uniforms[0] = [innerWidth,innerHeight,style,Number(depth.value)/70];
    gpu.draw(uniforms);
  }
  function request() { if (gpu && !frame) frame = requestAnimationFrame(draw); }
  window.dockPaint = () => { dirty = true; request(); };
  viewport.addEventListener('focusin', window.dockPaint);
  document.addEventListener('visibilitychange', window.dockPaint);
  document.addEventListener('pointermove', e => {
    if (!gpu || reduced.matches || !Number(depth.value)) return;
    key[0] = e.clientX; key[1] = e.clientY; key[2] = e.buttons ? 1 : 0;
    request();
  });
  function placeMenu() {
    const r = picker.getBoundingClientRect();
    menu.style.top = `${r.bottom+7}px`;
    menu.style.left = `${Math.max(8,Math.min(innerWidth-320,r.left-68))}px`;
  }
  menu.addEventListener('beforetoggle', placeMenu);
  window.addEventListener('resize', placeMenu);
  function choose(index) {
    style = index;
    const button = looks[index];
    const name = button.textContent.trim();
    root.dataset.finish = button.dataset.material;
    picker.querySelector('i').dataset.look = root.dataset.finish;
    picker.querySelector('span').textContent = name;
    picker.title = `Panel material: ${name}`;
    looks.forEach(b => b.setAttribute('aria-pressed', b === button));
    request();
  }
  looks.forEach((b,i) => b.onclick = () => choose(i));
  choose(Math.max(0, looks.findIndex(b => b.dataset.material === location.hash.slice(1))));
  depth.oninput = () => { $('intensity-value').value = depth.value+'%'; request(); };
  function fallback(error) {
    if (error) console.warn('Coating unavailable:', error);
    gpu = null;
    root.dataset.renderer = 'fallback';
    delete canvas.dataset.ready;
    $('renderer').value = $('gpu-status').textContent = 'CSS fallback';
    depth.disabled = true;
  }
  if (window.createFinish && navigator.gpu) {
    createFinish(canvas, shader, { onError:fallback, onResize:window.dockPaint }).then(renderer => {
      gpu = renderer;
      $('renderer').value = $('gpu-status').textContent = 'vgpu / WebGPU';
      root.dataset.renderer = 'gpu';
      canvas.dataset.ready = '';
      window.dockPaint();
    }).catch(fallback);
  } else fallback();
})();
