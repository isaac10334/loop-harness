// Liquid Layout's seven passes with a Dock-specific distance field. The glass
// is the whole instrument shell; text and live controls stay in the DOM.
import { init, clock, surface, frame } from 'vgpu';
import { createPipeline, MAX_PRIMS } from '../liquid/vgpu/liquid-pipeline';

const hues={presets:267, wave:16, phase:171, tone:44, seq:206, master:143};
// Shared ids with field.wgsl and materials.wgsl. The three extra shade
// uniforms that describe Liquid Layout's flying card now drive its finish.
const modes={liquid:0,pool:1,prism:2,jello:3,mica:4,aerogel:5,wax:6};
const flavours={presets:.755,wave:.025,phase:.48,tone:.09,seq:.57,master:.39};

function glassScene(pipeline) {
  const data=new Float32Array(MAX_PRIMS*16);
  let time=0;
  // A damped oscillator only deforms the Jello boundary. The tab, hit zone
  // and contents never inherit the overshoot, including during a reversal.
  let flex=0,velocity=0,previous=0;
  return ({panels,style,intensity,key,vx,vy,pressure,dt,rigid,rim,age})=>{
    const pool=style==='pool', cut=style==='prism';
    const magnitude=Math.hypot(vx,vy), speed=Math.min(1,magnitude/2);
    const t=Math.min(1,intensity), over=Math.max(0,intensity-1);
    const mode=modes[style];
    if (style==='jello' && dt) {
      const impulse=vx*.57+vy*.43;
      velocity+=115*(impulse-previous);previous=impulse;
      const angle=dt*31, decay=Math.exp(-10*dt);
      const a=flex,b=(velocity+10*flex)/31;
      flex=decay*(a*Math.cos(angle)+b*Math.sin(angle));
      velocity=decay*31*(b*Math.cos(angle)-a*Math.sin(angle))-10*flex;
    } else flex=velocity=previous=0;
    time+=dt*(4+speed*5);
    let count=0;
    const card=panels.at(-1);
    // Stretch a rounded tongue from each facing bank before adding the
    // moving card. Its root stays embedded as the tip thins and recedes.
    // A wide flat seam then splits at the ends first, never all at once.
    function stretch(bank,hue,axis) {
      if (count>=MAX_PRIMS-1) return;
      const along=1-axis;
      const forward=card.box[axis]>bank[axis];
      const root=bank[axis]+(forward ? bank[axis+2] : 0);
      const gap=forward ? card.box[axis]-root : root-card.box[axis]-card.box[axis+2];
      const lo=Math.max(bank[along],card.box[along]);
      const hi=Math.min(bank[along]+bank[along+2],card.box[along]+card.box[along+2]);
      const limit=205+over*72;
      if (gap<22 || gap>=limit || hi-lo<8) return;
      const gain=t*t*card.lift*Math.min(1,(hi-lo-8)/120,(limit-gap)/63);
      const reach=Math.min(78+over*46,(gap-22)*.69)*gain;
      const radius=Math.min((hi-lo)*.4,Math.max(18,94-gap*.45));
      const u=root+(forward?1:-1)*(reach*.5-radius);
      const v=(lo+hi)*.5+Math.min(42,(hi-lo)*.1)*(along===1?vy:vx);
      const size=radius+reach*.5;
      data.set([
        ...(axis===0 ? [u,v,size,radius] : [v,u,radius,size]),
        radius,38,mode,hue, 0,0,0,0, 38*(1-gain),t*.85,1,0,
      ],count++*16);
    }
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,banks=0,area=0;
    const softness=(rim?.soften || 0)/100;
    for (const [i,{box,voice,lift,contact,bank,signal}] of panels.entries()) {
      if (count>=MAX_PRIMS-1) break;
      const [left,top,w,h]=box;
      if (bank) {
        banks++;
        // Layout allocates integer CSS pixels. Fractional display scaling
        // perturbs DOMRect sizes by hundredths; multiplying those raw sizes
        // can flip the entire lighting model as one divider moves. Only
        // quantize the tiling test, never the actual surface or motion.
        area+=(Math.round(w)+18)*(Math.round(h)+18);
        x0=Math.min(x0,left);y0=Math.min(y0,top);
        x1=Math.max(x1,left+w);y1=Math.max(y1,top+h);
      }
      const source=(hues[voice] ?? 198)/360;
      const hue=style==='jello' ? flavours[voice] ?? source : pool ? .525 : cut ? .51+.14*source : source;
      const load=lift*(168+48*pressure+22*speed);
      // Optical gain has a ceiling for readability. Beyond Wild, spend
      // intensity on physical reach, edge curvature and adhesion instead.
      let k=2+t**1.8*(54+load)+over*(62+lift*101);
      let corner=24+lift*t*13;
      let wobble=dt ? lift*t*(9+6*speed+over*3) : 0;
      let energy=t*(.65+lift*1.15+contact*.22);
      if (pool) {
        k=96+t*46+over*96+lift*(90+pressure*32);
        corner=32+t*5+over*6;
        energy=t*(.86+lift*.5);
      } else if (style==='jello') {
        k=36+intensity*19+lift*(73+pressure*42)*rim.stretch/100;
        corner=12+3*t+lift*(8+pressure*6);
        wobble=lift*t*(Math.min(19,Math.abs(flex)*1.9)+speed*4);
      } else if (style==='aerogel') {
        // The porous face caves in locally without drawing its neighbours in.
        k=1;corner=26;wobble=0;
      } else if (style==='wax') {
        // A firm edge until compressed; even soft wax only bonds up close.
        const yieldAmount=lift*t*Math.max(0,(pressure-.35)/.65);
        k=8+yieldAmount*(46+8*over);
        corner=19+yieldAmount*10;wobble=0;
      } else if (rigid) {
        k=1;corner=cut ? 11+intensity*8 : 15;wobble=0;
        energy=t*(.5+lift*.45);
      }
      // Softer contact buries the bevel without rounding off the free face.
      if (bank) k+=softness*t*(pool ? 36 : style==='jello' ? 16 : 44);
      // Glass reuses the four floats otherwise reserved for the Aerogel dent.
      const [a,b,c,d]=style==='aerogel' ? [key?.x ?? -500,key?.y ?? -500,5+intensity*7,lift*pressure*t]
        : signal ?? [.5,.5,.5,.5];
      data.set([
        left+w/2,top+h/2,w/2,h/2,
        corner,k,mode,hue,
        i*2.39996,a,b,c, 0,energy,d,wobble,
      ],count++*16);
    }
    // Keep all seated panels contiguous. Extra tongues belong to the free
    // surface, not the perimeter. The final uniform slot is never a panel.
    if (card?.lift && style==='liquid') {
      for (const {box,voice} of panels.slice(0,-1)) {
        const hue=(hues[voice] ?? 198)/360;
        stretch(box,hue,0);stretch(box,hue,1);
      }
    }
    const contour=(MAX_PRIMS-1)*16;
    const tiled=banks && area===(Math.round(x1-x0)+18)*(Math.round(y1-y0)+18);
    data[contour+4]=tiled && rim ? 1 : 0;
    if (banks) data.set([(x0+x1)/2,(y0+y1)/2,(x1-x0)/2,(y1-y0)/2],contour+8);
    data.set([banks && rim ? rim.smooth/100 : 0,rim?.radius || 0,banks,softness],contour+12);
    pipeline.setLook({
      refraction:2+(cut?22:45)*t**1.5+over*22,
      dispersion:(pool ? .24 : cut ? .37 : .64)*t*t+over*.08,
      bloom:mode>=3 ? .18*t+.06*over : (cut ? .55 : pool ? 1.25 : 1.8)*t*t+over*.28,
      lens:cut ? 9+over*2 : 12+11*t+over*4,
    });
    pipeline.update({
      liquid:{data,count,flow:time,minCorner:pool?32:24,panelHue:mode,panelEnergy:t+.48*over,
        panelLift:pool ? rim.ripples/100 : softness},
      light:[key?.x ?? innerWidth*.24,key?.y ?? 0,pool ? age : softness],dim:0,
    });
    return Math.abs(flex)>.07 || Math.abs(velocity)>2;
  };
}

window.createDockFinish=async (canvas,{onError,onResize})=>{
  const gpu=await init();
  const dispose=()=>{if (!gpu.disposed) gpu.dispose();};
  const fail=error=>{
    if (gpu.disposed) return;
    dispose();onError(error);
  };
  try {
    gpu.onError(fail);gpu.lost.then(fail);
    const output=surface(gpu,canvas,{dpr:[1,1.5]});
    const pipeline=createPipeline(gpu,output.size,output.dpr);
    const update=glassScene(pipeline);
    output.onResize(({width,height,dpr})=>{pipeline.resize([width,height],dpr);onResize();});
    await pipeline.prewarm(output);
    return {
      dispose,
      draw(scene) {
        if (gpu.disposed) return;
        try {
          clock(gpu).advance(scene.dt);
          const ringing=update(scene);
          frame(gpu,f=>pipeline.encode(f,output));
          return ringing;
        } catch(error) {fail(error);}
      },
    };
  } catch(error) {dispose();throw error;}
};
