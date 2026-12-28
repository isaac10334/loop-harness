// One transparent pass. Header faces, polished bevels and tracking lights only;
// never texture the instrument readouts. Liquid's optical pass is separate.
const dockCoating = /* wgsl */ `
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
fn bell(x:f32) -> f32 { return exp(-x*x); }

// Two reflected strip lights over a dark work-hardened copper substrate.
// Long scratches stay in the metal as the light moves across it.
fn copper(p:vec2f, light:vec2f) -> vec3f {
  let brush = grain(floor(p * vec2f(.017,1.))) - .5;
  let tooth = grain(floor(p)) - .5;
  let facet = p.x+.71*p.y+brush*3.;
  let reflection = sin(facet*.0095 - light.x*.0021 + light.y*.0011);
  let flash = bell(reflection*2.9) + .54*bell(12.*(reflection-.21));
  let burnish = .46+.4*cos(facet*.031+light.x*.0018)+.14*sin(facet*.073);
  let base = mix(vec3f(.21,.063,.042),vec3f(.79,.28,.085),burnish);
  let hot = mix(base,vec3f(1.,.71,.43),min(flash,1.));
  return hot*(.92+.31*brush+.15*tooth)+vec3f(.36,.32,.30)*bell(reflection*18.);
}
fn coat(p:vec2f, light:vec2f, k:f32) -> vec3f {
  if (k < -.5) { return vec3f(.38,.69,.94); }
  if (k < .5) { return copper(p,light); }
  let r = p-light;
  let phase = p.x*.022+p.y*.013;
  let beam = .5+.5*cos(r.x*.018+r.y*.009+sin(phase)*.55);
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
  let landing = guide.z > 0. && dst >= 0. && dst < 41.;
  var box = vec4f(0.);
  for (var i = 0; i < i32(flags.x); i++) {
    let b = params.data[5+i];
    if (all(p>=b.xy) && all(p<b.xy+b.zw)) {box=b;}
  }
  let inset = edge(p,box);
  let y = p.y-box.y;
  let header = y <= flags.z;
  let wheel = params.data[11];
  let radius = length(p-wheel.xy);
  let onWheel = wheel.z > 0. && radius < wheel.z + 18.;
  let chrome = box.z>0. && inset>=0. && (header || inset<10.);
  if (!landing && !chrome && !onWheel) {return vec4f(0.);}

  let focus = bell(length(p-src.xy)/122.);
  let liquid = view.z < -.5;
  let ember = view.z == 0.;
  let ink = coat(p,src.xy,view.z);
  var colour = ink;
  var opacity = 0.;
  if (chrome) {
    let fall = clamp(y/flags.z,0.,1.);
    let glint = bell((inset-.55)*1.28);
    let bevel = exp(-inset*.52);
    let light = vec3f(1.,.96,.89);
    colour = mix(ink,light,.26*glint+.23*focus);
    opacity = (.18+.33*focus)*bevel + (.30+.33*focus)*glint;
    if (header) {
      let strip = bell((fall-.088)*20.)+.75*bell((fall-.95)*28.);
      let shoulder = smoothstep(82.,216.,p.x-box.x)*(1.-smoothstep(box.z-110.,box.z-38.,p.x-box.x));
      if (liquid) {
        // A narrow reflected key, not a wash over the tab labels.
        opacity += focus*(.046+.31*strip)+.062*strip;
      } else {
        let body = (.13+shoulder*.21+.09*focus)*(1.-fall*.6);
        opacity += body + .15*strip + .14*pow(fall,16.);
        if (ember) {
          let lip = .34*bell((y-2.2)*1.8)+.22*bell((y-flags.z+2.5)*1.5);
          opacity += shoulder*.16+.13*(1.-fall)+lip;
          colour += vec3f(.44,.26,.14)*lip;
        }
      }
    }
  }
  let cue = params.data[15].rgb;
  if (landing) {
    let ramp = exp(-dst*.11);
    colour = mix(ink,cue,.68) + .24*bell(dst*1.15);
    opacity = max(opacity,(.34+.31*focus)*ramp + .25*bell((dst-3.)*1.6));
  }
  if (onWheel) {
    let band = radius-wheel.z;
    var halo = bell(band/10.)*(.38+.43*focus) + .66*bell(band/1.1);
    let n = i32(flags.w);
    for (var j=0; j<n; j++) {
      let centers = params.data[12+j/2];
      let xy = select(centers.xy,centers.zw,j%2==1);
      let d = length(p-xy);
      let approach = bell(length(src.xy-xy)/(1.8*wheel.w));
      let hot = select(approach,1.,f32(j)==flags.y);
      let ring = bell((d-wheel.w)/7.)+.52*bell(d/wheel.w);
      halo = max(halo,hot*ring*.92+.08*bell(d/wheel.w));
    }
    colour = mix(ink,cue,.34+.42*focus);
    opacity = mix(halo,max(opacity,halo),smoothstep(-1.,1.,band));
  }
  let alpha = min(.92,opacity*view.w);
  return vec4f(clamp(colour,vec3f(0.),vec3f(1.))*alpha,alpha);
}`;
