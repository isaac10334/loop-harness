const {chromium}=require('../../../ui/node_modules/playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try {
    const root=process.env.LAB_ROOT ? path.resolve(process.env.LAB_ROOT,'dock') : __dirname;
    const page=await browser.newPage({offline:true,viewport:{width:1220,height:780}});
    const errors=[];
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
    page.setDefaultTimeout(5500);
    const shot=async label=>{if(process.env.CAPTURE_DIR) await page.screenshot({path:path.join(process.env.CAPTURE_DIR,label+'.png')});};
    const click=s=>page.locator(s).click(),key=k=>page.keyboard.press(k);
    const active=()=>page.getAttribute('#p-wave','data-voice');
    const view=()=>page.getAttribute('#p-wave','data-view');
    const action=act=>`#p-wave [data-act=${act}]`;
    const choose=async mode=>{
      await click(action('views'));await click(`#stack-modes button[data-view=${mode}]`);
      assert.equal(await view(),mode);
    };
    const idle=()=>page.waitForFunction(()=>!document.querySelector('.turn-away,#bench[data-settling]'));
    await page.goto(pathToFileURL(path.join(root,'index.html')).href+'?lab#liquid');
    await page.waitForSelector('html:not([data-boot]) #tab-pixels');
    assert.equal(await view(),'tabs');
    const child=page.frameLocator('#pixels iframe');await child.locator('body').waitFor();
    await child.locator('body').evaluate(el=>el.dataset.alive='yes');
    await click(action('views'));await shot('stack-picker');
    assert.ok(await page.locator('#stack-modes button').evaluateAll(items=>items.length===4 && items.every(b=>b.scrollHeight<=b.clientHeight+1)));
    assert.ok(await page.evaluate(async()=> (await dockAgent.act({steps:[{ref:'Fan',action:'press'}]})).ok));
    assert.equal(await view(),'fan');await shot('stack-fan');
    await click('#undo');assert.equal(await view(),'tabs');await click('#redo');assert.equal(await view(),'fan');
    for (const mode of ['fan','drum']) {
      if (mode==='drum') await choose(mode);
      const movement=await page.evaluate(()=>{
        document.querySelector('#p-wave [data-act=next]').dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
        const motions=[...document.querySelectorAll('#p-wave .turn-away>section,#p-wave>section')].flatMap(el=>el.getAnimations());
        for (const a of motions) {a.pause();a.currentTime=60;}
        return motions.map(a=>a.effect.getKeyframes()[0].transform);
      });
      assert.ok(movement.some(t=>t.includes(mode==='fan'?'rotateY':'rotateX')),JSON.stringify(movement));
      await shot('turn-'+mode);
      await click(action('prev'));await idle();assert.equal(await active(),'pixels');
      assert.equal(await child.locator('body').getAttribute('data-alive'),'yes');
      await click(action('prev'));await idle();assert.equal(await active(),'phase');
      await page.locator('#p-wave .bar').hover();await page.mouse.wheel(0,100);
      await page.waitForSelector('#p-wave[data-voice=pixels]');await idle();
      await page.focus('#tab-pixels');await key(mode==='fan'?'ArrowRight':'ArrowDown');
      assert.equal(await active(),'wave');assert.equal(await page.locator('.turn-away').count(),0);
      await key('ArrowLeft');assert.equal(await active(),'pixels');
    }
    await page.emulateMedia({reducedMotion:'reduce'});await click(action('next'));
    assert.equal(await page.locator('.turn-away').count(),0);assert.equal(await active(),'wave');
    await click(action('fold'));await click('#shelf button');await idle();assert.equal(await view(),'drum');
    const drag=async (src,dest)=>{
      const a=await page.locator(src).boundingBox(),b=await page.locator(dest).boundingBox();
      await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();
      await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.up();await idle();
    };
    await drag('#p-wave .grip','footer');assert.equal(await page.locator('.floating').getAttribute('data-view'),'drum');
    await click(action('dock'));await idle();assert.equal(await view(),'drum');
    await drag('#tab-tone','#p-presets');await click('#p-presets [data-act=views]');
    await click('#stack-modes [data-view=fan]');assert.equal(await page.getAttribute('#p-presets','data-view'),'fan');
    assert.equal(await view(),'drum');await click('#undo');await click('#undo');
    assert.equal(await child.locator('body').getAttribute('data-alive'),'yes');
    await page.setViewportSize({width:390,height:844});await shot('stack-narrow');
    assert.ok(await page.locator('#p-wave .bar').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await choose('keys');assert.equal(await page.locator('#tab-wave .name').isVisible(),false);
    await choose('tabs');assert.equal(await page.locator('.turn-away').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Per-stack views, SDK choice, real carousel axes, interruption, iframe state, wheel, keyboard, fold, narrow and reduced motion passed.');
  } finally {await browser.close();}
})();
