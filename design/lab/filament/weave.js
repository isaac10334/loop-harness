// A ribbon is a bank of continuous, twisted strands, sampled analytically.
// The derivative of its local thread coordinate sets the antialiasing footprint.
const weave = `
struct Params { data: array<vec4f,16>, }
@group(0) @binding(0) var<uniform> params: Params;
const tau = 6.2831853;
fn hash(n: f32) -> f32 {
  let p = fract(n * .1031);
  return fract(p * (p + 33.33) * (p + p));
}
fn bell(x: f32) -> f32 { return 1. / (1. + x*x); }

@fragment fn fs_main(@location(0) uv:vec2f) -> @location(0) vec4f {
  let pins = params.data[0];
  let ctl = params.data[1]; // resolution, tension, charge
  let hit = params.data[2]; // material, pluck position, deflection, excitation
  let travel = params.data[3].x;
  let cold = params.data[10].rgb;
  let warm = params.data[11].rgb;
  let hot = params.data[12].rgb;
  let gold = hit.x == 1.;
  let silk = hit.x == 2.;
  let u = (uv.x-pins.x)/(pins.z-pins.x);
  let t = clamp(u, 0., 1.);
  let arc = sqrt(4.*t*(1.-t));
  let loose = 1. - .81*ctl.z;
  let bend = min(t/hit.y, (1.-t)/(1.-hit.y));
  let dist = abs(t-hit.y) - travel;
  let surge = hit.w * (bell(dist*26.) + .28*bell((dist+.115)*42.));
  let bow = params.data[13];
  let wave = (bow.z-sin(t*tau+bow.y)*bow.x)*loose;
  let center = mix(pins.y,pins.w,t) + arc*wave + hit.z*bend;
  let span = arc*(.16+.84*loose);
  let speck = hash(dot(floor(uv*ctl.xy),vec2f(1.7,57.1)));
  var color = vec3f(.019,.027,.04) + .009*speck;
  let ca = length((uv-pins.xy)*ctl.xy);
  let cb = length((uv-pins.zw)*ctl.xy);
  let end = max(0.,max(pins.x-uv.x,uv.x-pins.z))*ctl.x;
  let halo = bell(end*.089);
  var glow = warm * (bell(ca*.067) + bell(cb*.067))*.76;
  var cloth = vec3f(0.);
  for (var i=0; i<6; i++) {
    let w = params.data[4+i]; // phase, turns, width, throw
    let phase = w.x + t*w.y*tau + .16*sin(t*11.+w.x) + hit.z*2.;
    let twist = cos(phase);
    let mid = center + w.w*span*sin(phase);
    let radius = .0008 + span*w.z*(.17+.83*abs(twist));
    let q = (uv.y-mid)/radius;
    let edge = abs(q);
    let falloff = max(abs(uv.y-mid)-radius*.48,0.);
    glow += mix(cold,warm,.45+.37*twist) * bell(falloff*27.) * .055 * halo;
    let count = select(20., 37., silk);
    let pitch = (q+.07*sin(3.*q+phase*1.1))*(count*.5);
    let aa = max(.03, fwidth(pitch));
    if (edge < 1.14) {
      let strand = floor(pitch+.5);
      let seed = hash(strand+f32(i)*51.71+68.);
      let d = abs(fract(pitch+.5)-.5);
      let core = 1.-smoothstep(0., min(.5,.09+aa*.62),d);
      let line = mix(core,.22,smoothstep(.52,1.3,aa));
      let mask = 1. - smoothstep(.87,1.13,edge);
      let fold = bell((q-.69*sin(phase*.71))*7.);
      let rim = bell((edge-.9)*16.);
      let facing = .5+.5*twist;
      let depth = .5+.5*cos(phase*1.7+q*.9);
      let shine = max(0.,cos(phase*1.32+q*1.83+seed*.48));
      var tint = mix(cold,warm,smoothstep(.13,.95,facing+.28*q));
      var fiber = line*(.19+seed*1.68) + .08*fold + .055*rim;
      if (gold) {
        let weft = .5+.5*cos(t*ctl.x*.97+q*7.+strand*3.14);
        fiber = (.21+.85*line) * (.25+.75*weft) * (.43+1.16*seed);
        tint = mix(cold,warm,.03+.56*depth+.38*shine);
      }
      if (silk) {
        fiber = .08+.27*line*seed+.39*fold+.19*rim;
        tint = mix(cold,warm,.5+.49*cos(phase+q*1.9));
      }
      let fill = (.39+.94*depth+.56*pow(shine,12.))*fiber;
      let sparkle = pow(hash(floor(t*ctl.x*.27)+strand*17.01),select(48.,138.,silk)) * line;
      let light = hot*(sparkle*.88 + pow(shine,22.)*fiber*.82 + surge*(.16+line));
      let opacity = select(.14,.62,gold||silk) * mask;
      cloth = cloth*(1.-opacity) + mask*(tint*fill+light);
    }
  }
  let energy = .16+1.66*ctl.w;
  let inside = step(0.,u)*step(u,1.);
  color += (glow*(.24+ctl.w+surge) + cloth*inside*(1.+surge))*energy;
  return vec4f(1.-exp(-color),1.);
}`;
