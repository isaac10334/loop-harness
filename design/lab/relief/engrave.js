'use strict';

// The last fourteen vectors hold four 6-bit control heights per float. All
// integers through 2^24 are exactly representable, including the packed cells.
const Engrave = (() => {
  const cols = 18, rows = 12, zero = 12 / 63;
  const colors = {
    patina: [[0.031, 0.125, 0.124], [0.12, 0.49, 0.431], [0.51, 0.84, 0.66], [1.0, 0.68, 0.27]],
    garnet: [[0.196, 0.039, 0.071], [0.615, 0.084, 0.153], [0.965, 0.446, 0.33], [1.0, 0.782, 0.459]],
    cobalt: [[0.035, 0.064, 0.201], [0.119, 0.235, 0.708], [0.315, 0.685, 0.976], [0.635, 0.922, 1.0]],
    pearl: [[0.48, 0.433, 0.385], [0.769, 0.714, 0.61], [0.994, 0.963, 0.91], [0.302, 0.176, 0.084]]
  };
  const styles = Object.keys(colors);
  const vectors = index => `array<vec3f,4>(${styles.map(name => `vec3f(${colors[name][index].join(',')})`).join(',')})`;
  const wgsl = `
struct Params { data: array<vec4f, 16>, }
@group(0) @binding(0) var<uniform> params: Params;

fn hash(p: vec2f) -> f32 {
  var a = fract(p.xyx * vec3f(0.1031, 0.1030, 0.0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}

fn cell(xy: vec2i) -> f32 {
  let p = clamp(xy, vec2i(0), vec2i(17, 11));
  let i = u32(p.y * 18 + p.x);
  let word = u32(params.data[2u + (i >> 4u)][(i >> 2u) & 3u]);
  return f32((word >> (6u * (i & 3u))) & 63u) / 63.0;
}
fn weights(t: f32) -> vec4f {
  let t2 = t*t;
  let t3 = t2*t;
  return vec4f(1.0-3.0*t+3.0*t2-t3, 4.0-6.0*t2+3.0*t3, 1.0+3.0*t+3.0*t2-3.0*t3, t3) / 6.0;
}
fn terrain(uv: vec2f) -> f32 {
  // A small fixed tool runout keeps the isobands organic, even on straight cuts.
  let p = uv * vec2f(17.0, 11.0) + 0.15*sin(uv.yx*23.0 + 1.8*sin(uv*13.0))
    + 0.069*cos(uv.yx*53.0 - 1.7*sin(uv*31.0)) + 0.025*sin(uv*94.0 + uv.yx*33.0);
  let base = vec2i(floor(p)) - vec2i(1);
  let wx = weights(fract(p.x));
  let wy = weights(fract(p.y));
  var height = 0.0;
  for (var row = 0; row < 4; row++) {
    let left = base + vec2i(0, row);
    let taps = vec4f(cell(left), cell(left + vec2i(1, 0)), cell(left + vec2i(2, 0)), cell(left + vec2i(3, 0)));
    height += dot(wx, taps) * wy[row];
  }
  return (height - 12.0 / 63.0) * (63.0 / 51.0);
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let size = params.data[0].xy;
  let key = u32(params.data[0].z);
  let count = params.data[0].w;
  let lamp = params.data[1].xyz;
  let dark = ${vectors(0)}[key];
  let face = ${vectors(1)}[key];
  let peak = ${vectors(2)}[key];
  let gilt = ${vectors(3)}[key];
  let pix = uv*size;
  let span = min(size.x, size.y);
  let h = terrain(uv);
  let phase = h*count + 0.79;
  let f = fract(phase);
  let aa = clamp(fwidth(phase)*0.55, 0.006, 0.26);
  let tier = (floor(phase) + smoothstep(0.09, 0.52, f)) / count;
  let slope = vec2f(dpdx(h), dpdy(h)) * span;
  let bevel = vec2f(dpdx(tier), dpdy(tier)) * span;
  let normal = normalize(vec3f(-0.095*slope - 0.33*bevel, 1.0));
  let grazing = dot(normal, lamp);
  let fresnel = pow(1.0 - normal.z, 2.0);
  let relief = smoothstep(0.0, 0.75, max(h,0.0));
  let halfRay = normalize(lamp + vec3f(0, 0, 1));
  let glint = pow(max(dot(normal, halfRay), 0.0), 23.0);
  let ray = normalize(lamp.xy) * span / size;
  let blocker = terrain(uv + ray*0.043) - h - 0.12*lamp.z;
  let shadow = 1.0 - 0.52*smoothstep(0.0, 0.13, blocker);
  let exposure = 0.94 + 0.52*dot(uv - 0.5, lamp.xy);
  let ridge = smoothstep(0.05-aa, 0.16+aa, f) * (1.0-smoothstep(0.38-aa, 0.58+aa, f));
  let occlusion = 1.0 - 0.33*(1.0-smoothstep(0.04, 0.21, abs(f-0.09)));
  let foil = 1.0-smoothstep(0.012, 0.043 + aa, abs(f-0.485));
  let border = smoothstep(0.006, 0.055, abs(h));
  var metal = mix(dark, face, smoothstep(0.0, 0.45, abs(h)));
  metal = mix(metal, peak, smoothstep(0.36, 1.05, h));
  metal = mix(metal, face*0.5, smoothstep(0.0, 0.25, -h));
  metal *= (0.56 + 0.97*max(grazing, -0.29))*occlusion;
  metal += peak*(glint*0.52 + fresnel*0.18);
  let cut = gilt*(0.57 + 0.65*max(grazing, 0.0)) + vec3f(glint*0.61);
  metal = mix(metal, cut, border*clamp(foil + ridge*0.16, 0.0, 1.0));
  metal *= exposure * shadow;
  metal += gilt*foil*border*0.18;

  // Micro-punched dimples and brushing are fixed to the plate, not the lamp.
  let grid = pix / max(3.75, span / 102.0);
  let q = fract(grid + vec2f(0.5*fract(floor(grid.y)*0.5)*2.0, 0.0)) - 0.5;
  let d = length(q);
  let spot = 1.0 - smoothstep(0.075, 0.225, d);
  let pit = dot(q, lamp.xy)*2.4 - 0.17;
  metal += spot * pit * (0.2 + relief*0.36);
  let grain = hash(floor(pix))-0.5;
  let file = hash(floor(pix*vec2f(0.037,1.0)))-0.5;
  metal += vec3f(0.042*grain + 0.025*file);
  let margin = min(uv, 1.0-uv)*size;
  metal *= 0.49 + 0.51*smoothstep(0.0, 0.031*span, min(margin.x, margin.y));
  return vec4f(clamp(metal, vec3f(0), vec3f(1)), 1.0);
}`;

  function uniforms(state, canvas) {
    const a = state.azimuth * Math.PI / 180, b = state.lift * Math.PI / 180;
    const data = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
    data[0] = [canvas.width, canvas.height, styles.indexOf(state.style), state.cuts];
    data[1] = [Math.sin(a) * Math.cos(b), -Math.cos(a) * Math.cos(b), Math.sin(b), 0];
    state.field.forEach((h, i) => {
      data[2 + (i >> 4)][(i >> 2) & 3] |= Math.round(h * 63) << ((i & 3) * 6);
    });
    return data;
  }
  // A low-resolution, separately labelled CPU proof for unavailable/lost GPU.
  // Same control lattice and lamp; skips the shader's cast shadows and stipple.
  function proof(canvas, state) {
    const width = Math.max(1, Math.min(canvas.clientWidth, 660));
    const height = Math.max(1, Math.round(canvas.clientHeight * width / (canvas.clientWidth || 1)));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const buf = ctx.createImageData(width, height);
    const [dark, face, high, gold] = colors[state.style];
    const [lx, ly, lz] = uniforms(state, canvas)[1];
    const cap = x => Math.min(1, Math.max(0, x));
    const cubic = (a,b,c,d,t) => ((1-t)**3*a + (4-6*t*t+3*t*t*t)*b + (1+3*t+3*t*t-3*t*t*t)*c + t**3*d)/6;
    const field = state.field;
    const tap = (x, y) => field[Math.min(rows-1, Math.max(0,y))*cols + Math.min(cols-1, Math.max(0,x))];
    function sample(x,y) {
      const i = Math.floor(x), j = Math.floor(y);
      const row = k => cubic(tap(i-1,k),tap(i,k),tap(i+1,k),tap(i+2,k),x-i);
      return (cubic(row(j-1),row(j),row(j+1),row(j+2),y-j)-zero)/(1-zero);
    }
    const surface = new Float32Array(width*height);
    for (let y=0; y<height; y++) {
      const v = y/height;
      for (let x=0; x<width; x++) {
        const u = x/width;
        surface[y*width+x] = sample(u*(cols-1)+0.15*Math.sin(v*23+1.8*Math.sin(u*13)),
          v*(rows-1)+0.15*Math.sin(u*23+1.8*Math.sin(v*13)));
      }
    }
    for (let i=0; i<surface.length; i++) {
      const h=surface[i], f=h*state.cuts+0.79-Math.floor(h*state.cuts+0.79);
      const scale=Math.min(width,height)*(f>0.09 && f<0.52 ? 0.92 : 0.105);
      const nx=(h-(surface[i+1]??h))*scale, ny=(h-(surface[i+width]??h))*scale;
      const light=0.58+0.96*Math.max(-0.4,(nx*lx+ny*ly+lz)/Math.hypot(nx,ny,1));
      const rim=cap((0.098-Math.abs(f-0.485))*17);
      const level=cap(Math.abs(h)/0.42), top=cap((h-0.36)/0.63);
      for(let c=0;c<3;c++) {
        const base=(dark[c]+(face[c]-dark[c])*level)*(1-top)+high[c]*top;
        buf.data[i*4+c]=255*(base*light*(1-rim)+gold[c]*rim*(0.64+light*0.42));
      }
      buf.data[i*4+3]=255;
    }
    ctx.putImageData(buf,0,0);
  }
  return { wgsl, uniforms, proof, cols, rows, zero };
})();
