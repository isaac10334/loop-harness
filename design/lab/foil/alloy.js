// Original analytic platter. Polar coordinates for groove pitch, reflected
// strip lights for specular edges, three approximate diffraction orders.
const alloy = /* wgsl */ `
struct Params { data: array<vec4f,16>, }
@group(0) @binding(0) var<uniform> params: Params;
const TAU = 6.28318530718;

fn bell(x: f32) -> f32 { return exp(-x*x); }
fn spectrum(x: f32) -> vec3f {
  let c = 0.5 + 0.5*cos(TAU*(vec3f(x) + vec3f(0.0, -0.32, -0.64)));
  return c*c;
}
fn noise(p: vec2f) -> f32 {
  let q = fract(vec3f(p.xyx)*vec3f(0.1031,0.1030,0.0973));
  let v = q + dot(q,q.yzx+33.33);
  return fract((v.x+v.y)*v.z)-0.5;
}

@fragment fn fs_main(@location(0) uv:vec2f) -> @location(0) vec4f {
  let p = 2.0*uv-1.0;
  let r = length(p);
  let px = max(fwidth(r),0.0001);
  let theta = atan2(p.x,-p.y);
  let turn = params.data[0].x;
  let cuts = params.data[0].y;
  let intensity = params.data[0].z;
  let material = params.data[0].w;
  let local = theta-turn;
  let grain = noise(p*1200.0);
  let base = params.data[1].rgb;
  let light = theta+0.66-0.24*sin(turn);
  let strip = bell(3.8*sin(light)) + 0.38*bell(7.0*sin(light-1.22));
  let chrome = 0.32+0.22*cos(4.0*light)+0.15*sin(7.0*light)+0.52*strip;

  // Polished chamfer, recessed strobe band and a finely knurled edge.
  if (r > 0.94) {
    let tick = pow(0.5+0.5*cos(local*216.0),2.0);
    var edge = 0.25+0.52*chrome+0.14*sin(r*840.0);
    if (r > 0.956 && r < 0.982) {
      edge = 0.10+chrome*(0.19+0.60*tick)+0.07*sin(r*980.0);
    }
    edge *= 1.0-0.86*smoothstep(0.993,1.0,r);
    return vec4f(mix(vec3f(0.94,0.95,0.97),base,0.33)*edge + 0.06*grain, 1.0);
  }
  // Central black anodized insert, raised lip and countersunk spindle.
  if (r < 0.293) {
    var value = 0.073+0.020*chrome+0.025*grain;
    if (r > 0.264) { value = 0.19+chrome*(0.4+0.28*sin(r*755.0)); }
    if (r < 0.066) { value = 0.36+0.55*chrome+0.18*cos(r*400.0); }
    if (r < 0.038) { value = 0.04+0.23*(1.0-chrome); }
    if (r < 0.027) { value = 0.024+0.2*p.y; }
    return vec4f(value*vec3f(0.96,0.98,1.03),1.0);
  }

  // A warped fan of thin spectral caustics. The light stays in studio space;
  // the second set of facets, finish variation and pitch rotate with the disc.
  let t = (r-0.293)/0.647;
  let warp = 0.11*sin(4.0*local+6.0*r)+0.024*sin(11.0*local-12.0*r);
  let facet = local+0.49+0.25*t+warp;
  let spread = sin(facet*2.0);
  let order = 0.62*spread+0.38*t+0.075*cos(5.0*light+t*7.0);
  let rays = 0.91*bell(spread*1.8)+0.15;
  let caustic = bell(sin(facet*2.0-0.37)*14.0);
  let flare = bell(sin(light+warp*0.36)*11.0);
  var film = 1.16*spectrum(order+0.02)*rays
           + 0.44*spectrum(1.86*order-0.16)*bell(sin(light-1.3+t*0.35)*3.3)
           + 0.21*spectrum(order+0.4)*bell(spread*2.6);
  if (material == 1.0) {
    film = film*vec3f(0.93,0.45,0.24) + vec3f(0.39*film.g,0.0,0.0) + vec3f(0.46,0.18,0.06)*rays;
  } else if (material == 2.0) {
    film = film*vec3f(0.23,0.76,1.15) + vec3f(0.018,0.083,0.46)*rays;
  }
  // Attenuate subpixel cuts instead of producing moiré when resized.
  let cycle = t*cuts;
  let visibility = 1.0-smoothstep(0.21,0.73,px*cuts/0.647);
  let cut = mix(0.52*sin(cycle*TAU/4.0),sin(cycle*TAU)+0.35*sin(cycle*TAU*2.0),visibility);
  let tracks = 0.5+0.5*sin(147.0*t+0.4*sin(t*15.0));
  let lands = 1.0-0.55*bell(sin(t*18.85)*24.0);
  let polished = 0.12+0.42*strip+0.08*cos(light*6.0)+0.045*tracks;
  var color = base*polished + intensity*film*(0.78+0.31*strip+0.16*tracks);
  color += mix(base,vec3f(1.0),0.46)*(0.63*flare+0.56*caustic*intensity);
  color *= (0.94+0.17*cut+0.13*grain)*lands;
  color += 0.04*grain;
  return vec4f(color,1.0);
}`;
