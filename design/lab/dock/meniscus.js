// A moving meniscus between real plates. All distances in CSS pixels. The
// field, its screen-space normal and the premultiplied film share one pass.
const dockMeniscus = /* wgsl */ `
fn meniscus(p:vec2f) -> vec4f {
  let view = params.data[0];
  let grip = params.data[1];
  let flags = params.data[4];
  let load = params.data[11];
  let held = i32(flags.y);
  let plate = params.data[5+max(held,0)];
  let pressure = load.x;
  let weight = load.z; // one while held; relaxes with the landing spring
  let velocity = grip.zw;
  let speed = length(velocity);
  let light = load.y*bell(length(p-grip.xy)/116.);
  var skin = 1e4;
  var lift = 0.;
  if (held >= 0) {
    skin = panelDistance(p,plate,load.w);
    let local = (p-plate.xy)/max(plate.zw,vec2f(1.))*2.-1.;
    // The leading shoulder compresses; the trailing lip follows the hand.
    // Bow the middle of the free edge more than its two pinned corners.
    let bow = 1.-smoothstep(.08,1.,abs(local.x*local.y));
    let lag = max(0.,-dot(velocity,local))*(.28+1.45*bow);
    lift = weight*(.6+.82*pressure+lag+.72*light);
  }
  let moving = skin-lift;
  var rest = 1e4;
  var film = moving;
  var tension = 0.;
  for (var i=0; i<i32(flags.x); i++) {
    if (i==held) { continue; }
    let box = params.data[5+i];
    let d = panelDistance(p,box,14.);
    rest = min(rest,d);
    if (held<0 || max(d,moving)>104.) { continue; }

    // Project the grip onto the shared span. The short axis is the gap;
    // the long axis has a finite wetting site, even on very long seams.
    let lo = max(plate.xy,box.xy);
    let hi = min(plate.xy+plate.zw,box.xy+box.zw);
    let span = hi-lo;
    let mid = (lo+hi)*.5;
    let reach = max(span*.5-36.,vec2f(0.));
    let pin = mix(mid,grip.xy-velocity*13.,.68*load.y);
    let site = clamp(pin,mid-reach,mid+reach);
    let along = smoothstep(vec2f(-32.),vec2f(32.),span-span.yx);
    let snapped = select(0.,1.,i==i32(flags.w));
    let gap = -min(span.x,span.y);
    let width = (26.+11.*pressure+9.*snapped)*(.63+.37*smoothstep(1.,26.,gap));
    let pull = bell(length((p-site)*along)/width);
    let force = pull*smoothstep(-22.,0.,gap)*weight;

    // A quadratic smooth union local to this pair. At the midpoint between
    // parallel edges the depression is k/4, so the throat closes at gap=k/2.
    let k = (44.+24.*pressure+14.*snapped+5.*speed)*force;
    let overlap = max(0.,k-abs(d-moving));
    film = min(film,min(d,moving)-.25*overlap*overlap/max(.001,k));
    let near = 1.-smoothstep(16.,62.,max(d,moving));
    tension = max(tension,near*sqrt(force)*(.69+.31*snapped));
  }
  let raw = min(skin,rest);
  let field = min(rest,film);
  // A plate crossing another has a second, raised lip. Keep its normal
  // independent of the plates underneath (including their intervening gap).
  let layers = vec2f(field,moving);
  let dx = dpdx(layers)/dpdx(p.x);
  let dy = dpdy(layers)/dpdy(p.y);
  if (field > 1. || (raw < -9. && abs(moving)>9.)) { return vec4f(0.); }
  let joined = smoothstep(.1,1.5,min(moving,rest)-field);
  let over = (1.-joined)*smoothstep(-12.,0.,-rest)*weight*(1.-smoothstep(4.,9.,abs(moving)));
  let gradient = vec2f(dx.x,dy.x);
  // Distances contract at the saddle. Keep a finite line at the precise
  // frame of parting, when the field gradient goes to zero.
  let slope = max(.24,length(gradient));
  let n = mix(gradient/slope,vec2f(dx.y,dy.y),over);
  let depth = -field/slope;
  let front = weight*(1.-smoothstep(0.,5.,moving-rest));
  let activity = .07+.12*light+.39*front+.87*tension;
  let key = clamp(dot(n,vec2f(-.56,-.83)),-1.,1.);
  let pearl = vec3f(.89,1.,.99);
  let tint = mix(vec3f(.57,.62,1.),vec3f(.38,.94,.90),.5+.5*key);
  let shine = .66+.34*key*key;
  let edge = bell((depth-.42)/.88);
  let ridge = bell((moving+.48)/.92);
  let caustic = bell((depth-3.3)/1.34)*(.12+.17*shine);
  let lip = .72*shine*ridge+.12*bell((moving+2.8)/1.6);
  let rim = min(1.,mix(activity*(shine*edge+caustic),lip,over));
  let colour = mix(tint,pearl,max(edge,over*ridge)*(.49+.37*key));

  // Only fill newly wetted area. Let the native readouts show through the
  // clear interior, including when a plate rides above another plate.
  let wet = smoothstep(.05,2.,raw-field)*smoothstep(-6.,-.8,raw);
  let shoulder = over*smoothstep(-2.,.1,skin)*smoothstep(-.6,.75,-moving);
  let body = max(shoulder,wet*smoothstep(-.6,.75,depth));
  let pool = mix(vec3f(.085,.13,.19),tint,.06+.22*tension+.07*pressure+.12*bell((depth-6.)/3.));
  let alpha = body+(1.-body)*rim;
  let rgb = pool*body*(1.-rim)+colour*rim;
  return vec4f(rgb,alpha)*(min(1.,alpha*view.w)/max(.0001,alpha));
}`;
