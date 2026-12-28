// Dedicated positive checks: a fallback is useful, but is not evidence of a GPU render.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const { chromium } = createRequire(new URL('../../ui/package.json', import.meta.url))('playwright-core');
const root = process.env.LAB_ROOT ? pathToFileURL(resolve(process.env.LAB_ROOT) + '/') : new URL('../lab/', import.meta.url);
const variants = {
  dock: 'material=pool', pixels: 'palette=sorbet', swarm: 'shape=moth',
  filament: 'style=gold', relief: 'style=cobalt', foil: 'material=bronze',
};
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge', headless:!process.env.HEADED});
const errors = [];
async function page(fallback = false) {
  const p = await browser.newPage({offline:true, reducedMotion:'reduce', viewport:{width:1280,height:820}});
  p.setDefaultTimeout(20000);
  p.on('pageerror', err => errors.push(`${p.url()} ${err.message}`));
  p.on('requestfailed', req => errors.push(req.url()));
  p.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  await p.addInitScript(fallback ? () => Object.defineProperty(navigator,'gpu',{value:undefined}) : () => {
    const submit = GPUQueue.prototype.submit;
    window.submissions = 0;
    GPUQueue.prototype.submit = function(...args) {
      window.submissions++;
      return submit.apply(this,args);
    };
  });
  return p;
}
const capture = (p,name) => process.env.CAPTURE && p.screenshot({path:fileURLToPath(new URL(`../exports/lab/${name}.png`,import.meta.url))});
try {
  const p = await page();
  for (const [study,variant] of Object.entries(variants)) {
    await p.goto(new URL(`${study}/index.html`,root).href);
    await p.waitForFunction(() => window.submissions && document.documentElement.dataset.renderer === 'gpu');
    const selector = `button[data-${variant}]`;
    const before = await p.evaluate(() => window.submissions);
    if (study === 'dock') await p.getByRole('button',{name:'Panel material'}).click();
    await p.locator(selector).click();
    assert.equal(await p.getAttribute(selector,'aria-pressed'),'true',study);
    await p.waitForFunction(n => window.submissions > n, before);
    if (study === 'pixels') {
      await p.click('#hatch');
      assert.match(await p.textContent('#count'), /3\s*\/\s*8/);
    }
    if (study === 'dock') {
      await p.locator('#depth').press('End');
      assert.equal(await p.textContent('#intensity-value'),'250%');
      assert.equal(await p.textContent('#amount'), await p.inputValue('#scan')+'%');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
      const idle = await p.evaluate(() => window.submissions);
      await p.waitForTimeout(250);
      assert.equal(await p.evaluate(() => window.submissions),idle,'dock should settle');
      await p.emulateMedia({reducedMotion:'no-preference'});
      await p.click('#play');
      await p.waitForFunction(() => document.getElementById('clock').innerText !== '01.01.01');
      const start = await p.locator('#p-wave').boundingBox();
      const to = await p.locator('#p-tone').boundingBox();
      await p.hover('#tab-phase');
      await p.mouse.down();
      await p.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:12});
      await p.locator('#preview[data-zone=stack]').waitFor();
      await p.locator('#tab-carry').waitFor();
      assert.equal(await p.locator('.held').count(),0);
      // Peeling one tab never lifts the active instrument or its seat.
      assert.ok(await p.isVisible('#p-wave > #wave'));
      assert.deepEqual(await p.locator('#p-wave').boundingBox(),start);
      await capture(p,'hold');
      await p.mouse.up();
      await p.locator('#p-tone #tab-phase[aria-selected=true]').waitFor();
      await p.click('#undo');
      await p.locator('#p-wave #tab-phase').waitFor();
      const at = await p.textContent('#clock');
      await p.waitForFunction(t => document.getElementById('clock').textContent !== t, at);
      assert.equal(await p.getAttribute('#play','aria-label'),'Pause loop');
      await p.click('#stop');
      await p.emulateMedia({reducedMotion:'reduce'});
    }
    await capture(p,study+'-alternate');
    assert.equal(await p.getAttribute('html','data-renderer'),'gpu');
    assert.deepEqual(errors,[]);
    console.log(`${study}: submitted frames, switched ${variant}`);
  }
  await p.goto(new URL('index.html#dock+dock',root).href);
  for (const [index,look] of ['liquid','pool'].entries()) {
    await p.frameLocator('iframe').nth(index).locator(`html[data-renderer=gpu][data-finish=${look}]`).waitFor();
  }
  await p.click('#compare');
  await p.frameLocator('iframe').locator('html[data-finish=liquid]').waitFor();
  await p.close();
  const backup = await page(true);
  await backup.setViewportSize({width:375,height:810});
  for (const study of Object.keys(variants)) {
    await backup.goto(new URL(`${study}/index.html`,root).href);
    await backup.locator('html[data-renderer=fallback]').waitFor();
    assert.match(await backup.textContent('#renderer'), /fallback|unavailable|static/i,study);
    if (study === 'dock') {
      await backup.click('#finish');
      const sample = await backup.locator('button[data-material=prism]');
      assert.ok((await sample.boundingBox()).width > 95);
      await sample.click();
      assert.equal(await backup.getAttribute('html','data-finish'),'prism');
      await backup.click('button[data-material=reef]');
      assert.equal(await backup.getAttribute('html','data-finish'),'reef');
      assert.equal(await backup.inputValue('#depth'),'0');
      assert.equal(await backup.evaluate(()=>window.rigidDock()),true);
      assert.deepEqual(await backup.evaluate(()=>{
        const changes=[];
        window.addEventListener('dockfinishchange',e=>changes.push(e.detail.material));
        return [window.setDockFinish('unknown'),window.setDockFinish('liquid'),window.setDockFinish('liquid'),changes];
      }),[false,true,true,['liquid']]);
      assert.equal(await backup.getAttribute('html','data-renderer'),'fallback');
      assert.match(await backup.textContent('#renderer'),/fallback/i);
    }
    assert.deepEqual(errors,[],study);
  }
  console.log(`DAW drag during playback, independent dock finishes and ${Object.keys(variants).length} no-GPU cases passed`);
} finally { await browser.close(); }
