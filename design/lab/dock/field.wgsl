// Dock extension of Liquid Layout's field (Vercel, MIT; ../liquid/vgpu/LICENSE).
// Same four-vector primitive layout and rgba16float output. Green carries
// unsmoothed distance to the closest slice, red the merged contour.
struct Field {
  viewport:vec2f,
  count:u32,
  time:f32,
  prims:array<vec4f,128>,
}
@group(0) @binding(0) var<uniform> field:Field;

fn rounded(p:vec2f,half:vec2f,corner:f32)->f32 {
  let r=min(corner,min(half.x,half.y));
  let q=abs(p)-half+r;
  return length(max(q,vec2f(0)))+min(max(q.x,q.y),0.)-r;
}

// Independent bows travel down the free edges; attenuation at both ends
// preserves each corner. Phase is driven by the drag clock, never by idle.
fn bow(v:vec2f,seed:f32,amp:f32)->vec2f {
  let sides=smoothstep(vec2f(-.3),vec2f(.3),v);
  let t=field.time;
  let angles=vec4f(0.,2.1,4.2,5.3);
  let edges=amp*(.62+.26*sin(t*vec4f(.53,.61,.47,.71)+seed+angles)
                    +.12*sin(t*vec4f(1.13,.97,1.31,1.07)+1.7*seed+angles));
  let along=1.+.35*sin(vec2f(.37,.41)*t+vec2f(1.3,.7)*seed)*v.yx
              +.4*sin(vec2f(4.4,4.9)*v.yx+vec2f(.29,.23)*t+vec2f(2.,2.6)*seed);
  return mix(edges.xz,edges.yw,sides)*max(vec2f(0.),1.-v.yx*v.yx)*along;
}

@fragment fn fs_main(@location(0) uv:vec2f)->@location(0) vec4f {
  let p=uv*field.viewport;
  let mode=field.prims[1].z;
  var d=4096.;
  var nearest=4096.;
  var previousK=1.;
  var tint=vec2f(0.);
  for (var i=0u;i<min(field.count,32u);i++) {
    let a=field.prims[i*4u];
    let b=field.prims[i*4u+1u];
    let c=field.prims[i*4u+2u];
    let f=field.prims[i*4u+3u];
    let local=p-a.xy;
    var half=max(a.zw,vec2f(.01));
    let k=max(1.,max(previousK,b.y));
    if (abs(local.x)-half.x>d+k+40. || abs(local.y)-half.y>d+k+40.) {continue;}
    if (f.w>0.) {half+=bow(clamp(local/half,vec2f(-1.),vec2f(1.)),c.x,f.w);}
    var dist=rounded(local,half,b.x)+f.x;
    if (mode==8.) {
      // A comb of raised peaks crowds the rim near the magnetic pole.
      let pole=1.-smoothstep(12.,186.,distance(p,c.yz));
      let tangent=select(local.x,local.y,abs(local.x)-half.x>abs(local.y)-half.y);
      let tooth=pow(.5+.5*cos(tangent*.34),3.);
      dist-=pole*c.w*tooth;
    }
    if (mode==13.) {
      let granule=fract(52.982*fract(dot(floor(p),vec2f(.06711,.005837))));
      dist+=granule*1.8;
    }
    if (mode==15. || mode==16.) {
      let press=1.-smoothstep(0.,96.,distance(p,c.yz));
      dist+=press*c.w*select(.36,.98,mode==15.);
    }
    nearest=min(nearest,dist);
    var colour=vec2f(b.w,f.y);
    if (mode==3.) {
      // A cut crystal: four planar bevels and four diagonal facets.
      // Select by surface normal, so the glint changes at the cut itself.
      let side=abs(local)-half;
      let edge=max(side.x,side.y);
      let corner=(side.x+side.y+min(b.x,min(half.x,half.y)))*.7071068;
      dist=max(edge,corner)+f.x;
      let facet=select(select(-.04,.06,side.x>side.y),.19,corner>edge);
      let band=1.-smoothstep(2.,16.,-dist);
      colour.x+=facet*band;
      colour.y*=1.+band*select(.1,.7,corner>edge);
    }
    let h=clamp(.5+.5*(dist-d)/k,0.,1.);
    d=mix(dist,d,h)-k*h*(1.-h);
    previousK=mix(b.y,previousK,h);
    // Do not interpolate flavor hues through a rainbow. Press two separate
    // cut faces together inside their shared, softly rounded silhouette.
    tint=mix(colour,tint,select(h,smoothstep(.44,.56,h),mode==4.));
  }
  let outer=field.prims[3].z-1.;
  if (outer>0.) {
    // Pool keeps the negative space of the *union*, not the bounding box.
    // Intersect, never add: clip the excess where two collinear banks meet.
    // Deep inside, even a T junction is below the reach of the optical rim.
    let bounds=field.prims[2];
    let edge=rounded(p-bounds.xy,bounds.zw,field.prims[1].x)-select(0.,6.,mode==0.);
    let h=clamp(.5+.5*(edge-d)/12.,0.,1.);
    d=mix(d,mix(d,edge,h)+12.*h*(1.-h),outer);
  }
  return vec4f(clamp(d,-256.,256.),clamp(nearest,-256.,256.),tint);
}
