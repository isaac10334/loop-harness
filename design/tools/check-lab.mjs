// Playwright exercises the shipped file URLs, including an independent control for drift.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, globSync } from 'node:fs';

const { chromium } = createRequire(new URL('../../ui/package.json', import.meta.url))('playwright-core');
const root = new URL('../lab/', import.meta.url);
const optional = ['liquid/dist/glass.js','finish/dist/engine.js'].map(path => new URL(path, root));
for (const file of globSync(['*.css', '*/*.css'], {cwd: root})) {
  const css = readFileSync(new URL(file.replaceAll('\\', '/'), root), 'utf8');
  assert.doesNotMatch(css, /\btransition(?:-property)?\s*:[^;{}]*\ball\b/i, `${file}: name the properties that are meant to move`);
}
const captures = new URL('../exports/lab/', root);
if (process.env.CAPTURE) mkdirSync(captures, { recursive: true });
const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'msedge'});
const p = await browser.newPage({offline:true, viewport:{width:1440, height:900}});
const errors = [];
p.setDefaultTimeout(15000);
p.on('pageerror', err => errors.push(err.message));
p.on('requestfailed', r => {
  if (!optional.some(url => r.url() === url.href && !existsSync(url))) errors.push(`${r.url()}: ${r.failure()?.errorText}`);
});
const click = selector => p.locator(selector).click();
const attr = (selector, key) => p.locator(selector).getAttribute(key);
const input = selector => p.locator(selector).inputValue();
const count = selector => p.locator(selector).count();
const capture = name => process.env.CAPTURE && p.screenshot({path:fileURLToPath(new URL(`${name}.png`, captures))});
async function open(name) {
  const folder = name === 'workday' ? '../orbit' : name;
  await p.goto(new URL(folder ? `${folder}/index.html` : 'index.html#widget', root).href);
  await p.evaluate(() => document.fonts.ready.then(() => true));
  assert.deepEqual(errors, [], name);
}

// CLS ignores recent input. Sample the *neighbors*, not the item that intentionally morphs.
async function guard(name, selector, act, negative = false) {
  await p.evaluate(selector => {
    const boxes = [...document.querySelectorAll(selector)].filter(el => el.getClientRects().length);
    if (boxes.length < 2) throw Error(`Not enough witnesses: ${selector}`);
    const rect = el => {
      const {x,y,width,height} = el.getBoundingClientRect();
      return [x,y,width,height];
    };
    const initial = boxes.map(rect);
    let peak = 0, frames = 0, frame, witness;
    function sample() {
      frames++;
      boxes.forEach((el,i) => {
        const delta = Math.max(...rect(el).map((x,j) => Math.abs(x-initial[i][j])));
        if (!el.isConnected || delta > peak) {
          peak = !el.isConnected ? Infinity : delta;
          witness = el.id || el.dataset.stable || el.className;
        }
      });
      frame = requestAnimationFrame(sample);
    }
    sample();
    window.endGuard = () => {cancelAnimationFrame(frame); return {peak,frames,witness};};
  }, selector);
  await act();
  await p.waitForTimeout(360); // Include the end of a reversing pointer transition.
  const {peak,frames,witness} = await p.evaluate(() => window.endGuard());
  console.log(`${name}: ${peak.toFixed(3)} CSS px peak in ${frames} samples`);
  assert.ok(frames >= 3 && (negative ? peak >= 0.5 : peak <= 0.25), `${name}: ${witness} drifted ${peak}px`);
}

try {
  await p.emulateMedia({reducedMotion:'reduce'});
  await open();
  const studies = await p.locator('nav a').evaluateAll(items => items.map(a => a.dataset.key));
  assert.equal(studies.length,14);
  assert.ok(studies.includes('workday'));
  await click('nav [data-key=workday]');
  await p.frameLocator('iframe').locator('#work[data-panel=scene] path-lens').waitFor();
  await click('nav [data-key=widget]');
  await click('#gpu-filter');
  assert.equal(await count('nav a:visible'),7);
  await p.locator('nav [data-key=pixels]').press('ArrowUp');
  assert.equal(await attr('nav :focus','data-key'),'dock');
  await p.keyboard.press('ArrowDown');
  assert.equal(await attr('nav :focus','data-key'),'pixels');
  await click('#gpu-filter');
  await p.frameLocator('iframe').locator('#plot').waitFor();
  await capture('gallery');
  await p.locator('nav a').first().press('ArrowDown');
  assert.equal(await attr('nav :focus','data-key'),'library');
  await click('#references');
  await p.fill('#book input','notion');
  assert.equal(await count('#book article'),1);
  await p.fill('#book input',''); // Native search can consume Escape to clear its value.
  await p.keyboard.press('Escape');
  await p.locator('#references:focus').waitFor();
  await click('.pick');
  await click('#review');
  await p.fill('#picks textarea','Keep the plotter');
  await p.keyboard.press('Escape');
  const frame = p.frameLocator('iframe').first();
  await frame.locator('#twist').press('Home');
  await click('#compare');
  assert.equal(await count('iframe'),2);
  assert.notEqual(await p.frameLocator('iframe').last().locator('#twist').inputValue(),'0');
  await p.locator('.strip select').last().selectOption('library');
  await p.frameLocator('iframe').last().locator('#grid').waitFor();
  await capture('compare');
  await click('#compare');
  assert.equal(await frame.locator('#twist').inputValue(),'0');
  await click('#review');
  assert.equal(await input('textarea'),'Keep the plotter');
  await p.keyboard.press('Escape');
  assert.deepEqual(errors,[]);

  await p.setViewportSize({width:375,height:810});
  await click('#toggle');
  assert.equal(await p.locator('main').evaluate(el => el.inert),true);
  await click('nav [data-key=pulse]');
  await p.frameLocator('iframe').locator('#activity').waitFor();
  assert.equal(await p.locator('main').evaluate(el => el.inert),false);
  await p.setViewportSize({width:1440,height:900});
  await p.emulateMedia({reducedMotion:'no-preference'});
  await open('widget');
  const active = () => p.textContent('#variant span');
  const original = await active();
  await guard('Widget fork / edit / check / roll back','[data-stable]',async () => {
    await p.click('#instrument',{button:'right'});
    await click('#fork');
    await p.fill('#name',original);
    await click('#preview');
    await click('#check');
    assert.ok(await p.isDisabled('#switch'));
    await p.fill('#name','New ink');
    await click('#check');
    await p.locator('#petals').press('ArrowDown');
    assert.ok(await p.isDisabled('#switch'));
    await click('#check');
    await capture('fork');
    await click('#switch');
    assert.equal(await active(),'New ink');
    await click('#rollback');
    assert.equal(await active(),original);
    assert.match(await p.textContent('#history'),/New ink/);
    await p.keyboard.press('Escape');
  });
  await p.keyboard.press('F1');
  await p.locator('#notes').waitFor();
  await p.locator('#twist').press('End');
  await p.keyboard.press('Escape');
  assert.equal(await input('#twist'),'100');
  assert.equal(await p.isVisible('#notes'),false);

  await open('library');
  const rows = p.locator('[data-row]');
  await rows.first().waitFor();
  await guard('Asset hover / focus / multiselect','[data-stable], [data-row]:nth-of-type(-n+4), [data-layout]',async () => {
    await rows.first().hover();
    await rows.first().locator('[data-open]').focus();
    await rows.first().click();
    await rows.nth(3).click({modifiers:['Shift']});
    assert.equal(await count('[data-row][aria-selected=true]'),4);
  });
  await rows.first().hover();
  await rows.first().locator('[data-open]').click();
  const title = await p.textContent('#asset');
  for (const mode of ['modal','full','tab','side']) {
    await click(`#peek [data-mode="${mode}"]`);
    assert.equal(await attr('body','data-presentation'),mode);
    assert.equal(await p.textContent('#asset'),title);
  }
  await p.keyboard.press('Escape');
  await click('[data-layout]');
  await click('[data-view="gallery"]');
  assert.equal(await attr('#grid','data-kind'),'gallery');

  await open('pulse');
  const state = () => attr('#activity','data-state');
  await guard('Live activity stop / retry / failure','[data-stable]',async () => {
    await click('#run');
    assert.equal(await state(),'running');
    await click('#expand');
    await click('#run');
    assert.equal(await state(),'canceled');
    await click('#run');
    await click('#fail');
    assert.equal(await state(),'failed');
  });
  await guard('Injected shift (must detect)','[data-stable]',() => click('#glitch'),true);

  await open('dock');
  const before = await count('[data-group]');
  await p.locator('#tab-phase').dragTo(p.locator('#p-tone'));
  await p.locator('#p-tone #tab-phase[aria-selected=true]').waitFor();
  await click('#undo');
  assert.equal(await count('[data-group]'),before);
  await click('#p-wave [data-act=float]');
  assert.equal(await count('.floating'),1);
  await click('.floating [data-act=dock]');
  assert.equal(await count('.floating'),0);

  await open('patch');
  await click('#json');
  const snapshot = JSON.parse(await input('#json-text'));
  await p.fill('#json-text',JSON.stringify({...snapshot,bindings:{'weave.scale':{ref:'missing.signal',from:0,to:1}}}));
  await click('#apply-json');
  assert.match(await p.textContent('#json-error'),/unchanged/i);
  await click('#revert');
  assert.deepEqual(JSON.parse(await input('#json-text')),snapshot);
  snapshot.nodes.weave.scale = 71;
  await p.fill('#json-text',JSON.stringify(snapshot));
  await click('#apply-json');
  assert.equal(await p.isVisible('#json-text'),false);
  await click('#json');
  assert.deepEqual(JSON.parse(await input('#json-text')),snapshot);

  await open('relay');
  for (const n of [0,1,2]) await click(`button[data-directors="${n}"]`);
  for (const phase of ['sent','accepted','carried','done']) {
    await click('#advance');
    assert.equal(await attr('#request','data-phase'),phase);
  }
  await open('forecast');
  await click('#send-brief');
  await click('[data-view=ren]');
  await click('[data-weather=snow]');
  assert.equal(await attr('[data-view=ren]','aria-pressed'),'true');
  await click('#neither');
  assert.ok(await p.isVisible('#receipt'));
  await click('[data-demo=relay]');
  await p.frameLocator('#instrument iframe').locator('#advance').waitFor();
  await click('#back');
  await p.locator('#instrument iframe').waitFor({state:'detached'});
  assert.ok(await p.isVisible('#receipt'));
  await open('liquid');
  await click('#mix');
  await click('#restore');
  await p.locator('#engine').filter({hasText:/WebGPU|CSS fallback/}).waitFor();
  console.log('Liquid layout:',await p.textContent('#engine'));

  await p.emulateMedia({reducedMotion:'reduce'});
  await p.goto(new URL('index.html#retired',root).href);
  assert.equal(new URL(p.url()).hash,'#widget','a retired study link should open the default study');
  await p.frameLocator('iframe').locator('#plot').waitFor();
  for (const width of [1280,375]) {
    await p.setViewportSize({width,height:810});
    for (const id of ['',...studies]) {
      await open(id);
      if (await count('#renderer')) {
        await p.locator('html[data-renderer]').waitFor();
        await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth-innerWidth);
      assert.ok(overflow<=1,`${id || 'gallery'} at ${width}px overflows by ${overflow}`);
      await capture(`${id || 'lab'}-${width}`);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Offline lab checks passed');
} finally { await browser.close(); }
