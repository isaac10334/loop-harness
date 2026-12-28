// node design/lab/dock/check-glass.cjs after building finish/dist/dock.js.
// Optional CAPTURE=1 and CAPTURE_DIR for offline Edge screenshots.
const { chromium } = require('../../../ui/node_modules/playwright-core');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { tmpdir } = require('node:os');
const path = require('node:path');

// Run in Edge, using two real panels without the gesture spring. Compare the
// same gap at rest and in hand, not an RGB golden file or the DOM styling.
function installFixture() {
  const a=document.getElementById('p-wave'), b=document.getElementById('p-seq');
  for (const el of document.querySelectorAll('main .panel,.seam')) {
    el.hidden = el!==a && el!==b;
    if (!el.hidden) Object.assign(el.style,{left:'150px',top:'180px',width:'470px',height:'320px'});
  }
  const probe=document.createElement('canvas');
  probe.width=1; probe.height=480;
  const ctx=probe.getContext('2d',{willReadFrequently:true});
  let floor;
  window.pose = async ({gap,pressure=0,vx=0,vy=0,mode='held'}) => {
    b.classList.toggle('held',mode==='held');
    b.classList.toggle('arriving',mode==='arriving');
    b.style.left=a.offsetLeft+a.offsetWidth+gap+'px';
    const r=a.getBoundingClientRect(), s=b.getBoundingClientRect();
    window.dockFlow=mode==='rest' ? null : {x:s.left+30,y:s.top+s.height/2,vx,vy,pressure};
    const work=window.flushWork();

    // Read the opaque compositor output before presentation. A glow alone
    // must not qualify as a bridge: also inspect the GPU's distance field.
    const x=Math.round(r.right), y=Math.round(r.top-80), mid=Math.floor(gap/2);
    ctx.drawImage(document.getElementById('alloy'),-x-mid,-y);
    const pixels=ctx.getImageData(0,0,1,probe.height).data;
    if (mode==='rest') floor=pixels;
    let visible=0, peak=0;
    for (let i=0;i<pixels.length;i+=4) {
      const delta=Math.max(...[0,1,2].map(c=>Math.abs(pixels[i+c]-floor[i+c])));
      if (delta>14) visible++;
      peak=Math.max(peak,delta);
    }

    // The existing rgba16float target has COPY_SRC. Copy, never modify the
    // texture or its usage. This separate readback submit is not a draw.
    const {device,field}=window;
    const stride=Math.ceil(gap*8/256)*256;
    const buffer=device.createBuffer({size:stride*probe.height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    try {
      const encoder=device.createCommandEncoder();
      encoder.copyTextureToBuffer({texture:field,origin:[x,y]},{buffer,bytesPerRow:stride},[gap,probe.height]);
      device.queue.submit([encoder.finish()]);
      await buffer.mapAsync(GPUMapMode.READ);
      const values=new Float16Array(buffer.getMappedRange());
      const distance=(u,v)=>values[v*stride/2+u*4]; // Red: negative inside the glass.
      let span=0, sum=0, worst=-Infinity;
      for (let v=0;v<probe.height;v++) if (distance(mid,v)<0) {span++;sum+=v;}
      for (let u=0;u<gap;u++) worst=Math.max(worst,distance(u,probe.height/2));
      // A backwards slope here produced a second rim and a mirror spike
      // where the panel join met the outer shell about 40px from the edge.
      let reversal=0;
      for (let v=81;v<=145;v++) reversal=Math.max(reversal,distance(mid,v)-distance(mid,v-1));
      // Sample the moving face itself, excluding the corner arcs. A single
      // smooth bulge can change the mean but can't create grain-scale relief.
      let clearance=Infinity;
      const face=Array.from({length:240},(_,i)=>{
        let row=-Infinity;
        for (let u=0;u<gap;u++) row=Math.max(row,distance(u,120+i));
        clearance=Math.min(clearance,row);
        return distance(gap-1,120+i);
      });
      const mean=face.reduce((a,b)=>a+b,0)/face.length;
      const roughness=Math.sqrt(face.reduce((a,b)=>a+(b-mean)**2,0)/face.length);
      return {work,span,center:sum/Math.max(span,1),worst,visible,peak,rim:distance(mid,80),reversal,
        mean,roughness,clearance,press:face[120]-face[0]};
    } finally { buffer.destroy(); }
  };
}

(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:!process.env.HEADED,args:['--mute-audio']});
  const root = process.env.LAB_ROOT ? path.resolve(process.env.LAB_ROOT,'dock') : __dirname;
  const url = pathToFileURL(process.env.DOCK_HTML || path.join(root,'index.html')).href;
  try {
    const p = await browser.newPage({offline:true,viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'no-preference'});
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if (!r.url().startsWith('file:')) errors.push(r.url());});
    await p.addInitScript(() => {
      window.passes = window.submits = 0;
      const begin = GPUCommandEncoder.prototype.beginRenderPass;
      const submit = GPUQueue.prototype.submit;
      const create = GPUDevice.prototype.createTexture;
      GPUCommandEncoder.prototype.beginRenderPass = function(...args) { window.passes++; return begin.apply(this,args); };
      GPUQueue.prototype.submit = function(...args) { window.submits++; return submit.apply(this,args); };
      GPUDevice.prototype.createTexture = function(...args) {
        const texture=create.apply(this,args);
        if (texture.label.startsWith('liquid-layout-field')) { window.device=this; window.field=texture; }
        return texture;
      };
      window.flushWork = () => {
        const start=[window.passes,window.submits];
        window.dockPaint(); window.dockFlush();
        return [window.passes-start[0],window.submits-start[1]];
      };
    });
    const snap = name => process.env.CAPTURE && p.screenshot({path:path.join(process.env.CAPTURE_DIR || tmpdir(),`gpu-dock-${name}.png`)});
    const settle = () => p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const ready = async () => {
      assert.deepEqual(errors,[]);
      await p.waitForFunction(()=>document.querySelector('html[data-renderer=gpu]:not([data-boot]) #alloy[data-ready]') && window.submits>0);
      assert.equal(await p.evaluate(()=>window.field?.format),'rgba16float','expected a readable floating-point Liquid field');
    };
    const submits = () => p.evaluate(()=>window.submits);
    const idle = async () => {
      await settle();
      const n = await submits();
      await p.waitForTimeout(180);
      assert.equal(await submits(),n,'a resting dock must stop submitting work');
    };
    const choose = async name => {
      await p.click('#finish');
      const button=p.locator(`button[data-material=${name}]`);
      await button.click();
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      await p.keyboard.press('Escape');
      await settle();
    };
    await p.goto(url);
    await ready(); await idle(); await snap('desktop');
    const before=await submits();
    assert.deepEqual(await p.evaluate(()=>window.flushWork()),[7,1]);
    await settle();
    assert.equal(await submits(),before+1,'dockFlush must cancel the pending frame');
    await p.hover('#tab-wave');
    await p.waitForFunction(n=>window.submits>n,before+1);
    await idle();

    // Ordinary pickup, not a synthetic motion sample. Hold the sequencer
    // off its seat while the transport advances, then cancel back to rest.
    await p.click('#play');
    await p.locator('#steps.playing').waitFor();
    const tab=await p.locator('#tab-seq').boundingBox();
    const x=tab.x+tab.width/2, y=tab.y+tab.height/2;
    await p.mouse.move(x,y); await p.mouse.down();
    await p.mouse.move(x+158,y+37,{steps:8});
    await p.locator('.held > #seq #steps.playing').waitFor();
    const at=await p.textContent('#clock');
    await p.waitForFunction(t=>document.querySelector('#clock').textContent!==t && window.dockFlow,at);
    assert.deepEqual(await p.evaluate(()=>window.flushWork()),[7,1],'drag uses the full pipeline');
    await snap('drag');
    await p.keyboard.press('Escape'); await p.mouse.up();
    await p.waitForFunction(()=>!window.dockFlow && !document.querySelector('.held,.arriving'));
    await p.locator('#p-seq #steps.playing').waitFor();
    await p.click('#stop'); await idle();

    // Read back the submitted field *inside* each live resize flush. A second
    // RAF here would conceal the one-frame lag between the DOM and the rim.
    await choose('sand');
    await p.evaluate(()=>{
      const {device,field,dockFlush}=window;
      window.seams=[];
      window.dockFlush=()=>{
        dockFlush();
        const r=document.querySelector('#seam2').getBoundingClientRect();
        const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
        const buffer=device.createBuffer({size:512,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
        const encoder=device.createCommandEncoder();
        encoder.copyTextureToBuffer({texture:field,origin:[x-18,y]},{buffer,bytesPerRow:512},[37,1]);
        device.queue.submit([encoder.finish()]);
        seams.push(buffer.mapAsync(GPUMapMode.READ).then(()=>{
          const row=new Float16Array(buffer.getMappedRange());
          return [row[0],row[18*4],row[36*4]];
        }).finally(()=>buffer.destroy()));
      };
      window.finishResize=()=>{window.dockFlush=dockFlush;return Promise.all(seams);};
    });
    const seam=await p.locator('#seam2').boundingBox();
    await p.mouse.move(seam.x+9,seam.y+90);await p.mouse.down();
    for (const dx of [32,60,88,44,16]) {
      await p.mouse.move(seam.x+9+dx,seam.y+90);await settle();
    }
    await p.keyboard.press('Escape');await p.mouse.up();
    const samples=await p.evaluate(()=>finishResize());
    assert.equal(samples.length,6,'five new sizes plus rollback');
    for (const [a,gap,b] of samples) assert.ok(a<0 && gap>0 && b<0,'GPU seam must follow the live DOM');
    await choose('liquid');
    await p.evaluate(installFixture);
    const pose = async (gap,opts={}) => {
      const result=await p.evaluate(args=>window.pose(args),{gap,...opts});
      assert.deepEqual(result.work,[7,1],'Liquid must submit seven passes in one frame');
      return result;
    };
    const rest=gap=>pose(gap,{mode:'rest'});
    const preset = async level => {
      await p.click('#finish');
      const button=p.locator(`#liquid-levels [data-level="${level}"]`);
      await button.click();
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      assert.equal(await p.inputValue('#depth'),String(level));
      await p.keyboard.press('Escape');
    };
    await rest(85);
    await preset(8); const subtle=await pose(85);
    await preset(48); const fluid=await pose(85);
    await preset(100); const wild=await pose(85); await snap('joined');
    assert.ok(subtle.worst>0 && fluid.worst<subtle.worst,'the presets must change the actual field');
    assert.ok(wild.worst<0 && wild.span>240,'an unpressured pickup must fill the whole 85px gap');
    assert.ok(wild.visible>220 && wild.peak>65,'both body and rim must reach the final canvas');
    const released=await pose(85,{mode:'arriving'});
    assert.ok(released.span===0 && released.visible<10,'landing must release the bridge');
    await rest(140);
    const neck=await pose(140); await snap('neck');
    assert.ok(neck.worst<0 && neck.span>25 && neck.span<wild.span*.85,'stretch must narrow without breaking');
    const loaded=await pose(140,{pressure:1});
    assert.ok(loaded.span>neck.span+10,'pressure widens the throat');
    const up=await pose(140,{vy:-2}), down=await pose(140,{vy:2});
    assert.ok(up.span && down.span && Math.abs(down.center-up.center)>20,'signed velocity shifts the throat');
    await p.emulateMedia({reducedMotion:'reduce'});
    await settle();
    const stillUp=await pose(140,{vy:-2}), stillDown=await pose(140,{vy:2});
    assert.ok(Math.abs(stillDown.center-stillUp.center)<2,'reduced motion suppresses velocity deformation');
    await idle();
    await p.emulateMedia({reducedMotion:'no-preference'});
    await rest(225);
    const dry=await pose(225); await snap('parted');
    assert.ok(dry.span===0 && dry.peak<10,'separated plates leave a clean floor between them');
    await rest(225); await idle();
    // Max must change the footprint, not just amplify bloom. Pool's join
    // stays below the entire bevel even at rest. Prism leaves a real gap.
    await preset(250);
    const max=await pose(225);
    assert.ok(max.worst<0 && max.span>50,'Max must bridge a gap that Wild released');
    await choose('pool');
    assert.equal(await p.inputValue('#depth'),'200');
    const pool=await rest(18);
    assert.ok(pool.worst < -28 && pool.span>=300,'an interior divider must be below the optical rim');
    await preset(250);
    const deep=await rest(105);
    assert.ok(deep.worst<0,'Pool needs a continuous interior well beyond the divider');
    await choose('prism');
    const separate=await rest(18);
    assert.ok(separate.worst>0 && separate.span===0,'Prism leaves the crystal plates apart');
    await choose('sand');
    await rest(38);
    const block=await pose(38), creep=await pose(38,{vx:.25});
    const left=await pose(38,{vx:-2}), right=await pose(38,{vx:2});
    const packed=await pose(38,{pressure:1});
    assert.equal(creep.mean,block.mean,'slow pulls carry the block intact');
    assert.ok(left.mean-right.mean>6 && right.roughness>block.roughness*1.3,'fast pulls shear uneven bands in the drag direction');
    assert.ok(packed.mean<block.mean-2 && packed.roughness<block.roughness*.6,'pressure packs the broken face');
    await preset(250);
    const grit=await pose(18,{vx:2,pressure:1});
    assert.ok(grit.clearance>0,'even Max sand cannot bridge a divider');
    await idle();
    await p.emulateMedia({reducedMotion:'reduce'});
    assert.equal((await pose(38,{vx:-2})).mean,(await pose(38,{vx:2})).mean,'reduced motion stops sand shear');
    await p.emulateMedia({reducedMotion:'no-preference'});
    await choose('aerogel');
    const foam=await pose(38,{pressure:1});
    assert.ok(foam.press>8 && foam.span===0,'Aerogel compresses under the grip without bonding');
    await choose('wax');
    const solid=await pose(18,{pressure:.3}), fused=await pose(18,{pressure:1});
    assert.ok(solid.worst>0 && fused.worst<0 && (await pose(38,{pressure:1})).worst>0,'wax yields only under pressure at close range');
    console.log(`Sand: ${Math.round(left.mean-right.mean)}px shear reversal, relief ${block.roughness.toFixed(2)} → ${packed.roughness.toFixed(2)}px packed; Max gap ${grit.clearance}px. Aerogel dent ${foam.press}px, wax seam ${solid.worst} → ${fused.worst}px.`);
    await choose('ooze');
    await rest(85);
    const slow=await pose(85), fast=await pose(85,{vy:2});
    assert.ok(slow.worst<0 && fast.worst>0,'Oobleck must stiffen with speed');
    await choose('jello');
    const slices=await rest(18);
    assert.ok(slices.worst<0 && slices.worst>pool.worst,'Jello keeps shallow, pressed seams');
    const slider=async (id,key)=>{
      await p.click('#finish');await p.locator('#'+id).press(key);await p.keyboard.press('Escape');
    };
    await choose('metal');const metal=await rest(18);
    await choose('jello');
    for (const sample of [pool,slices,metal]) {
      assert.ok(Math.abs(sample.rim+.5)<.15,'aligned rim across the gap');
      assert.ok(sample.reversal<.1,'a join must not turn back into a second rim');
    }
    await slider('smooth','Home');
    assert.ok((await rest(18)).rim<slices.rim-1,'free rim leaves a raised junction');
    await slider('soften','End');assert.ok((await rest(18)).worst<slices.worst);
    await slider('stretch','Home');const firm=await pose(51,{pressure:1});
    await slider('stretch','End');const elastic=await pose(51,{pressure:1});
    assert.ok(elastic.worst<firm.worst-12,'drag stretch changes contact independently');
    await choose('liquid');
    assert.equal(await p.inputValue('#smooth'),'100');
    assert.ok(Math.abs((await rest(18)).rim+.5)<.15);
    await choose('jello');assert.equal(await p.inputValue('#smooth'),'0');
    await choose('liquid');
    assert.equal(await p.inputValue('#depth'),'250','switching material preserves each depth');
    await rest(225);await idle();
    console.log(`Max spans ${max.span}px at a 225px gap. Pool: shallowest point across seam ${pool.worst}px, Prism: ${separate.worst}px.`);
    console.log(`Edge field: 85/140/225px gaps → ${wild.span}/${neck.span}/${dry.span}px spans, pressed ${loaded.span}px, velocity shift ${Math.round(Math.abs(down.center-up.center))}px, ${wild.visible} changed seam pixels.`);

    const finalFrame=await submits();
    await p.evaluate(()=>{
      window.device.lost.then(()=>{ window.released=true; });
      window.dockPaint();
      window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}));
      window.dockFlush();
    });
    await p.waitForFunction(()=>window.released);
    assert.equal(await submits(),finalFrame,'pagehide disposes the device and cancels pending work');

    await p.reload(); await ready();
    const materials=await p.locator('#surfaces button').evaluateAll(items=>items.map(el=>el.dataset.material));
    assert.equal(materials.length,18);
    assert.deepEqual(materials.slice(0,3),['liquid','pool','jello']);
    const seen=new Set();
    for (const name of materials) {
      await choose(name);
      const {passes,strip}=await p.evaluate(()=>{
        const passes=window.flushWork(), canvas=document.createElement('canvas');
        canvas.width=96;canvas.height=20;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(document.querySelector('#alloy'),0,76,innerWidth,110,0,0,96,20);
        return {passes,strip:canvas.toDataURL()};
      });
      assert.deepEqual(passes,[7,1],name);
      assert.ok(!seen.has(strip),name+' must change the optical output');seen.add(strip);
      assert.equal(await p.getAttribute('html','data-renderer'),'gpu');
    }
    await choose('pool');
    await p.hover('#tab-wave');await settle();
    const splash=await submits();await settle();
    assert.ok(await submits()>splash,'a ripple should propagate without further input');
    await p.waitForTimeout(900);await idle();
    await slider('ripples','Home');await p.hover('#tab-tone');await idle();
    await choose('liquid');
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.click('#finish');
    await p.locator('#depth').press('Home');
    assert.equal(await p.locator('#alloy[data-ready]').count(),0);
    const flat=await submits();
    await p.evaluate(()=>{window.dockPaint();window.dockFlush();}); await settle();
    assert.equal(await submits(),flat,'zero intensity skips even a synchronous flush');
    await p.locator('#depth').press('End');
    await p.keyboard.press('Escape');
    await ready(); await idle();
    const still=await submits();
    await p.mouse.move(50,90,{steps:10}); await settle();
    assert.equal(await submits(),still,'reduced motion ignores passive pointer movement');
    await p.setViewportSize({width:390,height:844});
    await p.reload(); await ready(); await idle(); await snap('phone');
    await p.evaluate(()=>window.device.destroy());
    await p.locator('html[data-renderer=fallback]').waitFor();
    assert.match(await p.textContent('#renderer'),/fallback/i);
    assert.equal(await p.locator('#alloy[data-ready]').count(),0);
    await choose('prism'); await idle();
    if (!process.env.DOCK_HTML) {
      await p.route('**/finish/dist/dock.js',route=>route.abort());
      await p.reload();
      await p.locator('html[data-renderer=fallback]').waitFor();
      assert.equal(await submits(),0);
    }
    assert.deepEqual(errors,[]);
    console.log('Edge passed: seven-pass Liquid, drag during playback, presets, idle, 18 distinct material outputs, Oobleck velocity, Pool depth and Jello contact, reduced motion, zero, phone, disposal and fallback.');
  } finally { await browser.close(); }
})();
