const { chromium } = require('../../../ui/node_modules/playwright-core');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({channel:'msedge'});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900},offline:true});
    const errors=[];
    page.on('pageerror',e=>{console.log(e);errors.push(e.message)});
    await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href,{timeout:60000});
    const box=s=>page.locator(s).first().boundingBox(), point=async(s,x=.5,y=.5)=>{
      const r=await box(s);assert(r,s);return [r.x+r.width*x,r.y+r.height*y];
    };
    const drag=async(a,t,x,y)=>{
      const [tx,ty]=typeof t==='string'?await point(t,x,y):t;
      await page.mouse.move(...await point(a));await page.mouse.down();await page.mouse.move(tx,ty,{steps:8});await page.waitForTimeout(80);
    };
    const up=async()=>{await page.mouse.up();await page.waitForTimeout(200)};
    const click=s=>page.locator(s).first().click(), reset=()=>click('#reset');
    const snap=n=>page.screenshot({path:path.resolve(__dirname,`../../exports/dock-${n}.png`)});
    await snap('desktop');
    await drag('#tab-phase','#p-tone');assert.equal(await page.getAttribute('#preview','data-zone'),'stack');
    await snap('stack');const before=await box('#preview');await up();assert.deepEqual(await box('#p-tone'),before);
    assert.equal(await page.getAttribute('#p-tone #tab-phase','aria-selected'),'true');console.log('stack passed');await click('#undo');
    await drag('#tab-presets','#p-wave',.9,.5);await snap('drag');const predicted=await box('#preview');await up();
    assert.deepEqual(await box('#p-presets'),predicted);await page.keyboard.press('Control+z');console.log('split matches guide');
    await drag('#tab-tone','#p-seq',.15,.5);await page.keyboard.press('Escape');await up();assert.equal(await page.locator('#preview').count(),0);
    assert.equal(await page.isDisabled('#undo'),true);console.log('cancel passed');
    const pr=await box('#p-presets'),divider=await point('#seam2');await drag('#seam2',[divider[0]+47,divider[1]]);await up();
    assert.equal((await box('#p-presets')).width,pr.width+47);await click('#undo');console.log('resize passed');
    await click('#p-wave [data-act=float]');await page.waitForTimeout(180);const prev=await box('.floating');
    await drag('.floating .bar>.grip',[prev.x+120,prev.y+80]);await up();assert((await box('.floating')).x>prev.x+80);
    await snap('float');await click('.floating [data-act=dock]');await page.waitForTimeout(180);
    assert.equal(await page.locator('#p-wave #tab-wave').count(),1);console.log('float/redock passed');
    await reset();const seq=await box('#p-seq');await drag('#tab-seq','footer');await up();
    assert.equal(await page.locator('#p-seq.floating').count(),1);await click('.floating [data-act=dock]');await page.waitForTimeout(180);
    assert.deepEqual(await box('#p-seq'),seq);console.log('rail detach and exact slot restore passed');
    await reset();await click('#p-presets [data-act=arrange]');await page.selectOption('#destination','tone');await click('#choices [data-zone=stack]');
    await page.waitForTimeout(190);assert.equal(await page.locator('#p-tone #tab-presets').count(),1);console.log('menu passed');
    await reset();await drag('#p-wave .bar>.grip','#p-master');await up();assert.equal(await page.locator('#p-master [role=tab]').count(),3);console.log('group passed');
    await reset();await click('#row1 .load');assert.equal(await page.innerText('#patch'),'Night Transit');await click('#play');
    await page.waitForTimeout(370);assert.notEqual(await page.innerText('#clock'),'01.01.01');await click('#stop');console.log('audio UI passed');
    await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await page.reload();await snap('narrow');
    await page.focus('#tab-wave');await page.keyboard.press('ArrowRight');assert.equal(await page.getAttribute('#tab-phase','aria-selected'),'true');
    await page.keyboard.press('ArrowLeft');const wave=await box('#p-wave');await page.focus('#seam0');await page.keyboard.press('ArrowDown');
    assert.equal((await box('#p-wave')).height,wave.height+14);await page.keyboard.press('Control+z');
    await drag('#tab-phase','#p-seq');await up();assert.equal(await page.locator('#p-seq #tab-phase').count(),1);
    await click('#undo');await drag('#tab-phase','#p-seq',.2,.5);await page.keyboard.press('Escape');await up();
    assert.equal(await page.locator('#p-wave #tab-phase').count(),1);console.log('narrow and reduced motion passed');
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})();
