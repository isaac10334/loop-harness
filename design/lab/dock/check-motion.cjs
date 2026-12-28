// Check the visible trajectory, not just the committed layout.
const {chromium}=require('../../../ui/node_modules/playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:!process.env.HEADED,args:['--mute-audio']});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1360,height:840},reducedMotion:'no-preference'});
    page.setDefaultTimeout(6500);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    const root=process.env.LAB_ROOT ? path.resolve(process.env.LAB_ROOT,'dock') : __dirname;
    const m=page.mouse,k=page.keyboard;
    const el=s=>page.locator(s).first();
    const rect=s=>el(s).boundingBox();
    const aim=async(s,u=.5,v=.5)=>{const b=await rect(s);return [b.x+u*b.width,b.y+v*b.height];};
    const grab=async s=>{const pt=await aim(s);await m.move(...pt);await m.down();return pt;};
    const frames=n=>page.evaluate(async n=>{while(n--)await new Promise(requestAnimationFrame);},n);
    const atRest=()=>page.waitForFunction(()=>!document.querySelector('#bench[data-settling],.held') && !window.dockFlow);
    const shot=async name=>{if(process.env.CAPTURE_DIR)await page.screenshot({path:path.join(process.env.CAPTURE_DIR,`motion-${name}.png`)});};
    const checkZone=z=>page.waitForSelector(`#preview[data-zone=${z}]`);
    const cancel=async()=>{await k.press('Escape');await m.up();await atRest();};
    const start=async()=>{
      await page.goto(pathToFileURL(process.env.DOCK_HTML || path.join(root,'index.html')).href);
      await page.waitForSelector('html:not([data-boot]) #tab-phase');
    };
    await start();
    assert.equal(await el('html').getAttribute('data-renderer'),'gpu');
    await page.getByRole('button',{name:'Play loop'}).click();
    await page.waitForFunction(()=>document.querySelector('#steps.playing'));
    const seq=await rect('#p-seq'), wave=await rect('#p-wave');
    const left=await aim('#p-wave',.13),right=await aim('#p-wave',.85);
    const [x,y]=await grab('#tab-seq');
    await page.evaluate(({x,y})=>{
      const box=s=>document.querySelector(s).getBoundingClientRect();
      const a=box('#tab-seq'), b=box('#p-seq'), node=document.querySelector('#seq');
      const play=box('#play');
      const stats=window.stats={samples:0,peak:0,stable:0,face:0,targetWidths:[],frames:[],clock:new Set(),retained:true};
      function sample(t) {
        if (stats.stop) return;
        const f=window.dockFlow;
        if (f && document.querySelector('.held')) {
          const r=box('.held'), tab=box('#tab-seq'), p=box('#play');
          stats.samples++;
          stats.peak=Math.max(stats.peak,Math.abs(r.x-b.x-f.x+x),Math.abs(r.y-b.y-f.y+y));
          stats.face=Math.max(stats.face,Math.abs(tab.x-a.x-f.x+x),Math.abs(tab.y-a.y-f.y+y));
          stats.stable=Math.max(stats.stable,Math.abs(p.x-play.x),Math.abs(p.y-play.y));
          stats.targetWidths.push(box('#p-wave').width);
          stats.frames.push(t);
          stats.retained &&= node===document.querySelector('.held > #seq') && node.querySelector('#steps').classList.contains('playing');
          stats.clock.add(document.querySelector('#clock').textContent);
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    },{x,y});
    await m.move(x+148,y+7,{steps:8});await frames(6);await shot('peel');
    await m.move(...left,{steps:8});await checkZone('west');await frames(3);await shot('opening');
    for (let i=0;i<5;i++) {
      await m.move(...right,{steps:3});await checkZone('east');
      await m.move(...left,{steps:3});await checkZone('west');
    }
    await page.waitForFunction(()=>window.stats.clock.size>2);
    await page.waitForTimeout(450);
    const settled=await rect('#p-wave');await frames(9);assert.deepEqual(await rect('#p-wave'),settled);
    assert.deepEqual(settled,wave,'preview moved the panel away from its hit zones');
    await shot('cut');
    const metrics=await page.evaluate(()=>{
      const s=window.stats;s.stop=true;
      const times=s.frames.slice(1).map((t,i)=>t-s.frames[i]).sort((a,b)=>a-b);
      return {samples:s.samples,peak:s.peak,face:s.face,stable:s.stable,retained:s.retained,beats:s.clock.size,
        widths:new Set(s.targetWidths.map(Math.round)).size,p50:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)]};
    });
    console.log('Edge RAF samples during playback (CSS px and ms, not GPU timing):',metrics);
    assert.ok(metrics.samples>15 && metrics.widths===1 && metrics.retained);
    assert.ok(metrics.peak<=.51 && metrics.face<=.51 && metrics.stable===0);
    await cancel();assert.deepEqual(await rect('#p-seq'),seq);assert.deepEqual(await rect('#p-wave'),wave);
    assert.ok(await el('#undo').isDisabled());

    // A pinned throw through a neighbor must stay on the same instrument.
    const [u,v]=await aim('#p-wave');
    await grab('#tab-seq');await m.move(u,v);await checkZone('stack');await k.press('Space');
    for(const [distance,share] of [[56,33],[100,50],[145,67],[98,50]]) {
      await m.move(u+distance,v,{steps:4});await checkZone('east');
      assert.equal(await el('.drag-size b').innerText(),share+'%');
    }
    await m.move(u+420,v);await checkZone('east');assert.equal(await el('.contact').getAttribute('id'),'p-wave');
    await m.move(u,v);await k.press('ArrowRight');await k.press('2');await checkZone('east');
    await shot('pin');
    const expected=await rect('#preview');
    await m.up();await atRest();assert.deepEqual(await rect('#p-seq'),expected);
    await k.press('Control+z');assert.deepEqual(await rect('#p-wave'),wave);

    // Start a second gesture on the moving body, before the first one lands.
    await grab('#tab-seq');await m.move(...left);await checkZone('west');
    // Advance exactly two frames: a round trip to the test runner can take
    // longer than the entire spring on loaded hosts. Mouse events stay real.
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now()+500));
    await m.up();await page.clock.runFor(32);
    const held=await aim('.arriving #tab-seq');
    await m.move(...held);await m.down();await m.move(u+40,v+12);
    await page.clock.runFor(16);await page.clock.resume();await page.waitForSelector('.held');
    await shot('interrupt');await cancel();await k.press('Control+z');assert.deepEqual(await rect('#p-seq'),seq);
    await k.press('Control+Shift+z');await k.press('Control+z');
    assert.equal(await el('#play').getAttribute('aria-label'),'Pause loop');
    await page.click('#stop');

    const [sx,sy]=await aim('#seam0');
    await grab('#tab-phase');await m.move(sx,sy-90);await frames(2);await m.move(sx,sy-30,{steps:4});
    await checkZone('splice');await k.press('1');await frames(10);await shot('splice');
    const channel=await rect('#preview');assert.equal(channel.height,(await rect('main')).height);
    await m.up();await atRest();assert.deepEqual(await rect('article:has(#tab-phase)'),channel);
    await k.press('Control+z');
    const [tx,ty]=await aim('#seam1');
    await grab('#tab-wave');await m.move(tx,ty-50);await frames(2);await m.move(tx,ty);await frames(2);
    assert.equal(await page.locator('#preview[data-zone=splice]').count(),0,'crossing without tracing');
    await m.move(tx+65,ty,{steps:5});await checkZone('splice');
    const row=await rect('#preview[data-row]');assert.equal(row.width,seq.width);
    assert.ok((await el('#intent').innerText()).endsWith(await el('.drag-size b').innerText()));
    await m.up();await atRest();assert.deepEqual(await rect('article:has(#tab-wave)'),row);
    await k.press('Control+z');await page.focus('#tab-wave');await k.press('Shift+F10');
    await page.click('#splices summary');await page.click('[data-splice="0"]');await atRest();
    assert.equal((await rect('article:has(#tab-wave)')).height,channel.height);
    await k.press('Control+z');
    await grab('#tab-seq');await m.move(...right);await checkZone('east');
    await page.evaluate(()=>document.querySelector('#bench').releasePointerCapture(1));
    await m.move(u,v);await m.up();await atRest();assert.deepEqual(await rect('#p-seq'),seq);
    assert.ok(await el('#undo').isDisabled());
    console.log('Pin sizing, interrupted settle, splice, Arrange, capture loss and history passed.');

    // The five-key stack used to hide three instruments behind overflow.
    await page.emulateMedia({reducedMotion:'reduce'});
    for (const handle of ['#p-wave .grip','#tab-presets','#tab-master']) {
      const center=await aim('#p-tone');await grab(handle);await m.move(...center);await checkZone('stack');await m.up();await atRest();
    }
    for (const width of [1180,760]) {
      await page.setViewportSize({width,height:800});await frames(2);await shot(`cluster-${width}`);
      const list=el('#p-tone [role=tablist]');
      assert.equal(await list.getByRole('tab').count(),5);
      assert.ok(await list.evaluate(l=>l.scrollWidth<=l.clientWidth+1 && [...l.children].every(t=>t.clientWidth>=24 && t.ariaLabel)));
      await list.getByRole('tab',{name:'Tone'}).click();
      assert.equal(await el('#tab-tone').getAttribute('aria-selected'),'true');
    }
    for (const width of [1024,760,390,320]) {
      await page.setViewportSize({width,height:800});await start();
      await page.emulateMedia({reducedMotion:'reduce'});
      await shot(`idle-${width}`);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth && [...document.querySelectorAll('.bar')].every(bar=>bar.scrollWidth<=bar.clientWidth+1)));
      const point=await aim('#p-seq');await grab('#tab-phase');await m.move(...point);await checkZone('stack');
      await shot(`stack-${width}`);await m.up();await atRest();
      assert.ok(await el('#p-seq #tab-phase').isVisible());
      assert.equal(await page.locator('.arriving,.held,.contact,#overlay').count(),0);
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})();
