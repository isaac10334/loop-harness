// node design/lab/dock/check-glass.cjs after building finish/dist/engine.js.
// Optional CAPTURE=1 and CAPTURE_DIR for offline Edge screenshots.
const { chromium } = require('../../../ui/node_modules/playwright-core');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { tmpdir } = require('node:os');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:!process.env.HEADED});
  const url = pathToFileURL(path.join(__dirname,'index.html')).href;
  try {
    const p = await browser.newPage({offline:true,viewport:{width:1440,height:900},reducedMotion:'no-preference'});
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if (!r.url().startsWith('file:')) errors.push(r.url());});
    await p.addInitScript(() => {
      window.passes = window.submits = 0;
      const begin = GPUCommandEncoder.prototype.beginRenderPass;
      const submit = GPUQueue.prototype.submit;
      const create = GPUDevice.prototype.createCommandEncoder;
      GPUCommandEncoder.prototype.beginRenderPass = function(...args) { window.passes++; return begin.apply(this,args); };
      GPUQueue.prototype.submit = function(...args) { window.submits++; return submit.apply(this,args); };
      GPUDevice.prototype.createCommandEncoder = function(...args) { window.device = this; return create.apply(this,args); };
    });
    const snap = name => process.env.CAPTURE && p.screenshot({path:path.join(process.env.CAPTURE_DIR || tmpdir(),`gpu-dock-${name}.png`)});
    const settle = () => p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const ready = () => p.waitForFunction(()=>document.querySelector('html[data-renderer=gpu] #alloy[data-ready]') && window.submits>0);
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
    await p.hover('#tab-wave');
    await p.waitForFunction(n=>window.submits>n,before);
    await idle();

    // Isolate two real panels. Pose them without the gesture spring so the
    // separation is exact and the GPU result is independent of event timing.
    await p.evaluate(()=>{
      for (const panel of document.querySelectorAll('main .panel,.seam')) {
        panel.hidden = !['p-wave','p-seq'].includes(panel.id);
        if (!panel.hidden) Object.assign(panel.style,{left:'150px',top:'180px',width:'500px',height:'320px'});
      }
    });
    const pose = async (gap, {pressure=1,vy=0,contact=true,arriving=false}={}) => {
      const result = await p.evaluate(({gap,pressure,vy,contact,arriving})=>{
        const a=document.getElementById('p-wave'), b=document.getElementById('p-seq');
        a.classList.toggle('contact',contact);
        b.classList.toggle('held',!arriving);
        b.classList.toggle('arriving',arriving);
        b.style.left=650+gap+'px';
        const r=a.getBoundingClientRect(), s=b.getBoundingClientRect();
        window.dockFlow={x:s.left+30,y:s.top+s.height/2,vx:0,vy,pressure};
        const start=[window.passes,window.submits];
        window.dockPaint(); window.dockFlush();
        const work=[window.passes-start[0],window.submits-start[1]];
        // Read the actual transparent WebGPU canvas in the same task, before
        // its swapchain presents. No CSS, backdrop or other canvas can count.
        const probe=document.createElement('canvas');
        probe.width=1; probe.height=r.height;
        const ctx=probe.getContext('2d');
        ctx.drawImage(document.getElementById('alloy'),-Math.floor((r.right+s.left)/2),-Math.floor(r.top));
        const rgba=ctx.getImageData(0,0,1,probe.height).data;
        const rows=[];
        for (let i=0;i<probe.height;i++) if (rgba[i*4+3]>127) rows.push(i);
        return {work,span:rows.length,center:(rows[0]+rows.at(-1))/2,submitted:window.submits};
      },{gap,pressure,vy,contact,arriving});
      assert.deepEqual(result.work,[1,1],'dockFlush must synchronously submit one pass');
      return result;
    };
    const closed = await pose(18);
    await settle();
    assert.equal(await submits(),closed.submitted,'dockFlush must cancel the queued frame');
    await snap('joined');
    const neck = await pose(40); await snap('neck');
    const dry = await pose(64); await snap('parted');
    assert.ok(closed.span>40 && closed.span<160,'bridge should be legible but localized');
    assert.ok(neck.span>0 && neck.span<closed.span*.6,'neck should constrict before parting');
    assert.equal(dry.span,0,'separation should clear the throat');
    assert.ok((await pose(18,{pressure:0})).span<closed.span,'pressure widens the contact');
    assert.ok((await pose(18,{contact:false})).span<closed.span,'snap strengthens the contact');
    const up=await pose(18,{vy:-2}), down=await pose(18,{vy:2});
    assert.ok(up.center>down.center+12,'the throat trails signed velocity');
    assert.equal((await pose(18,{arriving:true,pressure:0})).span,0,'landing releases the film');
    await idle();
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
    for (const name of ['ember','lattice','opal','ink','liquid']) {
      const n=await submits();
      await choose(name);
      assert.ok(await submits()>n,`${name} must submit`);
      assert.equal(await p.getAttribute('html','data-renderer'),'gpu');
    }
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
    await choose('ink'); await idle();
    await p.route('**/finish/dist/engine.js',route=>route.abort());
    await p.reload();
    assert.equal(await p.getAttribute('html','data-renderer'),'fallback');
    assert.equal(await submits(),0);
    assert.deepEqual(errors,[]);
    console.log(`Edge passed: 1-pass Liquid, throat ${closed.span}→${neck.span}→${dry.span}px, pressure, snap, velocity, settle, idle, finishes, reduced motion, zero, phone, device loss and missing engine.`);
  } finally { await browser.close(); }
})();
