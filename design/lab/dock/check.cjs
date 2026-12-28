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
    await page.waitForSelector('#tab-phase',{state:'visible'});
    const box=s=>page.locator(s).first().boundingBox(), point=async(s,x=.5,y=.5)=>{
      const r=await box(s);assert(r,s);return [r.x+r.width*x,r.y+r.height*y];
    };
    const drag=async(a,t,x,y)=>{
      const [tx,ty]=typeof t==='string'?await point(t,x,y):t;
      await page.mouse.move(...await point(a));await page.mouse.down();await page.mouse.move(tx,ty,{steps:8});await page.waitForTimeout(80);
    };
    const settled=()=>page.waitForFunction(()=>!document.querySelector('#bench[data-settling]') && [...document.querySelectorAll('#bench article')].every(el=>!el.getAnimations().length));
    const up=async()=>{await page.mouse.up();await settled();};
    const click=s=>page.locator(s).first().click(), reset=()=>click('#reset');
    const snap=n=>process.env.CAPTURE && page.screenshot({path:path.resolve(__dirname,`../../exports/dock-${n}.png`)});
    const hover=async(x,y)=>{await page.mouse.move(x,y);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));};
    const zone=()=>page.locator('#preview').getAttribute('data-zone',{timeout:1800});
    const cancel=async()=>{await page.keyboard.press('Escape');await page.mouse.up();assert.equal(await page.locator('#preview, #overlay, .held, .contact, body[data-drag]').count(),0);};
    const carried=()=>page.locator('.held').evaluate(el=>{
      const body=el.querySelector('section');
      return body.id===el.querySelector('[role=tab]').dataset.tab && document.querySelectorAll('#'+body.id).length===1;
    });
    const tabOrder=()=>page.locator('#p-wave [role=tab]').evaluateAll(tabs=>tabs.map(t=>t.dataset.tab));
    const reorder=async()=>{
      const before=await box('#tab-wave');await drag('#tab-phase','#tab-wave',.2);
      const cursor=await box('#tab-slot');assert(Math.abs(cursor.x+cursor.width/2-before.x)<1);
      assert.deepEqual(await box('#tab-wave'),before);await up();
      assert.deepEqual(await tabOrder(),['phase','wave']);assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-phase');
      await page.keyboard.press('Control+Shift+ArrowRight');assert.deepEqual(await tabOrder(),['wave','phase']);
      await page.keyboard.press('Control+z');await page.keyboard.press('Control+z');
      assert.deepEqual(await tabOrder(),['wave','phase']);assert(await page.isDisabled('#undo'));
    };
    await snap('desktop');await reorder();
    await drag('#tab-phase','#tab-wave',.8);await up();assert(await page.isDisabled('#undo'));
    await drag('#tab-tone','#tab-phase',.2);await snap('insert');await cancel();assert(await page.isDisabled('#undo'));
    await drag('#tab-tone','#tab-phase',.2);await up();assert.deepEqual(await tabOrder(),['wave','tone','phase']);await click('#undo');
    console.log('tab insertion, no-op history, cancel and keyboard reorder passed');
    await drag('#tab-phase','#p-tone');assert.equal(await zone(),'stack');assert(await carried());
    await snap('stack');const before=await box('#preview');await up();assert.deepEqual(await box('#p-tone'),before);
    assert.equal(await page.getAttribute('#p-tone #tab-phase','aria-selected'),'true');console.log('stack passed');await click('#undo');
    await drag('#tab-presets','#p-wave',.9,.5);await snap('drag');const predicted=await box('#preview');await up();
    assert.deepEqual(await box('#p-presets'),predicted);await page.keyboard.press('Control+z');console.log('split matches guide');
    const [cx,cy]=await point('#p-wave'),[edge]=await point('#p-wave',1);
    await drag('#tab-seq','#p-wave');assert(await carried());await snap('pickup');
    const cut=cx+(edge-cx)*.41;
    for(const [x,z] of [[cut+3,'stack'],[cut+10,'east'],[cut-4,'east'],[cut-15,'stack'],[edge-18,'east'],[edge+29,'west']]) {
      await hover(x,cy);assert.equal(await zone(),z,`unstable handoff at ${x}`);
    }
    let prevY;
    for (const y of [115,137,159,181,203,225,247]) {
      await hover(cx,y);const Y=(await box('.held')).y;
      if (prevY!==undefined) assert(Math.abs(Y-prevY)<45,'pickup jumped across the top threshold');
      prevY=Y;
    }
    await cancel();console.log('live pickup, top glide and target hysteresis passed');
    await drag('#tab-tone','#p-seq',.15,.5);await cancel();
    assert.equal(await page.isDisabled('#undo'),true);console.log('cancel passed');
    const pr=await box('#p-presets'),divider=await point('#seam2');await drag('#seam2',[divider[0]+47,divider[1]]);await up();
    assert.equal((await box('#p-presets')).width,pr.width+47);await click('#undo');console.log('resize passed');
    await click('#p-wave [data-act=float]');await settled();const prev=await box('.floating');
    const grip=await point('.floating .bar>.grip');
    await drag('.floating .bar>.grip',[grip[0]+120,grip[1]+80]);await up();assert((await box('.floating')).x>prev.x+80);
    await snap('float');await click('.floating [data-act=dock]');await settled();
    assert.equal(await page.locator('#p-wave #tab-wave').count(),1);console.log('float/redock passed');
    await reset();const seq=await box('#p-seq');await drag('#tab-seq','footer');await up();
    assert.equal(await page.locator('#p-seq.floating').count(),1);await click('.floating [data-act=dock]');await settled();
    assert.deepEqual(await box('#p-seq'),seq);console.log('rail detach and exact slot restore passed');
    await reset();await click('#p-presets [data-act=arrange]');await page.selectOption('#destination','tone');await click('#choices [data-zone=stack]');
    await page.waitForTimeout(190);assert.equal(await page.locator('#p-tone #tab-presets').count(),1);console.log('menu passed');
    await reset();await drag('#p-wave .bar>.grip','#p-master');await up();assert.equal(await page.locator('#p-master [role=tab]').count(),3);console.log('group passed');
    await reset();await click('#row1 .load');assert.equal(await page.innerText('#patch'),'Night Transit');await click('#play');
    await page.waitForTimeout(370);assert.notEqual(await page.innerText('#clock'),'01.01.01');await click('#stop');console.log('audio UI passed');
    await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await page.reload();await page.waitForSelector('#tab-phase',{state:'visible'});await snap('narrow');
    await reorder();await page.focus('#tab-wave');await page.keyboard.press('ArrowRight');assert.equal(await page.getAttribute('#tab-phase','aria-selected'),'true');
    await page.keyboard.press('ArrowLeft');const wave=await box('#p-wave');await page.focus('#seam0');await page.keyboard.press('ArrowDown');
    assert.equal((await box('#p-wave')).height,wave.height+14);await page.keyboard.press('Control+z');
    await page.focus('#tab-wave');await page.keyboard.press('Shift+F10');assert(await page.isVisible('#arranger[open]'));
    await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-wave');
    const [sx,sy]=await point('main',.5,.985);await drag('#tab-wave',[sx,sy]);
    await page.waitForFunction(()=>document.querySelector('main').scrollTop>120);
    await hover(sx,sy-250);await snap('narrow-drag');assert(await carried());
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.held')).transform.split(',')[1].trim()),'0');
    await cancel();assert.equal(await page.locator('main').evaluate(el=>el.scrollTop),0);console.log('keyboard menu, edge scroll and cancel rollback passed');
    await drag('#tab-phase','#p-seq');await up();assert.equal(await page.locator('#p-seq #tab-phase').count(),1);
    await click('#undo');await drag('#tab-phase','#p-seq',.2,.5);await page.keyboard.press('Escape');await up();
    assert.equal(await page.locator('#p-wave #tab-phase').count(),1);console.log('narrow and reduced motion passed');
    await reset();await drag('#tab-seq',[sx,sy]);
    await page.waitForFunction(()=>{const m=document.querySelector('main');return m.scrollTop+m.clientHeight>=m.scrollHeight-1;});
    await hover(...await point('#p-master'));assert.equal(await zone(),'stack');const finalSlot=await box('#preview');
    await up();assert.deepEqual(await box('#p-master'),finalSlot);console.log('scrolled stack matches its projected slot');
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})();
