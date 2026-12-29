// Compiled after the shared Liquid Layout optical functions. Because the
// instruments live in HTML, the cue rack's lifted-layer uniforms are free:
// panelHue = material id, panelEnergy = optical gain, panelLift = ripples or softness.
// Glass passes field alpha to gridShade, including the control-driven bezel reach.
fn grain(p:vec2f)->f32 {
  var q=fract(vec3f(p.xyx)*vec3f(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
fn stripe(x:f32,w:f32)->f32 {
  let t=x/w;
  return exp(-t*t);
}

fn jelly(f:vec4f)->vec3f {
  let diff=vec3f(f.ba,0.);
  return diff+1.-max(max(diff.x,diff.y),0.);
}

// The top and the base use two projections of the same moving footprint.
// Light transmitted through the tall cut face pools at the foot of the slice.
fn slice(uv:vec2f,f:vec4f,floorColour:vec3f,gain:f32)->vec3f {
  let p=uv*shade.viewport;
  let offset=vec2f(2.,5.+gain*3.4)/shade.viewport;
  let base=fieldAt(uv-offset);
  let lip=fieldAt(uv+.39*offset);
  let pigment=jelly(lip);
  let depth=max(0.,-lip.r);
  let grad=gradientAt(uv+.39*offset).xy;
  let rim=rimAt(lip.r,grad);
  let shine=max(0.,dot(rim.normal,vec2f(-.43,-.90)));
  let light=1.-smoothstep(0.,360.,distance(p,shade.light.xy));
  let strength=.33+.55*gain;
  let body=pigment*(.032+.018*light)*strength+vec3f(.004,.002,.004);
  let dye=vec3f(.009)+pigment*(.055+.11*gain);
  let side=jelly(base)*(.06+.23*stripe(base.r+2.,1.6)+.16*stripe(lip.r-1.,1.8))*strength;
  let wall=mix(floorColour,side,coverage(base.r));
  let border=dye*(.64*stripe(depth,8.)+.68*stripe(depth-6.,1.6));
  let line=(.08+.92*shine)*stripe(depth-1.8,1.15)*rim.strength;
  let caustic=pow(max(0.,rim.normal.y),4.)*stripe(depth-4.,4.);
  let sheen=vec3f(.56,.43,.35)*line*(.6+light)+pigment*.21*caustic;
  // Delicate compression line where two tops meet under the jelly.
  let soft=shade.panelLift;
  let seam=smoothstep(4.,18.,depth)*stripe(lip.g-3.,6.+3.*soft);
  let bevel=vec3f(.15,.10,.07)*stripe(lip.g+.7,1.4+2.*soft);
  let wallTint=jelly(f)*(.044+.18*stripe(f.g-3.,2.8+3.*soft));
  let pressed=soft*smoothstep(1.,9.,lip.g-lip.r);
  let face=body+(border+sheen*strength)*(1.-.68*pressed)+seam*(bevel+wallTint)*(1.-.78*soft);
  return mix(wall,face,coverage(lip.r));
}

// Sand gathers against the lower rail. A passing finger parts the grains
// and builds a small ridge that settles back into the same dry bed.
fn sand(p:vec2f,rim:Rim,gain:f32)->vec3f {
  let q=p-shade.light.xy;
  let radius=length(q);
  let wake=1.-smoothstep(0.,1.,shade.light.z);
  let scour=wake*stripe(radius,29.);
  let mound=wake*stripe(radius-38.,11.);
  let drift=p-q*(.65*scour);
  let grit=grain(floor(drift*shade.dpr));
  let quartz=grain(floor(drift*.69));
  let wind=sin(.036*drift.x+.023*drift.y)+.47*sin(.091*drift.x-.043*drift.y);
  let depth=max(0.,rim.depth);
  let foot=max(0.,rim.normal.y)*rim.strength;
  let height=(5.+foot*(5.+2.5*wind)+1.4*wind+5.*mound)*(1.-.68*scour);
  let lee=depth-height+.85*(grit-.5);
  let bank=1.-smoothstep(-2.,3.,lee);
  let crest=stripe(lee+.9,1.25);
  let ripple=sin(depth*.91+1.8*wind);
  let fleck=smoothstep(.86,.99,grit)*quartz;
  let ochre=mix(vec3f(.68,.30,.105),vec3f(1.,.64,.31),.32*quartz+.5*crest);
  let bed=vec3f(.026,.016,.012)+vec3f(.010,.006,.003)*(grit+.21*wind);
  let relief=bank*(.13+.034*grit+.026*ripple+.075*fleck)+.15*crest;
  let dust=stripe(depth,23.)*(.007+.012*fleck)+mound*.04;
  return bed+gain*ochre*(relief+dust)*(1.-.82*scour);
}

fn specimen(uv:vec2f,f:vec4f,mode:u32)->vec3f {
  let outside=backdropAt(uv)*(1.-shadowAt(uv));
  let gain=shade.panelEnergy;
  if (mode==3u) {return slice(uv,f,outside,gain);}
  if (f.r>1.) {return outside;}
  let p=uv*shade.viewport;
  let q=p-shade.light.xy;
  let rim=rimAt(f.r,gradientAt(uv).xy);
  let s=max(0.,rim.depth);
  let edge=stripe(s-1.3,1.6);
  let speck=grain(floor(p*shade.dpr));
  let light=1.-smoothstep(0.,420.,length(q));
  var surface=vec3f(0.);
  switch mode {
    case 4u: {
      // Mica platelets align along the pointer's moving magnetic band.
      let cat=stripe(q.x-.47*q.y+.0003*q.y*q.y,78.);
      let flecks=smoothstep(.81,.99,speck)*grain(floor(p*.8));
      let pearl=mix(vec3f(.25,.12,.29),vec3f(1.,.58,.29),cat);
      surface=vec3f(.008,.002,.007)+pearl*(.035+gain*(.03*cat+.17*flecks*(.08+cat)+edge*.22));
    }
    case 5u: {
      let honey=vec3f(.95,.44,.07);
      let glow=stripe(s,20.)*(.26+.74*light);
      let wax=vec3f(.66,.41,.16)*(.037+.004*speck);
      let transmission=honey*(.14*glow+.042*light);
      surface=wax+gain*(transmission+vec3f(.16,.12,.065)*edge);
    }
    case 6u: {surface=sand(p,rim,gain);}
    default: {surface=gridShade(uv,f);}
  }
  return mix(outside,surface,coverage(f.r));
}

// A refracted shallow floor, crossed caustics and a finite wave packet.
// The pointer supplies the disturbance; still water needs no idle frames.
fn water(uv:vec2f,f:vec4f)->vec3f {
  let glass=gridShade(uv,vec4f(f.rg,.525,f.a));
  if (f.r>1.) {return glass;}
  let p=uv*shade.viewport;
  let q=p-shade.light.xy;
  let radius=length(q);
  let age=shade.light.z;
  let phase=radius*.17-26.*age;
  let wake=shade.panelLift*(1.-age)*stripe(radius-190.*age,94.);
  let ripple=sin(phase)*wake;
  let flow=sin(p.yx*vec2f(.041,.028)+sin(p*vec2f(.018,.022))*2.+ripple);
  let bend=flow*2.6+q/max(radius,1.)*ripple*14.;
  let floorLight=backdropAt(uv+bend/shade.viewport)-backdropAt(uv);
  let depth=max(0.,-f.r);
  let shoal=exp(-depth*.026);
  let caustic=stripe(flow.x+flow.y*.76,.14);
  let glint=stripe(depth-2.2,1.05)*(.48+.23*flow.x+.21*flow.y);
  let blue=vec3f(.10,.69,.87);
  let refraction=stripe(f.g-1.,5.+4.*f.b)*smoothstep(6.,25.,depth)*(1.-f.b);
  let light=blue*(.011+.038*shoal+.026*caustic*(.27+shoal)+.06*max(0.,ripple)+.034*refraction);
  let crest=vec3f(.45,.95,1.)*(glint+.042*wake*stripe(cos(phase),.32));
  return glass+coverage(f.r)*shade.panelEnergy*(light+crest+.67*floorLight);
}

@fragment fn fs_main(@location(0) uv:vec2f)->@location(0) vec4f {
  let here=fieldAt(uv);
  if (shade.panelHue==1.) {return vec4f(max(water(uv,here),vec3f(0.)),1.);}
  let mode=u32(shade.panelHue);
  var colour=vec3f(0.);
  if (mode<3u) {colour=gridShade(uv,here);}
  else {colour=specimen(uv,here,mode);}
  if (mode==0u || mode==5u) {
    let soft=shade.light.z;
    let join=smoothstep(6.,26.,-here.r)*stripe(here.g-2.,5.+6.*soft);
    colour+=tint(here.b)*(.036-.033*soft)*shade.panelEnergy*join;
  }
  return vec4f(max(colour,vec3f(0.)),1.);
}
