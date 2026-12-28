// Squared surface height and its two analytic derivatives travel together. This
// keeps reflected strip lights smooth without extra ray or texture samples.
const fluxShader = `
struct Params { data: array<vec4f,16>, }
@group(0) @binding(0) var<uniform> params: Params;

fn rotate(v:vec2f, a:f32) -> vec2f {
  let c = cos(a); let s = sin(a);
  return vec2f(v.x*c-v.y*s, v.x*s+v.y*c);
}
fn blend(a:vec3f, b:vec3f, k:f32) -> vec3f {
  let t = clamp(.5+.5*(b.x-a.x)/k,0.,1.);
  return mix(a,b,t) + vec3f(k*t*(1.-t),0.,0.);
}
fn spikes(v:vec2f, phase:f32) -> vec3f {
  let d = length(v);
  if (d <= .07 || d >= .43) { return vec3f(0.); }
  let a = atan2(v.y, v.x);
  let phi = 15.*a + 3.8*d + sin(4.*a + phase);
  let ridge = .5+.5*sin(phi);
  let tip = .043*ridge*ridge*ridge;
  let val = tip*ridge-.009;
  let dr = 2.*tip*cos(phi);
  let ramp = select(-1./.14,1./.22,d<.29);
  let u = 1.+ramp*(d-.29);
  let amp = u*u*(3.-2.*u);
  let radial = dr*amp*3.8 + val*6.*u*(1.-u)*ramp;
  let angular = dr*amp*(15.+4.*cos(4.*a+phase))/d;
  return vec3f(val*amp,(radial*v+angular*vec2f(-v.y,v.x))/d);
}
fn liquid(p:vec2f) -> vec3f {
  let info = params.data[0];
  let a = params.data[2]; let b = params.data[3];
  let w = params.data[1].z;
  let freq = vec2f(4.,5.);
  let u = p.yx*11.+p*freq+w;
  let v = p*14.+p.yx*18.-w;
  let q = p+.021*sin(u)+.008*sin(v);
  let diag = .021*freq*cos(u)+.112*cos(v);
  let skew = .231*cos(u.yx)+.144*cos(v.yx);
  let ca = q-a.xy; let cb = q-b.xy;
  let sa = vec3f(a.z*a.z-dot(ca,ca),-2.*ca)+info.w*spikes(ca,0.);
  let sb = vec3f(b.z*b.z-dot(cb,cb),-2.*cb)+info.w*spikes(cb,1.8);
  let core = blend(sa,sb,.025+.033*info.z);
  var height = core + vec3f(0.,core.yz*diag+core.zy*skew);
  let point = mix(q,p,.6);
  for (var i=4u; i<16u; i++) {
    let item = params.data[i];
    let dv = point-item.xy;
    let grad = -2.*(dv+.4*(dv*diag+dv.yx*skew));
    height = blend(height,vec3f(item.z*item.z-dot(dv,dv),grad),item.w);
  }
  return height;
}
fn soft(x:f32, center:f32, width:f32, feather:f32) -> f32 {
  return 1.-smoothstep(width,width+feather,abs(x-center));
}
fn pow2(x:f32) -> f32 { return x*x; }
fn film(x:f32) -> vec3f {
  return .52+.48*cos(vec3f(x,x+4.2,x+2.1));
}
// A virtual strip-light studio: two windows, a dark horizon and a low reflector.
fn studio(r:vec3f, p:vec2f, n:vec3f, material:f32) -> vec3f {
  let y = r.y + .17*sin(r.x*3.+r.z*2.);
  let x = r.x + .26*r.z;
  let horizon = y+.18*x;
  let side = smoothstep(-.1,.9,-r.x);
  let t = p.x*6.-p.y*4.8 + 1.4*r.z + 1.85*y + .5*sin(6.*x);
  var base = vec3f(.035,.018,.118);
  var upper = vec3f(.17,.21,.89);
  var under = vec3f(.63,.34,1.);
  var edge = vec3f(.9,.91,1.);
  if (material < .5) {
    upper = mix(vec3f(.22,.32,1.),film(t+3.2),.67);
    under = mix(vec3f(.41,.18,.94),film(t-1.5),.82);
    edge = .48+.58*film(2.*t-.45);
  } else if (material < 1.5) {
    base = vec3f(.019,.026,.042);
    upper = vec3f(.77,.83,.97);
    under = vec3f(.47,.55,.69);
  } else if (material < 2.5) {
    base = vec3f(.12,.013,.002);
    upper = vec3f(1.,.55,.12);
    under = vec3f(1.,.14,.015);
    edge = vec3f(1.,.73,.28);
  } else {
    base = vec3f(.005,.01,.028);
    upper = vec3f(.04,.52,.49);
    under = vec3f(.13,.09,.55);
    edge = vec3f(.49,1.,.87);
  }
  let window = soft(y,-.66,.105,.08) * soft(x,-.13,.68,.075);
  let strip = soft(horizon,-.17,.022,.035) * smoothstep(-.8,.3,x);
  let strip2 = soft(x+.35*y,-.85,.04,.065) * soft(y,.1,.5,.07);
  let ground = soft(horizon,.69,.05,.21);
  let lip = soft(y+.28*x,.93,.015,.09);
  let sky = smoothstep(-.15,.91,-y);
  var col = base + upper*(.11+.89*sky)*(.51+.54*r.z*r.z);
  col += under*(.7*ground + .31*smoothstep(.09,.52,y) + .33*side);
  col *= .51 + .49*smoothstep(.045,.23,abs(horizon-.16));
  col += edge*(.83*strip + .86*strip2 + .69*lip);
  col += mix(edge,vec3f(1.),.8)*window*.86;
  col += upper*(.33*soft(y,-.44,.009,.023));
  col += edge*pow2(pow2(1.-n.z))*.83;
  col += vec3f(.92,.95,1.)*pow2(soft(y+.06*x,.45,.008,.019))*(.17+.45*side);
  return col;
}
@fragment fn fs_main(@location(0) uv:vec2f) -> @location(0) vec4f {
  let info = params.data[0];
  let light = params.data[1];
  let p = (uv-.5)*info.xy;
  let surface = liquid(p);
  let h = surface.x;
  let slope = surface.yz;
  let aa = max(.000006,fwidth(h)*.64);
  let g = max(.028,length(slope));
  let depth = h/g;
  let n = normalize(vec3f(-.49*slope,sqrt(max(.000001,h))));
  let eye = normalize(vec3f(-.42*p,1.));
  let reflected = reflect(-eye,n);
  let r = vec3f(rotate(reflected.xy,light.y),reflected.z);
  let key = rotate(vec2f(.31,-.95),-light.y);
  let plane = vec3f(.032,.037,.068)+vec3f(.058,.068,.091)*exp(-1.4*dot(p,p));
  let tint = studio(r,p,n,light.x);
  let bounce = pow2(dot(slope/g,key));
  let shadow = exp(min(0.,depth)*44.);
  let caustic = exp(-abs(depth+.01)*143.)*(.13+.87*bounce);
  var floorColor = plane*(1.-.8*shadow);
  floorColor += tint*(.085*shadow+.21*caustic);
  let filmColor = tint * (.82+.18*smoothstep(0.,.012,depth)) + .14*exp(-abs(depth-.002)*700.);
  let coverage = smoothstep(-aa,aa,h);
  return vec4f(mix(floorColor,filmColor,coverage),1.);
}`;

// Offline 2D preview: rasterize only each bead's bounds, then shade its slope.
// Cap the pixel count, especially during a drag on software-only devices.
function paintFallback(canvas, data, width, height, moving) {
  const ratio = Math.min(1, Math.sqrt((moving ? 70000 : 330000) / (width*height)));
  const w = Math.ceil(width*ratio), h = Math.ceil(height*ratio);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w,h), pixels = image.data;
  const [sx,sy,field,spikes] = data[0], [material,angle] = data[1];
  const stepX = sx/w, stepY = sy/h;
  const heights = new Float32Array(w*h).fill(-1);
  for (let i = 2; i < data.length; i++) {
    const [cx,cy,r,softness] = data[i];
    const smooth = softness || .025+.033*field;
    const bound = Math.sqrt(r*r+smooth+(i < 4 ? spikes*.043 : 0));
    const x0 = Math.max(0,Math.floor((sx/2+cx-bound)/stepX)), x1 = Math.min(w,(sx/2+cx+bound)/stepX);
    const y0 = Math.max(0,Math.floor((sy/2+cy-bound)/stepY)), y1 = Math.min(h,(sy/2+cy+bound)/stepY);
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
      const dx = x*stepX-sx/2-cx, dy = y*stepY-sy/2-cy;
      const d = dx*dx+dy*dy;
      let z = r*r-d;
      if (i<4 && spikes>0 && d>.0016 && d<.18) {
        const a = Math.atan2(dy,dx), dist = Math.sqrt(d);
        const ridge = .5+.5*Math.sin(15*a+3.8*dist+Math.sin(4*a));
        z += spikes*(.043*ridge**6-.009)*Math.min(1,dist/.26);
      }
      const index = y*w+x, old = heights[index];
      heights[index] = Math.max(z,old) + Math.max(0,smooth-Math.abs(old-z))**2/(4*smooth);
    }
  }
  const c = Math.cos(angle), s = Math.sin(angle);
  const colors = [[.48,.45,1],[.76,.82,.94],[1,.41,.08],[.07,.72,.63]][material];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const index = x+y*w, out = index*4, z = heights[index];
    if (z<0) continue;
    const dx = x && x<w-1 ? (heights[index-1]-heights[index+1])/(4*stepX) : 0;
    const dy = y && y<h-1 ? (heights[index-w]-heights[index+w])/(4*stepY) : 0;
    const n = Math.sqrt(dx*dx+dy*dy+z)+.000001;
    const nz = Math.sqrt(z)/n, rx = (dx*c-dy*s)*2*nz/n, ry = (dy*c+dx*s)*2*nz/n;
    const v = ry+.18*Math.sin(4*rx);
    const sky = .14 + .67*Math.abs(v) + .16*Math.sin(5*rx+3*v);
    const spec = .85*Math.exp(-((v+.59)**2)*160) + .47*Math.exp(-((v-.47)**2)*1350) + .87*(1-nz)**3;
    for(let k=0;k<3;k++) {
      const color = material ? colors[k] : .54+.43*Math.cos(x/w*8-v*3+4.2*k+rx);
      pixels[out+k] = (spec+sky*color)*255;
    }
    pixels[out+3] = 255;
  }
  ctx.putImageData(image,0,0);
}
