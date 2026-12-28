// Compiled after the shared Liquid Layout optical functions. Because the
// instruments live in HTML, the cue rack's lifted-layer uniforms are free:
// panelHue = material id, panelEnergy = optical gain, panelLift = drag speed.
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
  // Delicate compression line where two tops meet under the gel.
  let soft=shade.panelLift;
  let seam=smoothstep(4.,18.,depth)*stripe(lip.g-3.,6.+3.*soft);
  let bevel=vec3f(.15,.10,.07)*stripe(lip.g+.7,1.4+2.*soft);
  let wallTint=jelly(f)*(.044+.18*stripe(f.g-3.,2.8+3.*soft));
  let pressed=soft*smoothstep(1.,9.,lip.g-lip.r);
  let face=body+(border+sheen*strength)*(1.-.68*pressed)+seam*(bevel+wallTint)*(1.-.78*soft);
  return mix(wall,face,coverage(lip.r));
}

// A synthetic two-strip softbox and a dark horizon reflected in a rolled
// metal surface. The reflected environment runs across a joined neck.
fn mirror(s:f32,n:vec2f,p:vec2f,gain:f32,magnetic:bool)->vec3f {
  let bend=1.-smoothstep(0.,12.+gain*4.,s);
  let q=(p-shade.light.xy)/shade.viewport;
  let turn=bend*2.3+dot(n,vec2f(.73,1.24))+.43*sin(5.*q.x+2.*q.y);
  let horizon=.5+.5*sin(turn*1.45+q.y*2.);
  let silver=vec3f(.61,.76,1.0)*stripe(horizon-.82,.11)+vec3f(1.,.83,.61)*stripe(horizon-.36,.048);
  let hot=stripe(s-1.2,.86)+.5*stripe(s-6.8,.65);
  let body=vec3f(.005,.007,.011)+vec3f(.016,.019,.025)*stripe(q.y+.48*q.x,.13);
  let dark=select(1.,.32,magnetic);
  return body*dark+(.2+.5*gain)*(bend*silver*dark+vec3f(.52,.71,.91)*hot);
}

fn specimen(uv:vec2f,f:vec4f,mode:u32)->vec3f {
  let outside=backdropAt(uv)*(1.-shadowAt(uv));
  let gain=shade.panelEnergy;
  if (mode==4u) {return slice(uv,f,outside,gain);}
  if (f.r>1.) {return outside;}
  let p=uv*shade.viewport;
  let q=p-shade.light.xy;
  let rim=rimAt(f.r,gradientAt(uv).xy);
  let s=max(0.,rim.depth);
  let incidence=dot(rim.normal,vec2f(-.39,-.92));
  let edge=stripe(s-1.3,1.6);
  let bevel=stripe(s,12.);
  let speck=grain(floor(p*shade.dpr));
  let light=1.-smoothstep(0.,420.,length(q));
  var surface=vec3f(0.);
  switch mode {
    case 5u,8u: {
      surface=mirror(s,rim.normal*rim.strength,p,gain,mode==8u);
      if (mode==5u) {
        // Reflections follow the shell. Internal contact is a shallow
        // brushed roll, never another mirror facing back into the shell.
        let soft=shade.panelLift;
        let contact=smoothstep(6.,25.,s)*stripe(f.g+1.,6.+soft*4.);
        let roll=.04+.16*stripe(f.g+2.,1.6+soft*2.);
        surface+=vec3f(.62,.78,.96)*contact*roll*gain*(1.-.84*soft);
      }
    }
    case 6u: {
      // Dichroic resin: a moving interference order across the clear body,
      // with the complementary wavelength reappearing through its bevel.
      let wave=length(q*vec2f(.75,1.))*.002+.18*sin(p.y*.022+p.x*.009);
      let film=tint(.55+.57*sin(wave*4.)+.24*bevel*incidence);
      let reverse=tint(.93+wave-.31*incidence*bevel);
      surface=outside+film*(.014+.022*light)*gain+reverse*.012;
      surface+=gain*(film*.37*bevel+reverse*.32*stripe(s-7.,2.)+.35*edge);
    }
    case 7u: {
      // Ground glass diffuses the floor instead of resolving the grid.
      let scatter=vec2f(speck,grain(floor(p.yx)+41.))-.5;
      let salt=vec3f(.46,.94,.84);
      let sand=(speck-.5)*.021*gain;
      let frost=bevel*.06+stripe(s-2.,2.4)*.078;
      surface=.48*backdropAt(uv+scatter*12./shade.viewport)+salt*(.017+.018*light+sand);
      surface+=gain*frost*(salt+.28*incidence+.28*scatter.x);
    }
    case 9u: {
      let shear=shade.panelLift;
      let cream=mix(vec3f(.49,.75,.18),vec3f(.92,1.,.69),shear);
      surface=cream*(.026+.01*light+gain*(.13*bevel+.18*edge));
      surface+=shear*vec3f(.15)*stripe(s-7.,.78);
    }
    case 10u: {
      // Mica platelets align along the pointer's moving magnetic band.
      let cat=stripe(q.x-.47*q.y+.0003*q.y*q.y,78.);
      let flecks=smoothstep(.81,.99,speck)*grain(floor(p*.8));
      let pearl=mix(vec3f(.25,.12,.29),vec3f(1.,.58,.29),cat);
      surface=vec3f(.008,.002,.007)+pearl*(.035+gain*(.03*cat+.17*flecks*(.08+cat)+edge*.22));
    }
    case 11u: {
      // Pooled celadon glaze at the lip; exposed biscuit below the foot.
      let clay=vec3f(.64,.37,.19);
      let glaze=vec3f(.36,.67,.52);
      let core=.038+.009*speck+.014*light;
      let spec=stripe(s-2.,1.15)*pow(max(0.,incidence),4.);
      surface=glaze*(core+.04*bevel)+gain*vec3f(.39,.42,.37)*spec;
      surface+=gain*stripe(s-1.6,1.6)*clay*max(0.,-incidence)*.23;
    }
    case 12u: {
      // Blue scattered light in a cloudy core, warmer light in transmission.
      let cloud=.5+.25*sin(.017*p.x+.009*p.y)+.25*sin(.031*p.y-.01*p.x);
      let haze=stripe(s,34.)*(.32+.68*cloud);
      let sky=vec3f(.19,.48,1.);
      surface=outside+sky*(.013+.019*cloud+.003*speck);
      surface+=gain*(sky*haze*(.12+.11*light)+vec3f(.27,.09,.04)*edge*max(-incidence,0.));
    }
    case 13u: {
      // Field BA follows each slipping band, not the screen or drag clock.
      let grit=grain(floor(f.ba));
      let track=1.-smoothstep(34.,158.,length(q));
      let rake=sin(f.a*.63+q.x*.21+.0009*q.x*q.x+grit*.8)*track;
      let grains=grain(floor(f.ba*.5))*grit;
      let cut=bevel*(.059+.10*grains);
      surface=vec3f(.97,.58,.29)*(.026+.014*rake+.048*grains+gain*cut);
      surface*=1.+.39*bevel*incidence;
    }
    case 14u: {
      // A satin anodized plane with a narrow, polished edge break.
      let sweep=stripe(q.x+.26*q.y,172.);
      let anodized=vec3f(.45,.58,.84);
      surface=anodized*(.025+.012*speck+.019*gain*sweep);
      surface+=vec3f(.26,.33,.44)*gain*(stripe(s-1.,.72)+.15*stripe(s-4.,.8));
      surface*=1.+bevel*incidence*.43;
    }
    case 15u,16u: {
      let squishy=mode==15u;
      let dent=1.-smoothstep(0.,select(52.,96.,squishy),length(q));
      let rubber=select(vec3f(.38,.57,.54),vec3f(.61,.33,.86),squishy);
      let diffuse=.036+.004*speck+.014*light;
      let rolled=bevel*(.039+.037*incidence);
      let press=dent*(q.y*.0017-.018);
      surface=rubber*max(.003,diffuse+gain*(rolled+press));
      if (squishy) {surface+=gain*vec3f(.19,.14,.24)*stripe(s-5.,4.)*(.64+.36*incidence);}
    }
    case 17u: {
      let honey=vec3f(.95,.44,.07);
      let glow=stripe(s,20.)*(.26+.74*light);
      let wax=vec3f(.66,.41,.16)*(.037+.004*speck);
      let transmission=honey*(.14*glow+.042*light);
      surface=wax+gain*(transmission+vec3f(.16,.12,.065)*edge);
    }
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
  if (mode<4u) {colour=gridShade(uv,here);}
  else {colour=specimen(uv,here,mode);}
  if (mode==0u || mode==2u || mode==6u || mode==9u || mode==17u) {
    let soft=shade.light.z;
    let join=smoothstep(6.,26.,-here.r)*stripe(here.g-2.,5.+6.*soft);
    colour+=tint(here.b)*(.036-.033*soft)*shade.panelEnergy*join;
  }
  return vec4f(max(colour,vec3f(0.)),1.);
}
