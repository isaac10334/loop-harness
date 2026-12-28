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
    const grab=async s=>{
      const r=await box(s),x=r.x+r.width/2,y=r.y+r.height/2;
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

    const pointAt=async name=>{
      const t=await p.locator('.cut-target',{hasText:name}).boundingBox();
      await m.move(t.x+t.width/2,t.y+t.height/2);await frame();
      assert.equal(await p.textContent('.cut-target[data-selected]'),name);
      assert.equal(await p.locator('#cut-guide[data-ready]').count(),1);
      assert.match(await p.textContent('#cut-hint'),/^Release to /);
    };
    const center=r=>[r.x+r.width/2,r.y+r.height/2];
    const snappedTo=async s=>assert.deepEqual(center(await box('.cut-target[data-selected]')),center(await box(s)));
    const checkTargets=async()=>{
      const hint=await box('#cut-hint'), footer=await box('footer');
      assert(hint.y>=footer.y && hint.y+hint.height<=footer.y+footer.height);
      assert(await p.locator('#cut-hint').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=14 && el.scrollWidth<=el.clientWidth));
      assert.equal(await p.locator('.cut-target[data-selected]').count(),1);
      assert(await p.evaluate(()=>[...document.querySelectorAll('.cut-target')].every(t=>{
        const dot=t.getBoundingClientRect();
        return dot.width===dot.height && dot.width>=44 && t.querySelector('.sr');
      })));
    };
    // Either endpoint selects immediately. Crossing the T switches banks
    // without hitting a port, and a tie retains the last selection.
    const grip=await box('#seam2');
    assert.equal(await p.getByRole('separator',{name:'Resize split 3'}).locator('[data-tip]:visible').count(),2);
    move=await grab('#seam2 [data-tip=near]');await move(10,8);
    assert.deepEqual(await p.locator('.cut-target').allTextContents(),['Grow Presets','Grow Wavetable']);
    await checkTargets();
    const target=await box('.cut-target:last-child'), origin=await box('#seam2 [data-tip=near]');
    assert.equal(center(target)[1],center(await box('#seam1'))[1]);
    const reach=target.y+target.height/2-origin.y-origin.height/2;
    await move(0,reach);
    assert.equal(await p.textContent('.cut-target[data-selected]'),'Grow Wavetable');
    await move(-8,reach+170);assert.equal(await p.textContent('.cut-target[data-selected]'),'Grow Presets');
    await move(0,reach+170);assert.equal(await p.textContent('.cut-target[data-selected]'),'Grow Presets');
    await move(8,reach+170);assert.equal(await p.textContent('.cut-target[data-selected]'),'Grow Wavetable');
    await pointAt('Grow Presets');
    const guide=await box('#cut-guide');
    assert.equal(guide.height,(await box('#bench')).height);
    await p.evaluate(()=>window.tile=document.querySelector('.cut-tiles i'));
    for (const dy of [25,28,29,24]) {
      await move(-38,reach+dy);
      assert.match(await p.textContent('#cut-hint'),/Presets/);
      assert.deepEqual(await box('#cut-guide'),guide);
    }
    await pointAt('Grow Wavetable');await checkTargets();
    assert.match(await p.textContent('#cut-hint'),/Wavetable/);
    assert(await p.evaluate(()=>tile===document.querySelector('.cut-tiles i')));
    assert.deepEqual(await box('#p-presets'),before);
    await move(38,grip.height-30);
    assert.equal(await p.textContent('.cut-target[data-selected]'),'Grow Wavetable','keep snapping past the dot');
    await pointAt('Grow Wavetable');await move(0,10);await m.up();assert(await p.isDisabled('#undo'));
    assert.equal(await p.locator('.cut-layer').count(),0);
    move=await grab('#seam2 [data-tip=far]');await move(-10,8);
    await checkTargets();await pointAt('Grow Presets');await m.up();
    assert.equal((await box('#p-presets')).height,guide.height);
    move=await grab('#seam1');await move(0,-48);await m.up();
    assert.deepEqual(await box('#p-presets'),before);assert(await continuous());
    assert.equal(await p.locator('#cut-guide,#cut-hint,.cut-tiles').count(),0);

    move=await grab('#seam1');await move(100,0);await move(90,0);await m.up();
    assert.equal(await p.locator('[data-linked]').count(),2);
    const row=await box('#seam1');
    const rule=await p.locator('#seam1').evaluate(el=>{
      const style=getComputedStyle(el,'::before');
      return el.getBoundingClientRect().left+parseFloat(style.left)+parseFloat(style.width);
    });
    assert.equal(rule,center(await box('#seam3 [data-tip=near]'))[0],'linked divider should reach its peer');
    move=await grab('#seam3');await k.down('Shift');await move(0,-38);
    assert.equal(await p.locator('[data-resizing]').count(),2);
    const limited=await box('#seam1');
    assert.ok(limited.y<row.y && limited.y>row.y-38,'linked Sequencer resists excess even with Shift');
    assert.equal((await box('#seam3')).y,limited.y);
    await cancel();await k.up('Shift');assert(await continuous());assert.deepEqual(await box('#seam1'),row);
    move=await grab('#seam3 [data-tip=far]');await move(-10,8);
    await checkTargets();await snappedTo('#seam1 [data-tip=far]');
    assert.equal(await p.locator('#seam1[data-separating]').count(),1);
    await cancel();assert.equal(await p.locator('[data-separating]').count(),0);
    assert.equal(await p.locator('[data-linked]').count(),2);
    move=await grab('#seam3 [data-tip=far]');await move(-10,8);
    await pointAt('Separate dividers');await m.up();
    assert.equal(await p.locator('[data-linked]').count(),0);
    await k.press('Control+z');assert.equal(await p.locator('[data-linked]').count(),2);
    await p.locator('#seam1').press('Enter');assert.equal(await p.locator('[data-linked]').count(),0);
    for (const [source,peer] of [[1,3],[3,1]]) for (const tip of ['near','far']) {
      const dest=`#seam${peer} [data-tip=${peer===3?'near':'far'}]`;
      for (const dx of [-10,10]) {
        move=await grab(`#seam${source} [data-tip=${tip}]`);await move(dx,2);
        await checkTargets();await snappedTo(dest);
        await move(-dx*7,0);await snappedTo(dest);
        if (process.env.CAPTURE_DIR && source===1 && tip==='far') {
          await p.screenshot({path:path.join(process.env.CAPTURE_DIR,`divider-aligned-${dx}.png`)});
        }
        if (dx<0) await cancel();
      }
      await m.up();
      assert.equal(await p.locator('[data-linked]').count(),2);
      await k.press('Control+z');assert.equal(await p.locator('[data-linked]').count(),0);
    }
    // A long divider shortens at the actual intersecting branch handles.
    move=await grab('#seam0 [data-tip=near]');await move(-12,25);
    await snappedTo('#seam1 [data-tip=far]');await move(12,25);await snappedTo('#seam3 [data-tip=near]');
    await cancel();assert.deepEqual(await box('#p-presets'),before);
    await p.dblclick('#seam2');assert.notDeepEqual(await box('#p-presets'),before);
    await k.press('Control+z');assert.deepEqual(await box('#p-presets'),before);

    // Sequencer's height stop makes the upper row position on the right
    // unreachable. Crossing onto that bank must not offer an invalid join.
    await start();move=await grab('#seam3');await move(0,-112);await m.up();
    const allowed=await box('#seam1');
    move=await grab('#seam3 [data-tip=near]');await move(-18,-50);
    assert.equal(await p.locator('.cut-target').count(),1);
    assert.equal(await p.locator('.cut-target[data-selected]').count(),1);
    assert.equal((await box('#cut-guide')).y+1,allowed.y+allowed.height/2);
    await move(120,-180);await m.up();
    assert.equal((await box('#seam3')).y,allowed.y);

    // Offset cuts can meet at either height. Retarget without moving either
    // bank, then release on the peer and undo the join in one step.
    await start();await k.press('i');await p.selectOption('#p-seq .limit','');await k.press('Escape');
    move=await grab('#seam3');await move(0,-112);await m.up();
    const left=await box('#seam1'), right=await box('#seam3');
    move=await grab('#seam1');await move(14,0);
    assert.deepEqual(await p.locator('.cut-target').allTextContents(),['Keep right','Keep left']);
    await checkTargets();await move(20,8);assert.equal(await p.textContent('.cut-target[data-selected]'),'Keep left');
    await snappedTo('#seam1 [data-tip=far]');
    const [tx,ty]=center(await box('#seam3 [data-tip=near]'));
    await m.move(tx-20,ty+25);await frame();
    assert.equal(await p.textContent('.cut-target[data-selected]'),'Keep right');
    await snappedTo('#seam3 [data-tip=near]');
    if (process.env.CAPTURE_DIR) await p.screenshot({path:path.join(process.env.CAPTURE_DIR,'divider-snap.png')});
    assert.deepEqual(await box('#seam1'),left);assert.deepEqual(await box('#seam3'),right);
    assert.equal((await box('#cut-guide')).y+1,right.y+right.height/2);
    await m.up();assert.equal((await box('#seam1')).y,right.y);
    await k.press('Control+z');assert.deepEqual(await box('#seam1'),left);assert.deepEqual(await box('#seam3'),right);
    move=await grab('#seam3');await move(-14,0);await pointAt('Keep left');await m.up();
    assert.equal((await box('#seam3')).y,left.y);
    await k.press('Control+z');assert.deepEqual(await box('#seam3'),right);
    await p.locator('#seam1').press('Shift+Enter');assert.equal((await box('#seam1')).y,right.y);
    await k.press('Control+z');assert.deepEqual(await box('#seam1'),left);
    const unlinked=await box('#p-presets');
    move=await grab('#seam2');await move(0,14);await pointAt('Grow Wavetable');
    await m.move(40,740);await frame();assert.equal(await p.textContent('.cut-target[data-selected]'),'Grow Presets');
    await pointAt('Grow Presets');await cancel();assert.deepEqual(await box('#p-presets'),unlinked);
    assert.equal(await p.locator('.cut-layer').count(),0);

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
