// node design/lab/dock/check-glass.cjs after both GPU builds. Optional CAPTURE=1.
const { chromium } = require('../../../ui/node_modules/playwright-core');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:!process.env.HEADED});
  const url = pathToFileURL(path.join(__dirname,'index.html')).href;
  try {
    const p = await browser.newPage({offline:true,viewport:{width:1440,height:900},reducedMotion:'no-preference'});
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if (!r.url().startsWith('file:')) errors.push(r.url());});
    await p.addInitScript(() => {
      window.passes = 0;
      // Observe real browser render passes, not a renderer string or a CSS change.
      const begin = GPUCommandEncoder.prototype.beginRenderPass;
      GPUCommandEncoder.prototype.beginRenderPass = function(...args) { window.passes++; return begin.apply(this,args); };
    });
    const snap = name => process.env.CAPTURE && p.screenshot({path:path.resolve(__dirname,`../../exports/glass-${name}.png`)});
    const settle = () => p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const ready = () => p.waitForFunction(()=>document.querySelector('#glass-film[data-ready]') && document.querySelector('#alloy[data-ready]') && window.passes>=8);
    const passes = () => p.evaluate(()=>window.passes);
    const idle = async () => {
      await settle();
      const n = await passes();
      await p.waitForTimeout(180);
      assert.equal(await passes(),n,'a resting dock must stop submitting work');
    };
    const choose = async name => {
      await p.click('#finish');
      const button=p.locator(`button[data-material=${name}]`);
      await button.click();
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      await p.keyboard.press('Escape');
      await settle();
    };
    await p.goto(url);
    await ready();
    await idle();
    await snap('desktop');
    const before=await passes();
    await p.hover('#tab-wave');
    await p.waitForFunction(n=>window.passes>=n+8,before);
    await idle();
    const wave=await p.locator('#p-wave').boundingBox();
    const cx=wave.x+wave.width/2, cy=wave.y+wave.height/2;
    for (const name of ['liquid','ember']) {
      if (name==='ember') { await choose(name); await snap('ember'); }
      await p.hover('#tab-seq');
      await p.mouse.down();
      await p.mouse.move(cx,cy,{steps:8});
      await p.locator('#compass [data-zone=stack].lit').waitFor();
      await p.locator('#optic-back:visible').waitFor();
      await snap(`${name}-stack`);
      await p.mouse.move(cx+78,cy,{steps:5});
      await p.locator('#compass [data-zone=east].lit').waitFor();
      await settle();
      assert.ok(await p.locator('#preview').evaluate(el=>el.style.maskImage.includes('radial-gradient')));
      await snap(`${name}-split`);
      await p.mouse.move(cx,888);
      await p.locator('#preview[data-zone=float]').waitFor();
      await settle();
      assert.equal(await p.locator('#preview').evaluate(el=>el.style.maskImage),'');
      assert.ok(await p.isHidden('#optic-back'));
      await p.keyboard.press('Escape'); await p.mouse.up(); await idle();
      assert.equal(await p.locator('#overlay').count(),0);
    }
    for (const name of ['lattice','opal','ink','liquid']) await choose(name);
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.click('#finish');
    await p.locator('#depth').press('Home');
    assert.equal(await p.locator('main > canvas[data-ready]').count(),0);
    await p.locator('#depth').press('End');
    await p.keyboard.press('Escape');
    await ready(); await idle();
    const still=await passes();
    await p.mouse.move(50,90,{steps:10}); await settle();
    assert.equal(await passes(),still,'reduced motion ignores passive pointer movement');
    await p.setViewportSize({width:390,height:844});
    await p.reload(); await ready(); await settle(); await snap('phone');
    await p.route('**/liquid/dist/glass.js',route=>route.abort());
    await p.reload();
    await p.locator('html[data-renderer=fallback]').waitFor();
    assert.match(await p.textContent('#renderer'),/fallback/i);
    await choose('ember');
    await p.locator('html[data-renderer=gpu]').waitFor();
    await p.route('**/finish/dist/engine.js',route=>route.abort());
    await p.reload();
    await choose('ink');
    assert.equal(await p.getAttribute('html','data-renderer'),'fallback');
    assert.deepEqual(errors,[]);
    console.log('Edge passed: Liquid seven-pass + bevel, live wheel, float, cancel, idle, finishes, reduced motion, narrow layout, missing bundles.');
  } finally { await browser.close(); }
})();
