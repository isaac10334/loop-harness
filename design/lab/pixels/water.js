// Pocket Reef · original pixel illustration, in a 200 × 100 world.
// The console sets the sample grid. Every layer, including Pico, shares it.
// still.png is the unscaled Lagoon frame: reset(), then draw() and
// canvas.toDataURL() in the same task at device scale 1, reduced motion.
const waterShader = `
struct Params { data: array<vec4f,16>, }
@group(0) @binding(0) var<uniform> params:Params;

fn hash(p: vec2f) -> f32 {
  let v = fract(p * vec2f(.1031, .11369));
  let h = v + dot(v, v.yx + 19.19);
  return fract(h.x * h.y * 13.1);
}
fn oval(p: vec2f, r: vec2f) -> f32 { return (length(p / r) - 1.) * min(r.x,r.y); }
fn stem(p: vec2f, a: vec2f, b: vec2f) -> f32 {
  let d = b - a;
  return length(p - a - d * clamp(dot(p - a,d) / dot(d,d),0.,1.));
}

// Two-tone external gills, a translucent tail fin and a glossy-eyed face.
fn pico(pt: vec2f, t: f32, base: vec3f) -> vec3f {
  let p = floor(pt + vec2f(.5));
  let q = vec2f(abs(p.x),p.y);
  let ink = vec3f(.205,.105,.268);
  let shade = vec3f(.77,.275,.516);
  let rose = vec3f(1.,.35,.48);
  let pink = vec3f(1.,.63,.706);
  let cream = vec3f(1.,.891,.817);
  var col = base;
  let tail = p.y - 8. + 9. * sin((p.x - 14.) * .107 + .55*sin(t*2.));
  if (p.x > 2. && p.x < 33.) {
    let w = (33. - p.x) * .255;
    if abs(tail) < w + 1. { col = ink; }
    if abs(tail) < w { col = select(rose,pink,tail < 0.); }
    if abs(tail) < w*.45 { col = cream; }
  }
  let body = oval(p - vec2f(2.,7.),vec2f(10.,9.));
  if body < 1. { col = ink; }
  if body < 0. { col = select(pink,cream,body < -2.); }
  let paw = min(stem(q,vec2f(7.,6.),vec2f(12.,10.+sin(3.*t))),stem(q,vec2f(4.,13.),vec2f(6.,16.)));
  if paw < 2.7 { col = ink; }
  if paw < 1.6 { col = pink; }
  let wave = 1.2*sin(t*2.+q.y*.28);
  let leaf = min(min(stem(q,vec2f(10.,-6.),vec2f(16.+wave,-14.)),
                     stem(q,vec2f(11.,-4.),vec2f(21.,-6.+wave))),
                     stem(q,vec2f(11.,-1.),vec2f(19.,4.+wave)));
  let edge = leaf + .63*sin(q.x*2.+q.y*1.5);
  if edge < 3.4 { col = ink; }
  if edge < 2.4 { col = rose; }
  if leaf < .85 { col = pink; }
  let head = oval(p - vec2f(0.,-3.),vec2f(13.4,10.));
  if head < 1.2 { col = ink; }
  if head < 0. {
    col = select(pink,cream,head < -1.5 || p.y < -4.);
    if p.y < -9. && p.x < 2. { col = vec3f(1.,.99,.896); }
    if oval(q - vec2f(9.,.5),vec2f(2.6,1.4)) < 0. { col = vec3f(1.,.47,.56); }
    let eye = q - vec2f(7.,-3.);
    if sin(t*1.72) > .993 {
      if abs(eye.x) < 2. && eye.y == 0. { col = ink; }
    } else if length(eye) < 2.24 {
      col = select(ink,vec3f(1.),eye.y == -1. && eye.x == 0.);
    }
    if (q.x == 2. && q.y == 0.) || (q.x < 2. && q.y == 1.) { col = ink; }
    if q.x == 3. && q.y == -8. { col = shade; }
  }
  return col;
}

fn jellyfish(pt: vec2f, age: f32, tint: vec3f, base: vec3f) -> vec3f {
  let p = floor(pt);
  let bell = oval(p,vec2f(6.7+sin(age*3.)*.55,6.));
  var col = base + tint*.21*max(0.,1.-length(p)/18.);
  let tendril = abs(p.x + sin(age*2. + p.y*.67));
  if p.y > 1. && p.y < 12.-.64*abs(p.x)+sin(age) && (tendril < .64 || abs(tendril-3.) < .7) {
    col = mix(tint,vec3f(1.),.36);
  }
  if bell < 0. && p.y <= 2. {
    col = mix(base,tint,.8);
    if bell > -1.2 || p.y == 2. { col = mix(tint,vec3f(1.),.64); }
    if p.x < -1. && p.y == -3. { col = vec3f(1.); }
    if abs(p.x) == 2. && p.y == 0. { col = vec3f(.14,.16,.36); }
  }
  return col;
}

@fragment fn fs_main(@location(0) uv:vec2f) -> @location(0) vec4f {
  let config = params.data[0];
  let t = config.x;
  let grid = config.yz;
  let cell = floor(uv * grid);
  let at = (cell + .5) / grid * vec2f(200.,100.);
  let light = params.data[2].rgb;
  let blue = params.data[3].rgb;
  let ink = params.data[4].rgb;
  let kelp = params.data[5].rgb;
  let coral = params.data[6].rgb;
  let spark = params.data[7].rgb;
  let grain = hash(cell);
  // New bells deflect the water behind them, not the display grid.
  let wake = max(0., 1.-(t-params.data[1].z)*.88);
  let away = at-params.data[1].xy;
  let front = (length(away) - 27.-(1.-wake)*42.)*.49;
  let trail = wake * max(0., 1.-abs(front)*.15);
  var pos = at + 3.*trail*sin(front)*away/max(1.,length(away));
  var flash = trail*.43;
  for (var i=0; i<i32(config.w); i++) {
    let spawn = params.data[8+i];
    let age = t-spawn.z;
    if age < 1.6 {
      let delta = at - spawn.xy;
      let d = length(delta);
      let ring = 1.-smoothstep(0.,4.,abs(d-9.-age*28.));
      let wave = ring*(1.-age/1.6);
      pos += wave*delta/max(1.,d)*3.;
      flash += wave;
    }
  }
  let x = pos.x;
  let y = pos.y;
  let depth = floor((y + grain*1.8)*.39) / 39.;
  var color = mix(light,blue,smoothstep(-.18,.72,depth));
  color = mix(color,ink,smoothstep(.4,1.13,depth));
  let beam = x + y*.48 + 4.*sin(t*.32);
  let sun = sin(beam*.14)+sin(beam*.54)*.5+sin(beam*.97)*.18;
  color += light * floor(max(0.,sun)*4.)*.051*(1.-depth);
  let surf = sin(x*.14+t)*1.4 + sin(x*.51-t*.6)*.65;
  let chop = hash(floor(vec2f(x/6.+t*.24,y)));
  if y < 3.+surf || (y<10.+surf && chop>.71) { color = mix(color,vec3f(1.),chop*.45); }
  // Distant rock strata, swaying kelp forests and little shoals of fish.
  for (var i = 0; i < 3; i++) {
    let n = f32(i);
    let edge = pow(abs(x*.01-1.),2.);
    let floorY = 62.+n*13. - edge*(23.-n*6.) + sin(x*.11+n*7.)*5. + sin(x*.27+n*4.)*2.;
    let layer = mix(blue,ink,.35+.29*n);
    let stalk = floor((x+n*11.)/7.);
    let h = hash(vec2f(stalk,n));
    let u = floorY - y;
    let blade = abs(fract((x+n*11.)/7.)*7.-3.5+1.4*sin(u*.28+t+h*6.));
    if u < h*(13.+edge*30.) && blade < 1.35+.65*sin(y*1.2) { color = layer; }
    if y > floorY + grain*1.5 { color = layer; }
    if i == 2 && abs(y-floorY)<1.+grain { color = mix(layer,kelp,.45); }
  }
  for (var i=0; i<5; i++) {
    let k = f32(i);
    let center = vec2f(fract(.04+.172*k+.018*t)*220.-10., 24.+sin(k*5.12+t*.64)*7.);
    let f = floor((pos-center)*(1.+.14*sin(k*3.7)));
    if oval(f,vec2f(3.5,2.15))<0. || (f.x < -2. && f.x >= -6. && abs(f.y) < -f.x-3.) {
      color = select(spark,mix(coral,spark,.4),f.y>0. || f.x< -3.);
      if f.x == 2. && f.y == 0. { color = ink; }
      if f.x == -1. && abs(f.y)<2. { color = vec3f(1.,.97,.8); }
    }
  }
  let bubble = vec2f(x,y+t*5.);
  let bucket = floor(bubble/12.);
  let seed = hash(bucket);
  let dotP = fract(bubble/12.)*12. - 2. - vec2f(seed,hash(bucket.yx))*8.;
  if seed > .58 && length(dotP) < .5+seed { color = mix(color,light,.73); }
  if seed > .91 && abs(length(dotP)-2.) < .53 { color = mix(color,vec3f(1.),.59); }
  color += flash*.34;
  for (var i=0; i<i32(config.w); i++) {
    let spawn = params.data[8+i];
    let age = t-spawn.z;
    let drift = vec2f(sin(age*.8+spawn.w)*3.,sin(age*1.7)*2.5);
    color = jellyfish(at-spawn.xy-drift,age,mix(coral,spark,spawn.w),color);
  }
  color = pico(at-params.data[1].xy-vec2f(0.,1.4*sin(t*1.5)),t,color);

  // Near reef: scalloped ledges, ribbon weed and little forks of red coral.
  let dune = 94.+3.*sin(x*.12)+sin(x*.51)-pow(abs(x*.01-1.),3.)*12.;
  let u = dune-y;
  let h = hash(vec2f(floor(x/11.),4.));
  let xLeaf = fract(x/11.)*11. - 5. + 1.65*sin(y*.31+h*4.+t);
  let stalkH = (6.+h*16.)*(.37+abs(x*.01-1.));
  if u>0. && u<stalkH && abs(xLeaf)<1.6+1.3*sin(u*.81) {
    color = mix(ink,kelp,select(.88,.56,xLeaf>0.));
  }
  for (var i=0; i<5; i++) {
    let a = f32(i);
    let root = vec2f(14.+a*42.+sin(a*4.)*6.,93.-cos(a*3.)*4.);
    let p = (pos-root)*(1.+.31*sin(a*1.7));
    let q = vec2f(abs(p.x+.9*sin(t+p.y*.4)),p.y+select(1.,-1.,p.x<0.));
    if i%2 == 0 {
      let branch = min(stem(q,vec2f(0.,-4.),vec2f(8.,-11.)),stem(q,vec2f(5.,-8.),vec2f(5.,-14.)));
      let d = min(branch,stem(p,vec2f(0.,1.),vec2f(0.,-18.+sin(a)*4.)));
      if d < 1.8 { color = mix(coral,ink,select(.01,.39,d>1.)); }
      if d < 1.2 && (q.y < -15. || (q.x>4. && q.y< -10.)) { color = spark; }
    } else {
      let cap = min(length(q-vec2f(6.,-6.)),length(p-vec2f(0.,-10.)));
      if cap<5. { color = mix(coral,ink,.32); }
      if cap<3. { color = mix(coral,spark,.32); }
      if cap<1.7 { color = ink; }
    }
  }
  if u<grain*2. {
    color = mix(ink,kelp,select(grain*.14,.78,u> -1.));
    if hash(floor(pos/2.))>.91 { color = mix(ink,kelp,.34); }
  }
  return vec4f(color,1.);
}`;
