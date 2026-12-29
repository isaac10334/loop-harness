const {chromium}=require('../../../ui/node_modules/playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

(async()=>{
  const browser=await chromium.launch({channel:'msedge',args:['--mute-audio']});
  try {
    const root=process.env.LAB_ROOT || path.resolve(__dirname,'..');
    const p=await browser.newPage({offline:true,viewport:{width:1400,height:880}});
    const errors=[],m=p.mouse,k=p.keyboard;
    p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
    p.on('requestfailed',r=>{if(!r.failure().errorText.includes('ABORTED')) errors.push(r.url());});
    p.setDefaultTimeout(6000);
    const box=s=>p.locator(s).boundingBox();
    async function move(s,f=.5) {const r=await box(s);await m.move(r.x+r.width*f,r.y+r.height/2);}
    async function grab(s) {await move(s);await m.down();}
    const settle=()=>p.waitForFunction(()=>!document.querySelector('#bench[data-settling],.held,[data-drag]'));
    const url=file=>pathToFileURL(path.resolve(root,file)).href;
    await p.goto(url('index.html'),{waitUntil:'commit'});
    await p.waitForSelector('html:not([data-boot]) #tab-pixels');
    assert.equal(await p.locator('#surfaces button').count(),7);
    assert.equal(await p.locator('#catalog button').count(),20);
    assert.equal(await p.locator('[data-instrument=workday]').count(),1);
    const reef=p.frameLocator('#pixels iframe');
    await reef.locator('html[data-dock-finish=liquid]').waitFor();
    const agent=label=>p.evaluate(async ref=>(await dockAgent.act({steps:[{ref,action:'press'}]})).ok,label);
    await p.locator('#play').press('ArrowRight');assert.equal(await p.evaluate(()=>document.activeElement.id),'stop');
    assert.ok(await agent('Instruments'));
    const thumb='#catalog:popover-open [data-slot=scroll-area-thumb]';
    await p.locator(thumb).waitFor();await grab(thumb);
    const r=await box(thumb);await m.move(r.x+r.width/2,r.y+r.height/2+45,{steps:4});await m.up();
    const scroller=p.locator('#catalog ui-scroll-area-viewport');
    assert.ok(await scroller.evaluate(el=>el.scrollTop>0));await scroller.evaluate(el=>el.scrollTop=0);
    assert.ok(await agent('Sub-dock'));
    const child=p.frameLocator('#dock iframe');
    await child.locator('html:not([data-boot]) #tab-swarm').waitFor();
    await p.evaluate(()=>setDockFinish('jello'));
    await child.locator('html[data-finish=jello]').waitFor();
    await p.click('#finish');await p.locator('#inset').press('ArrowRight');await k.press('Escape');
    await child.locator('html[style*="--panel-inset: 7px"]').waitFor();
    await child.locator('#finish').click();await child.locator('[data-material=reef]').click();
    await child.locator('#finish').press('Escape');
    await p.evaluate(()=>setDockFinish('pool'));
    await child.locator('html[data-finish=reef]').waitFor();
    await child.locator('#tab-foil').click();
    await p.click('#tab-pixels');await reef.locator('html[data-dock-finish=pool]').waitFor();
    await p.click('#tab-dock');
    assert.equal(await child.locator('#tab-foil').getAttribute('aria-selected'),'true','tab changes preserve the child browsing context');
    await grab('#tab-dock');await move('#p-seq',.12);
    await p.waitForSelector('#preview[data-zone=west]');
    assert.ok((await box('#tab-carry')).width<170);assert.equal(await p.locator('.held').count(),0);
    assert.equal(await p.locator('#projected-cuts i').count(),0);
    await m.up();await settle();
    assert.equal(await child.locator('#tab-foil').getAttribute('aria-selected'),'true','splitting must not reload the child');
    await p.click('#undo');await child.locator('#finish').click();await child.locator('#inherit').click();
    await child.locator('html[data-finish=pool]').waitFor();
    await p.locator('#tab-dock').click({button:'middle'});assert.equal(await p.locator('#dock iframe').count(),0);
    await p.click('#instruments');await grab('[data-instrument=foil]');await move('#p-tone');
    await p.waitForSelector('.held #foil iframe');await p.waitForSelector('#preview[data-zone=stack]');
    await m.up();await settle();assert.ok(await p.isVisible('#p-tone #tab-foil'));
    await p.locator('#tab-foil').press('Delete');assert.equal(await p.locator('#tab-foil').count(),0);
    await p.locator('#tab-master').click({button:'middle'});assert.ok(await p.isVisible('#tab-master'));
    await k.press('i');await p.locator('#p-master .lock').uncheck();await p.selectOption('#p-seq .skin','reef');await k.press('Escape');
    assert.equal(await p.getAttribute('#p-seq','data-finish'),'reef');
    const localSize=await box('#p-seq');
    await grab('#p-seq .grip');await move('#p-wave',.8);
    await p.waitForSelector('#overlay[data-dock-finish=reef] #preview');
    assert.equal((await box('.held')).width,localSize.width);
    assert.ok(await p.locator('.held').evaluate(el=>!el.hasAttribute('data-glass-carry') &&
      getComputedStyle(el).getPropertyValue('--dock-case')===getComputedStyle(document.querySelector('#preview')).getPropertyValue('--dock-case')));
    await k.press('Escape');await m.up();await settle();
    await p.locator('#tab-master').press('Delete');assert.equal(await p.locator('#tab-master').count(),0);
    await k.press('Control+z');await p.waitForSelector('#tab-master');
    await grab('#tab-tone');await p.waitForSelector('#swap-ready');await move('#p-master');
    await p.waitForSelector('#preview[data-zone=swap]');await m.up();await settle();
    assert.ok(await p.isVisible('#p-master #tab-tone'));assert.ok(await p.isVisible('#p-tone #tab-master'));
    await p.click('#undo');
    console.log('SDK actions, inherited and local skins, nested continuity, toolbar pickup, close locks and hold-to-swap passed.');

    await p.goto(url('dock/index.html')+'#jello');await p.waitForSelector('html:not([data-boot]) #seam1');
    async function stretch() {
      const r=await box('#seam1');await grab('#seam1');await m.move(r.x+r.width/2,r.y-160);
      await p.waitForSelector('#seam1[data-resizing]');return (await box('#p-seq')).height;
    }
    const live=await stretch();assert.ok(live>280 && live<340,'material resistance');
    await m.up();await settle();assert.equal((await box('#p-seq')).height,280);
    await p.locator('#seam1').press('ArrowUp');assert.equal((await box('#p-seq')).height,280);
    await k.press('i');await p.selectOption('#p-seq .skin','reef');await k.press('Escape');
    assert.equal(await stretch(),280,'rigid local skin resists immediately');await m.up();await settle();
    await k.press('i');await p.selectOption('#p-seq .skin','');await k.press('Escape');
    await p.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await stretch(),280);await m.up();await settle();
    await p.keyboard.press('i');await p.selectOption('#p-seq .limit','');await k.press('Escape');
    assert.ok(await stretch()>400);await m.up();await settle();
    assert.ok((await box('#p-seq')).height>400);
    assert.deepEqual(errors,[]);
    console.log('Jello overtravel, release, keyboard, rigid override, reduced motion and unrestricted resizing passed.');

    // A checkout with no optional bundles still has native controls and scrolling.
    await p.route('**/finish/dist/*',route=>route.fulfill({contentType:route.request().resourceType()==='stylesheet'?'text/css':'application/javascript',body:''}));
    await p.setViewportSize({width:390,height:844});await p.goto(url('dock/index.html')+'?lab');
    await p.waitForSelector('html[data-renderer=fallback] #tab-pixels');
    await p.click('#instruments');await p.click('[data-instrument=swarm]');
    await p.frameLocator('#swarm iframe').locator('html[data-embedded]').waitFor();
    await p.click('#finish');await p.click('[data-material=reef]');await k.press('Escape');
    await p.frameLocator('#swarm iframe').locator('html[data-dock-finish=reef]').waitFor();
    await p.click('#instruments');await p.click('[data-instrument=workday]');
    const orbit=p.frameLocator('#workday iframe');
    await orbit.locator('#or-head').press('ArrowRight');
    await p.click('#tab-swarm');await p.click('#tab-workday');
    assert.equal(await orbit.locator('#or-head').inputValue(),'1','the Orbit rehearsal survives a tab switch');
    assert.deepEqual(errors,[]);console.log('Unbuilt checkout: native instrument library, Orbit continuity and skin fallback passed.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
