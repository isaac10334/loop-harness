// node design/lab/dock/check-stability.cjs in installed Edge. Optional LAB_ROOT, HEADED.
const {chromium}=require('../../../ui/node_modules/playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=process.env.LAB_ROOT ? path.resolve(process.env.LAB_ROOT,'dock') : __dirname;
const url=pathToFileURL(path.join(root,'index.html')).href;
const chrome=['#play','#stop','#clock','#tempo','#finish','#undo','#reset','#inspect','#help'];
const seats=['#p-wave','#p-seq','#p-tone','#p-presets','#p-master'];

// Installed before parsing. Observe visibility itself, not the presence of a
// boot attribute. Delay the actual device, without substituting a renderer.
function observe(witnesses) {
  const boot=window.bootProbe={visible:0,waiting:0,submits:0,issues:[]};
  const gate=new Promise(resolve=>{window.releaseGPU=resolve;});
  const request=GPUAdapter.prototype.requestDevice, submit=GPUQueue.prototype.submit;
  GPUAdapter.prototype.requestDevice=async function(...args) {
    boot.requested=true;
    await gate;
    const device=await request.apply(this,args);
    device.lost.then(()=>{boot.released=true;});
    return device;
  };
  GPUQueue.prototype.submit=function(...args) { boot.submits++; return submit.apply(this,args); };
  const visible=el=>el?.checkVisibility({visibilityProperty:true,opacityProperty:true});
  // Re-query on every sample: selecting a tab can replace its article.
  window.trackBoxes=selectors=>{
    const stats={frames:0,peak:0};
    const rect=id=>{
      const el=document.querySelector(id);
      if (!visible(el)) throw Error(`Missing witness: ${id}`);
      const {x,y,width,height}=el.getBoundingClientRect();
      return [x,y,width,height];
    };
    const initial=selectors.map(rect);
    let frame;
    function sample() {
      stats.frames++;
      selectors.forEach((id,i)=>rect(id).forEach((n,j)=>{
        const d=Math.abs(n-initial[i][j]);
        if (d>stats.peak) Object.assign(stats,{peak:d,witness:id,axis:['x','y','width','height'][j],from:initial[i][j],to:n});
      }));
      frame=requestAnimationFrame(sample);
    }
    sample();
    return ()=>{cancelAnimationFrame(frame);return stats;};
  };
  let stop;
  function startup() {
    if (document.querySelector('header')) boot.waiting++;
    const shown=['header','main','footer','#play','#alloy'].some(id=>visible(document.querySelector(id)));
    if (shown) {
      const {renderer}=document.documentElement.dataset;
      if (!boot.visible++) {
        boot.first=renderer;
        if (!document.querySelector('#patch-name')?.textContent || !document.querySelector('#steps .pad') ||
            !document.querySelector('#v0')?.textContent) boot.issues.push('instruments not populated');
        stop=window.trackBoxes(witnesses);
      }
      if (renderer!==boot.first || !['gpu','fallback'].includes(renderer)) boot.issues.push('renderer changed during reveal');
      if (renderer==='gpu' && (!boot.submits || !visible(document.querySelector('#alloy')))) boot.issues.push('exposed before first GPU draw');
    } else if (boot.visible) boot.issues.push('desk disappeared again');
    if (boot.visible<10) requestAnimationFrame(startup);
    else boot.layout=stop();
  }
  requestAnimationFrame(startup);
}

function headerIssues() {
  const issues=[];
  for (const group of ['header > a,header > h1,.transport,header > nav','nav > button, #instruments','.transport button,#clock,.transport label']) {
    const boxes=[...document.querySelectorAll(group)].filter(el=>el.checkVisibility({visibilityProperty:true}));
    for (const [i,el] of boxes.entries()) {
      const r=el.getBoundingClientRect(), name=el.id || el.localName;
      if (r.left<-.25 || r.right>innerWidth+.25) issues.push(`${name} off screen`);
      for (const other of boxes.slice(i+1)) {
        const b=other.getBoundingClientRect(), dx=Math.min(r.right,b.right)-Math.max(r.left,b.left);
        if (dx>.25 && Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>.25)
          issues.push(`${name} overlaps ${other.id || other.localName} by ${dx.toFixed(1)}px`);
      }
    }
  }
  return issues;
}

(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:!process.env.HEADED,args:['--mute-audio']});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:1440,height:900},reducedMotion:'no-preference'});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if (!r.url().startsWith('file:')) errors.push(r.url());});
    const m=page.mouse, key=page.keyboard;
    const frames=n=>page.evaluate(async n=>{while(n--) await new Promise(requestAnimationFrame);},n);
    const click=s=>page.locator(s).click();
    const point=async (s,u=.5)=>{const r=await page.locator(s).first().boundingBox();return [r.x+u*r.width,r.y+r.height/2];};
    const report=(name,stats)=>{
      const detail=`${name}: ${stats.peak.toFixed(3)} CSS px in ${stats.frames} frames`;
      console.log(detail);
      if (stats.peak>.25 || stats.frames<3) errors.push(`${detail}, ${stats.witness} ${stats.axis} ${stats.from} → ${stats.to}`);
    };
    await page.addInitScript(observe,[...chrome,...seats,'#k0','#tab-wave','#volume']);
    // First stall past the bounded fallback. A late device must be disposed,
    // not paint a second UI over an already usable desk.
    await page.goto(url);
    await page.waitForFunction(()=>window.bootProbe.layout);
    const fallback=await page.evaluate(()=>window.bootProbe);
    assert.equal(fallback.first,'fallback'); assert.deepEqual(fallback.issues,[]);
    report('Fallback reveal',fallback.layout);
    await page.evaluate(()=>window.releaseGPU());
    await page.waitForFunction(()=>window.bootProbe.released);
    assert.equal(await page.getAttribute('html','data-renderer'),'fallback');
    assert.equal(await page.evaluate(()=>window.bootProbe.submits),0);

    // A cold deferred script, followed by a separately delayed WebGPU init.
    // Check browser paint timing as well as layout on both sides of the gate.
    let releaseScript;
    const script=new Promise(resolve=>{releaseScript=resolve;});
    let intercepted=false;
    await page.route('**/finish/dist/dock.js',async route=>{intercepted=true;await script;await route.continue();},{times:1});
    await page.reload({waitUntil:'commit'});
    try {
      await page.waitForFunction(()=>window.bootProbe.waiting>=5);
      assert.ok(intercepted,'the deferred renderer script must actually have been held');
      assert.equal(await page.evaluate(()=>window.bootProbe.requested),undefined);
    } finally { releaseScript(); }
    await page.waitForFunction(()=>window.bootProbe.requested && document.querySelector('#steps .pad'));
    await frames(5);
    assert.equal(await page.evaluate(()=>window.bootProbe.visible),0,'the desk flashed while loading');
    assert.equal(await page.evaluate(()=>performance.getEntriesByName('first-contentful-paint').length),0,'premature contentful paint');
    await page.evaluate(()=>window.releaseGPU());
    await page.waitForFunction(()=>window.bootProbe.layout);
    const ready=await page.evaluate(()=>window.bootProbe);
    assert.equal(ready.first,'gpu'); assert.deepEqual(ready.issues,[]);
    report('GPU reveal',ready.layout);
    await page.waitForFunction(()=>performance.getEntriesByName('first-contentful-paint').length);
    // Negative control: a transient two-pixel move must register even if the
    // button is back where it started by the time the action finishes.
    const control=await page.evaluate(async()=>{
      const el=document.querySelector('#help'), stop=window.trackBoxes(['#help']);
      el.style.translate='2px'; await new Promise(requestAnimationFrame);
      el.style.translate=''; await new Promise(requestAnimationFrame);
      return stop();
    });
    assert.ok(control.peak>=1.9,'tracker missed the injected shift');

    // Native text fields must still allow pointer selection and replacement.
    const search=page.locator('#query');
    await search.fill('solar drift');
    await m.move(...await point('#query',.02)); await m.down();
    await m.move(...await point('#query',.63),{steps:6}); await m.up();
    assert.ok(await search.evaluate(el=>el.selectionEnd>el.selectionStart),'search text must remain selectable');
    await search.fill('');
    await click('#tempo'); await key.press('Control+a'); await key.type('98'); await key.press('Tab');
    assert.equal(await page.inputValue('#tempo'),'98');
    await page.evaluate(()=>{
      window.stray=[];
      const check=()=>{
        const s=getSelection();
        if (!s.isCollapsed && s.toString().trim() && !window.stray.length) window.stray.push(s.toString().slice(0,80));
      };
      for (const event of ['selectionchange','pointermove','pointerup','click']) document.addEventListener(event,check,true);
    });
    for (const selector of ['h1','#patch-name','#clock','.seq-tools > span']) {
      await page.locator(selector).dblclick();
      await m.move(...await point(selector,.15)); await m.down(); await m.move(...await point(selector,.85),{steps:5}); await m.up();
    }
    const [x,y]=await point('#tab-seq');
    await m.move(x,y);await m.down();await m.move(x+3,y+1);await frames(2);
    assert.equal(await page.locator('.held').count(),0,'small pointer slop must not pick up the panel');
    await m.up();await m.move(x,y);await m.down();await m.move(...await point('#query'),{steps:10});
    await page.locator('.held').waitFor();await key.press('Escape');await m.up();
    await page.waitForFunction(()=>!window.dockFlow && !document.querySelector('.held,.arriving'));

    const controls=['#k0','#k1','#k2','#k3','#volume','#mute','#scan','#shapes','#tab-seq','#query','#steps .pad:last-child'];
    async function guard(name,selectors,act) {
      await page.evaluate(ids=>{window.stopTrack=window.trackBoxes(ids);},selectors);
      await act();await frames(4);
      report(name,await page.evaluate(()=>window.stopTrack()));
    }
    const stable=[...chrome,...seats,...controls];
    await guard('Play / clock / stop',stable,async()=>{
      await click('#play');await page.waitForFunction(()=>document.querySelector('#clock').textContent!=='01.01.01');await click('#stop');
    });
    await guard('Mute / level',stable,async()=>{
      await click('#mute');assert.equal(await page.getAttribute('#mute','aria-pressed'),'true');await click('#mute');
      await page.locator('#volume').press('Home');await frames(2);await page.locator('#volume').press('End');
    });
    await guard('Rotary / range',stable,async()=>{
      const [u,v]=await point('#k0');await m.move(u,v);await m.down();await m.move(u,v+104,{steps:8});await m.up();
      assert.equal(await page.inputValue('#k0'),'0');await page.locator('#k0').press('End');
      assert.equal(await page.inputValue('#k0'),'100');
    });
    await guard('Scan',stable,async()=>{
      await page.locator('#scan').press('Home');await frames(2);await page.locator('#scan').press('End');
      assert.equal(await page.textContent('#amount'),'100%');
    });
    await guard('Sequencer pad',stable,async()=>{
      const pad=page.locator('#steps .pad').first(), on=await pad.getAttribute('aria-pressed');
      await pad.click();assert.notEqual(await pad.getAttribute('aria-pressed'),on);
    });
    await guard('Materials / zero / max',stable,async()=>{
      await click('#finish');await click('button[data-material=pool]');
      await page.locator('#depth').press('Home');await frames(2);await page.locator('#depth').press('End');
      await click('button[data-material=liquid]');await key.press('Escape');
    });
    await guard('Tab switch',stable.filter(s=>!['#scan','#shapes'].includes(s)),async()=>{
      await click('#tab-phase');await page.locator('#shift').press('End');await frames(3);await click('#tab-wave');
    });
    // Inspect deliberately rotates the panels. Guard the surrounding chrome,
    // not the projected width of a rotating face.
    await guard('Inspect / return',[...chrome,'#bench','.seam'],async()=>{
      await click('#inspect');await page.locator('body[data-inspect]').waitFor();
      await page.waitForTimeout(380);await click('#inspect');await page.waitForTimeout(380);
    });
    assert.deepEqual(await page.evaluate(()=>window.stray),[],'desk gesture selected text');
    const widths=[320,360,375,390,391,440,441,600,730,731,790,791,820,821,850,851,960,961,1180,1181,1200,1201,1280,1410,1411,1440];
    for (const width of widths) {
      await page.setViewportSize({width,height:840});await frames(2);
      for (const issue of await page.evaluate(headerIssues)) errors.push(`${width}px: ${issue}`);
    }
    assert.deepEqual(errors,[]);
    console.log(`Edge passed: delayed GPU and fallback, native selection, no stray ranges, stationary neighbors and ${widths.length} header widths.`);
  } finally {await browser.close();}
})();
