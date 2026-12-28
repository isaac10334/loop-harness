// Inverse-map each fragment into a moving polar lattice. Each row has its own
// pace and each bead keeps its seed as the 32-knot silhouette changes beneath it.
const swarmShader = `
struct Params { data: array<vec4f,16>, }
@group(0) @binding(0) var<uniform> params: Params;
const TAU = 6.2831853;

fn hash(p: vec2f) -> vec3f {
  var q = fract(p.xyx * vec3f(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}
fn rotate(p: vec2f, a: f32) -> vec2f {
  return vec2f(p.x*cos(a) - p.y*sin(a), p.x*sin(a) + p.y*cos(a));
}
fn knot(i: u32) -> f32 {
  return params.data[8u + ((i & 31u) >> 2u)][i & 3u];
}
fn contour(phase: f32) -> f32 {
  let u = fract(phase) * 32.;
  let i = u32(u);
  let t = fract(u);
  let a = knot(i+31u);
  let b = knot(i);
  let c = knot(i+1u);
  let d = knot(i+2u);
  return b + .5*t*((c-a) + t*((2.*a-5.*b+4.*c-d) + t*(3.*(b-c)+d-a)));
}
fn light(t: f32) -> vec3f {
  let u = fract(t)*4.;
  let i = u32(u);
  return mix(params.data[4u+i].rgb, params.data[4u+((i+1u)&3u)].rgb, fract(u));
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let view = params.data[0]; // logical size, field scale, flight clock
  let pole = params.data[1]; // position, signed strength, radius
  let lens = params.data[2]; // swirl, trails, twist, rotation
  let time = view.w;
  let scale = view.z;
  var p = (uv-.5) * view.xy / scale;
  let delta = p-pole.xy;
  let influence = exp(-dot(delta,delta)/(pole.w*pole.w));
  p = pole.xy + rotate(delta, -lens.x*influence) * exp(pole.z*influence);
  let radius = max(.001,length(p));
  let angle = atan2(p.y,p.x)/TAU - lens.w - lens.z*(radius-.52);
  var color = vec3f(.019,.021,.054);

  // Small outliers in a second, slower current.
  let cell = rotate(p,time*.018) * scale / 22.;
  let speck = hash(floor(cell));
  let dust = (fract(cell)-.12-.76*speck.xy)*22.;
  color += light(speck.x)*pow(speck.z,4.)*.7/(1.+dot(dust,dust)*2.5);
  let px = clamp(scale/310.,.67,1.25);
  let layers = params.data[3];
  for (var k = 0; k < 2; k++) {
    let back = k == 1;
    let phase = select(angle,angle+layers.x,back);
    let outline = contour(phase)*select(1.,layers.y,back);
    let width = (.055+.16*outline)*select(1.,.74,back);
    let row = (radius-outline)/width*10.;
    if (abs(row)>20.) { continue; }
    let hue = light(phase + .035*time + .035*sin(2.*TAU*phase) + .004*row + .18*f32(k));
    let tone = hue*hue;
    let fog = .17*exp(-row*row*.013) + .09*exp(-row*row*.3);
    color += tone*fog*select(1.,.6,back);
    let pitch = width*scale/10.;
    let direction = select(1.,-1.,back);
    for (var offset = -1; offset<=1; offset++) {
      let lane = floor(row)+f32(offset);
      let laneID = lane + 23.+f32(k)*73.;
      let band = hash(vec2f(laneID,23.));
      let count = floor(83.+band.z*80.);
      let column = fract(phase - direction*time*(.023+band.x*.064) + band.y)*count;
      let gem = hash(vec2f(floor(column),laneID));
      let x = direction*(fract(column)-.5-(gem.x-.5)*.4)*radius*scale*TAU/count;
      let y = (row-lane-.5-(gem.y-.5)*.89)*pitch;
      let density = exp(-lane*lane*.010)*select(1.,.73,back);
      let size = px*(.5+1.95*pow(gem.z,3.));
      let v = vec2f(x,y)/size;
      let d = dot(v,v);
      let core = max(0.,1.25-d);
      let halo = 1.45/(1.+d*1.9);
      let tail = max(0.,1.+min(x,0.)/(.01+lens.y*18.*px));
      let trail = lens.y*.62*tail*tail/(1.+v.y*v.y*3.+max(v.x,0.)*6.);
      let flash = select(.0,.6*pow(.5+.5*sin(4.*time+gem.x*500.),5.),gem.z>.88);
      let ray = flash/(1.+min(v.x*v.x,v.y*v.y)*18.+d*.05);
      let tint = mix(tone,vec3f(1.,.94,.85),.16*gem.y);
      color += density*(tint*(halo+trail+ray) + (tint+.29)*core);
    }
  }
  return vec4f(vec3f(1.)-exp(-color*1.38),1.);
}`;

// Software preview: forward-map a smaller, deterministic set of beads. Reuse a
// sprite atlas rather than blurring a new gradient for each bead on every frame.
function canvasSwarm(canvas) {
  const ctx = canvas.getContext('2d');
  const atlas = document.createElement('canvas');
  atlas.width = 32*36;
  atlas.height = 36;
  const ink = atlas.getContext('2d');
  const tau = Math.PI*2;
  let seed = 37, previous;
  const rand = () => (seed = seed*16807%2147483647)/2147483647;
  const beads = Array.from({length:3200},()=>({
    angle:rand(), row:rand()+rand()-1, pace:.027+rand()*.056, size:rand()**3,
  }));
  return data => {
    const [w,h,scale,time] = data[0];
    const [cx,cy,pull,radius] = data[1];
    const [spin,trails,twist,rotation] = data[2];
    const dpr = Math.min(1.5,devicePixelRatio);
    if (canvas.width!==Math.floor(w*dpr) || canvas.height!==Math.floor(h*dpr)) {
      canvas.width=w*dpr; canvas.height=h*dpr;
    }
    if (previous!==data[4]) {
      previous=data[4];
      ink.clearRect(0,0,atlas.width,36);
      for (let i=0;i<32;i++) {
        const a=data[4+(i>>3)], b=data[4+((i>>3)+1)%4];
        const color=a.slice(0,3).map((v,j)=>255*(v+(b[j]-v)*(i%8)/8)).join(' ');
        const x=i*36+18;
        const g=ink.createRadialGradient(x,18,0,x,18,18);
        g.addColorStop(0,'#fff'); g.addColorStop(.16,`rgb(${color})`);
        g.addColorStop(.42,`rgb(${color} / .13)`); g.addColorStop(1,`rgb(${color} / 0)`);
        ink.fillStyle=g; ink.fillRect(x-18,0,36,36);
      }
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    const knots=data.slice(8).flat();
    for (let i=0;i<beads.length;i++) {
      const {angle,row,pace,size}=beads[i];
      const back=i%3===0;
      const phase=angle+time*pace*(back ? -1 : 1);
      const u=(phase-Math.floor(phase))*32;
      const r0=knots[Math.floor(u)],r1=knots[(Math.floor(u)+1)%32];
      const base=(r0+(r1-r0)*(u%1))*(back ? data[3][1] : 1);
      const r=base+row*(.08+.25*base);
      const a=(phase+rotation+twist*(r-.52)-(back ? data[3][0] : 0))*tau;
      const dx=r*Math.cos(a)-cx, dy=r*Math.sin(a)-cy;
      const effect=Math.exp(-(dx*dx+dy*dy)/(radius*radius));
      const c=Math.cos(spin*effect),s=Math.sin(spin*effect);
      const mag=Math.exp(-.76*pull*effect);
      const x=w/2+(cx+(dx*c-dy*s)*mag)*scale;
      const y=h/2+(cy+(dy*c+dx*s)*mag)*scale;
      const src=(Math.floor((phase+.035*time+.1*row)*32)&31)*36;
      const side=(7+17*size)*Math.min(1.3,scale/270);
      ctx.globalAlpha=.98-.76*Math.abs(row);
      ctx.drawImage(atlas,src,0,36,36,x-side/2,y-side/2,side,side);
      if (trails>0) {
        ctx.globalAlpha*=trails*.4;
        const shift=side*trails*(back ? -.45 : .45);
        ctx.drawImage(atlas,src,0,36,36,x-side/2+shift*Math.sin(a),y-side/2-shift*Math.cos(a),side,side);
      }
    }
  };
}
