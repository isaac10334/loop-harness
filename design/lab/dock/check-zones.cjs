// Reproduce the split -> visible center handoff on a shallow, asymmetric desk.
const {chromium}=require('../../../ui/node_modules/playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try {
    const p=await browser.newPage({offline:true,viewport:{width:1112,height:757}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
    const root=process.env.LAB_ROOT ? path.join(process.env.LAB_ROOT,'dock') : __dirname;
    await p.goto(pathToFileURL(path.join(root,'index.html')).href+'#mica');
    await p.waitForSelector('#tab-phase');
    const m=p.mouse,k=p.keyboard,rect=s=>p.locator(s).boundingBox();
    const frame=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const move=async(r,x=.5,y=.5)=>{await m.move(r.x+r.width*x,r.y+r.height*y);await frame();};
    const pick=async s=>{await move(await rect(s));await m.down();};
    const drop=async()=>{await m.up();await p.waitForFunction(()=>!document.querySelector('#bench[data-settling]'));};
    const shot=async name=>{if(process.env.CAPTURE_DIR)await p.screenshot({path:path.join(process.env.CAPTURE_DIR,name+'.png')});};
    const desk=await rect('main'), wave=await rect('#p-wave');
    await pick('#tab-seq');await move(wave,.11);await p.waitForSelector('#preview[data-zone=west]:not([data-rim])');
    await k.press('z');await p.waitForSelector('#zones [data-hit=wave-west].hit');
    await shot('split');assert.deepEqual(await rect('#p-wave'),wave);
    await move(await rect('#p-wave'));await p.waitForSelector('#zones [data-hit=wave-stack].hit');
    assert.equal(await p.getAttribute('#preview','data-zone'),'stack');
    assert.deepEqual(await rect('#preview'),wave,'center must outline the recipient, not a new split');
    await shot('stack');await drop();assert.ok(await p.locator('#p-wave #tab-seq').count());
    await p.click('#undo');assert.deepEqual(await rect('#p-wave'),wave);
    for(const [side,x,y] of [['west',.003,.4],['east',.997,.7],['top',.45,.006],['bottom',.55,.995]]) {
      await pick('#tab-phase');await move(desk,x,y);
      await p.waitForSelector(`#preview[data-rim][data-zone=${side}]`);
      assert.equal(await p.locator(`#zones [data-hit=desk-${side}].hit`).count(),1);
      const before=await rect('#preview'), axis=x<.01||x>.99?'height':'width';
      assert.equal(before[axis],desk[axis]);
      if(side==='east')await shot('rim');
      await drop();assert.deepEqual(await rect('article:has(#tab-phase)'),before);
      assert.equal(await p.locator('#zones').count(),0);await p.click('#undo');
    }
    // Recreate Phase over Presets. The left band inside the gold rim must
    // not cut a full-height column, and no other panel should move on hover.
    const presets=await rect('#p-presets');
    await pick('#tab-phase');await move(presets,.15,.5);
    await p.waitForSelector('#preview[data-zone=west]:not([data-rim])');
    assert.equal((await rect('#preview')).height,presets.height);
    await move(presets,.5,.21);await p.waitForSelector('#zones [data-hit=presets-top].hit');
    assert.deepEqual(await rect('#p-presets'),presets);
    await move(presets);await p.waitForSelector('#zones [data-hit=presets-stack].hit');
    assert.deepEqual(await rect('#preview'),presets);
    await drop();assert.deepEqual(await rect('#p-presets'),presets);
    assert.equal(await p.getAttribute('#p-presets #tab-phase','aria-selected'),'true');await p.click('#undo');
    await p.click('#help');assert(await p.isChecked('#show-zones'));await p.uncheck('#show-zones');await p.click('#guide-done');
    await pick('#tab-phase');await move(await rect('#p-tone'));await p.waitForSelector('#preview[data-zone=stack]');
    assert.equal(await p.locator('#zones').count(),0);await k.press('Escape');await m.up();
    assert(await p.isDisabled('#undo'));assert.deepEqual(errors,[]);
    console.log('Stable visible center, four desk edges, exact drops, zone overlay, cancel and undo passed.');
  } finally {await browser.close();}
})();
