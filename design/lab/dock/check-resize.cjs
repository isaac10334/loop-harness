// Installed Edge, offline CSS fallback. Observe the finish handoff, not GPU pixels.
const {chromium}=require('../../../ui/node_modules/playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=process.env.LAB_ROOT ? path.resolve(process.env.LAB_ROOT,'dock') : __dirname;
const url=pathToFileURL(process.env.DOCK_HTML || path.join(root,'index.html')).href;

(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:!process.env.HEADED,args:['--mute-audio']});
  try {
    const p=await browser.newPage({offline:true,viewport:{width:1440,height:900}});
    const errors=[],m=p.mouse,k=p.keyboard;
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(6000);
    await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
    const box=s=>p.locator(s).boundingBox();
    const frame=()=>p.evaluate(()=>new Promise(requestAnimationFrame));
    const grab=async(s,end=false)=>{
      const r=await box(s),x=r.x+r.width/2,y=r.y+(end ? r.height-7 : r.height/2);
      await m.move(x,y);await m.down();
      return async(dx,dy)=>{await m.move(x+dx,y+dy);await frame();};
    };
    const cancel=async()=>{await k.press('Escape');await m.up();};
    const start=async()=>{await p.goto(url);await p.waitForSelector('html:not([data-boot]) #seam0');};
    await start();
    await p.evaluate(()=>{
      const bench=document.querySelector('#bench');
      window.original=[...bench.querySelectorAll('.panel,.seam,.pad')];
      window.rewrites=0;window.paints=[];
      const flush=window.dockFlush;
      window.dockFlush=()=>{paints.push(document.querySelector('#p-presets').style.width);flush();};
      new MutationObserver(records=>rewrites+=records.length).observe(bench,{subtree:true,attributes:true,
        attributeFilter:['aria-orientation','aria-description','title','data-end']});
      bench.addEventListener('pointerdown',e=>window.pointer=e.pointerId);
    });
    const continuous=()=>p.evaluate(()=>original.every(el=>el.isConnected));
    const before=await box('#p-presets');
    let move=await grab('#seam2');
    assert(await p.evaluate(()=>document.querySelector('#seam2').hasPointerCapture(pointer)));
    for (const dx of [12,21,35,42]) {
      await move(dx,0);
      assert.equal((await box('#p-presets')).width,before.width+dx);
      assert.equal(await p.evaluate(()=>paints.at(-1)),`${before.width+dx}px`);
    }
    assert.equal(await p.evaluate(()=>rewrites),0,'static seam attributes rewritten during resize');
    await cancel();assert(await continuous());assert.deepEqual(await box('#p-presets'),before);
    assert(await p.isDisabled('#undo'));
    move=await grab('#seam2');await move(44,0);
    await p.evaluate(()=>document.querySelector('#bench').releasePointerCapture(pointer));
    await move(55,0);await m.up();assert(await continuous());assert.deepEqual(await box('#p-presets'),before);
    assert.equal(await p.locator('[data-resizing],body[data-drag]').count(),0);

    // A small wobble at either threshold should not flip the proposed bank,
    // shorten the guide, re-create tiles or change the live split.
    move=await grab('#seam2',true);await move(0,31);
    const guide=await box('#cut-guide');
    assert.equal(guide.height,(await box('#bench')).height);
    await p.evaluate(()=>window.tile=document.querySelector('.cut-tiles i'));
    for (const [dx,dy] of [[11,29],[9,27],[11,28],[10,26]]) {
      await move(dx,dy);
      assert.match(await p.textContent('#cut-hint'),/Presets/);
      assert.deepEqual(await box('#cut-guide'),guide);
    }
    await move(22,35);await move(9,32);
    assert.match(await p.textContent('#cut-hint'),/Wavetable/);
    assert(await p.evaluate(()=>tile===document.querySelector('.cut-tiles i')));
    assert.deepEqual(await box('#p-presets'),before);
    await move(0,10);await m.up();assert(await p.isDisabled('#undo'));
    move=await grab('#seam2',true);await move(0,48);await m.up();
    assert.equal((await box('#p-presets')).height,guide.height);
    move=await grab('#seam1');await move(0,-48);await m.up();
    assert.deepEqual(await box('#p-presets'),before);assert(await continuous());
    assert.equal(await p.locator('#cut-guide,#cut-hint,.cut-tiles').count(),0);

    move=await grab('#seam1');await move(32,0);await move(26,0);await m.up();
    assert.equal(await p.locator('[data-linked]').count(),2);
    const row=await box('#seam1');
    move=await grab('#seam3');await k.down('Shift');await move(0,-38);
    assert.equal(await p.locator('[data-resizing]').count(),2);
    for (const s of ['#seam1','#seam3']) assert.equal((await box(s)).y,row.y-38);
    await cancel();await k.up('Shift');assert(await continuous());assert.deepEqual(await box('#seam1'),row);
    await p.locator('#seam1').press('Enter');assert.equal(await p.locator('[data-linked]').count(),0);
    await p.dblclick('#seam2');assert.notDeepEqual(await box('#p-presets'),before);
    await k.press('Control+z');assert.deepEqual(await box('#p-presets'),before);

    // The midpoint must not steal the nearby catch from the sequencer.
    await p.setViewportSize({width:1360,height:860});await start();await k.press('i');
    await p.locator('#p-seq [data-axis=h]').evaluate(el=>{
      el.value=340;el.dispatchEvent(new Event('input',{bubbles:true}));
    });
    const seq=await box('#p-seq');move=await grab('#seam1');await move(0,seq.height-345);
    assert.equal((await box('#p-seq')).height,340);
    await k.down('Shift');await frame();assert.equal((await box('#p-seq')).height,345);
    await k.up('Shift');await frame();assert.equal((await box('#p-seq')).height,340);
    await cancel();assert.deepEqual(await box('#p-seq'),seq);

    await p.emulateMedia({reducedMotion:'reduce'});await p.setViewportSize({width:390,height:844});await start();
    await k.press('i');const wave=await box('#p-wave');
    move=await grab('#seam0');await move(0,24);
    assert.equal((await box('#p-wave')).height,wave.height+24);
    assert.equal(await p.textContent('#p-wave .actual'),`Now ${wave.width} × ${wave.height+24}`);
    await cancel();assert.deepEqual(await box('#p-wave'),wave);
    assert.deepEqual(errors,[]);
    console.log('Resize handoff, capture, rollback, T and paired extenders, double-click and narrow Inspect passed.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
