// Reproduce the split -> visible center handoff on a shallow, asymmetric desk.
const {chromium}=require('playwright-core');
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
    async function cue(side,seat) {
      const label={west:'Left',east:'Right',top:'Above',bottom:'Below'}[side];
      assert.equal(await p.innerText('#intent'),(seat?'':'Desk · ')+label);
      seat ??= await rect('main');
      const edge=await rect(`#intent[data-edge=${side}]`);
      assert.ok(edge.width<110 && edge.height<34);
      const at=r=>({west:r.x,east:r.x+r.width,top:r.y,bottom:r.y+r.height})[side];
      assert.equal(at(edge),at(seat),'cue must sit flush against the resting edge');
      const chip=await p.isVisible('#tab-carry') && await rect('#tab-carry');
      if (chip) assert.ok(edge.x+edge.width<=chip.x || chip.x+chip.width<=edge.x ||
        edge.y+edge.height<=chip.y || chip.y+chip.height<=edge.y,'cue must not cover the carried tab');
      assert.equal(await p.locator('#projected-cuts i').count(),0);
      assert.ok(await p.locator('#preview[data-cue]').evaluate(el=>{
        const s=getComputedStyle(el);
        return s.backgroundImage==='none' && s.backgroundColor==='rgba(0, 0, 0, 0)' &&
          s.borderColor==='rgba(0, 0, 0, 0)' && s.boxShadow==='none' && getComputedStyle(el,'::before').content==='none';
      }));
      return p.locator('#intent').evaluate(el=>getComputedStyle(el).backgroundColor);
    }
    await pick('#tab-seq');await move(wave,.11);await p.waitForSelector('#preview[data-zone=west]:not([data-rim])');
    const localColor=await cue('west',wave), exact=await rect('#preview');
    await k.press('z');await p.waitForSelector('#zones [data-hit=wave-west].hit');
    assert.deepEqual(await rect('#preview'),exact);assert.equal(await p.locator('#preview[data-cue]').count(),0);
    assert.ok(await p.locator('#projected-cuts i').count());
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
    await k.press('z');
    for (const [side,x,y] of [['west',1,380],['east',1111,380],['top',480,1],['bottom',480,756]]) {
      await pick('#tab-phase');await m.move(x,y);await frame();
      await p.waitForSelector(`#preview[data-rim][data-zone=${side}]`);
      assert.notEqual(await cue(side),localColor);
      assert.equal(await p.locator('#rail.armed,#return-strip.armed').count(),0);
      const seat=await rect('#preview');
      await drop();assert.deepEqual(await rect('article:has(#tab-phase)'),seat);await p.click('#undo');
    }
    await pick('#tab-phase');
    for (const [inset,deskEdge] of [[28,true],[38,true],[47,false]]) {
      await m.move(desk.x+desk.width-inset,desk.y+desk.height*.4);await frame();
      assert.equal(await p.locator('#preview[data-rim]').count(),Number(deskEdge));
    }
    await k.press('Escape');await m.up();await k.press('z');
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
    assert(await p.isDisabled('#undo'));

    // Presets hides a height-limited Sequencer above a Wavetable/Phase stack.
    await p.setViewportSize({width:1088,height:699});await frame();
    await p.evaluate(()=>setDockFinish('jello'));
    await pick('#tab-seq');await move(await rect('#p-presets'));await drop();
    await pick('#p-wave .grip');await move(await rect('#p-presets'),.5,.85);await drop();
    await p.click('#tab-presets');
    const row=await rect('#seam1');await pick('#seam1');
    // Bypass the midpoint catch to exercise peeling above the Sequencer limit.
    const top=(await rect('#p-presets')).y;
    await k.down('Shift');await m.move(row.x+row.width/2,top+320+row.height/2);
    await drop();await k.up('Shift');
    const upper=await rect('#p-presets'), lower=await rect('#p-wave');
    assert.equal(upper.height,320);
    await pick('#tab-presets');await move(lower,.9,.55);
    await p.waitForSelector('#preview[data-zone=east]:not([data-rim])');await shot('local-before-drop');
    const slot=await rect('#preview');
    assert.deepEqual([slot.y,slot.height,slot.x+slot.width],[lower.y,lower.height,lower.x+lower.width]);
    await cue('east',lower);
    assert.equal(await p.locator('#lift-seat').isVisible(),false);
    await drop();assert.deepEqual(await rect('#p-presets'),upper);
    assert.deepEqual(await rect('article:has(#tab-presets)'),slot);await shot('local-after-drop');
    await p.locator('#seam1').press('ArrowDown');
    assert.equal((await rect('#p-presets')).height,280,'explicit resize still respects Sequencer');
    await p.click('#undo');assert.deepEqual(await rect('#p-presets'),upper);
    await p.click('#undo');assert.deepEqual(await rect('#p-wave'),lower);
    await pick('#tab-seq');await move(lower,.9,.55);
    const inactive=await rect('#preview');
    assert.deepEqual([inactive.y,inactive.height],[lower.y,lower.height]);
    await k.press('1');await frame();
    assert.match(await p.innerText('#intent'),/^Right · \d+%$/);
    assert.equal(await p.locator('#preview[data-cue],#intent[data-edge]').count(),0);
    await k.press('Escape');await m.up();
    await pick('#p-wave .grip');await move(upper,.82,.5);
    await p.waitForSelector('.held[data-glass-carry]');await shot('jello-carry');
    assert.deepEqual(await rect('#lift-seat'),lower);
    assert.equal(await p.locator('#p-presets').evaluate(el=>getComputedStyle(el).opacity),'1');
    assert.ok(await p.locator('#p-presets').evaluate(el=>getComputedStyle(el).clipPath!=='none'));
    assert.ok(await p.locator('.held').evaluate(el=>{
      const style=getComputedStyle(el);
      const sample=new OffscreenCanvas(1,1).getContext('2d');
      sample.fillStyle=style.backgroundColor;sample.fillRect(0,0,1,1);
      return style.backgroundImage.includes('gradient') && sample.getImageData(0,0,1,1).data[3]<64;
    }));
    await k.press('Escape');await m.up();
    assert.equal(await p.locator('.panel[data-glass-carry],.panel[style*="clip-path"]').count(),0);
    await pick('#tab-presets');await m.move(1087,330);await frame();
    await p.waitForSelector('#preview[data-zone=east][data-rim]');await shot('desk-right');
    await cue('east');
    const full=await rect('#preview');await drop();
    assert.deepEqual(await rect('article:has(#tab-presets)'),full);
    assert.equal((await rect('#p-wave')).y,lower.y,'a new column does not require changing the row height');
    assert.deepEqual(errors,[]);
    console.log('Stable center, desk edges, exact splits, constrained stack peel, live glass, cancel and undo passed.');
  } finally {await browser.close();}
})();
