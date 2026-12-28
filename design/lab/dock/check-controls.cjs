// Run with the repository's ui dependencies. CAPTURE=1 retains local review images.
const { chromium } = require('../../../ui/node_modules/playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1360, height: 860 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (!r.url().startsWith('file:')) errors.push(r.url()); });
    page.setDefaultTimeout(5000);
    const shot = async name => {
      if (process.env.CAPTURE) await page.screenshot({ path: path.resolve(__dirname, `../../exports/controls-${name}.png`) });
    };
    const profile = () => page.evaluate(() => [
      ...[{}, {shiftKey:true}, {ctrlKey:true}, {metaKey:true}, {altKey:true}].map(dragControls.action),
      dragControls.ratio(),
    ]);
    const defaults = ['auto', 'stack', 'swap', 'swap', 'float', .5];
    await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    assert.deepEqual(await profile(), defaults);
    await page.click('#help');
    await shot('desktop');
    await page.keyboard.down('Shift');
    assert.equal(await page.getAttribute('#drag-example', 'data-mode'), 'stack');
    await page.keyboard.up('Shift');
    await page.keyboard.press('Tab');
    assert.equal(await page.getAttribute('#drag-example', 'data-mode'), 'stack');
    for (const [key,op] of Object.entries({ default:'split', shift:'swap', ctrl:'group', alt:'auto' })) {
      await page.selectOption(`#drag-${key}`, op);
      assert.equal(await page.getAttribute('#drag-example', 'data-mode'), op);
    }
    for (const fraction of [.33, .5, .67]) {
      await page.click(`[name=drag-ratio][value="${fraction}"]`);
      assert.equal(await page.evaluate(() => dragControls.ratio()), fraction);
      const measured = await page.locator('.drag-map').evaluate(el => {
        const width = selector => el.querySelector(selector).getBoundingClientRect().width;
        return width('.drag-meter') / (width('.drag-meter') + width('.drag-scope'));
      });
      assert.ok(Math.abs(measured - fraction) < .001);
    }
    await page.click('#guide-keys summary');
    await shot('reference');
    await page.click('#guide-done');
    assert.deepEqual(await profile(), ['split', 'swap', 'group', 'group', 'auto', .67]);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'help');
    // Drag a tab out of a multi-tab group. Modifiers must work without moving
    // the pointer, and changing a split during the drag must not save that size.
    async function drag() {
      const tab = await page.locator('#tab-phase').boundingBox();
      const dest = await page.locator('#p-seq').boundingBox();
      await page.mouse.move(tab.x+tab.width/2, tab.y+tab.height/2);
      await page.mouse.down();
      await page.mouse.move(dest.x+dest.width*.84, dest.y+dest.height/2, {steps:6});
      await page.waitForSelector('#preview[data-zone=east]');
    }
    async function cancel() {
      await page.keyboard.press('Escape');
      await page.mouse.up();
      assert.equal(await page.locator('#rail').isVisible(), false);
    }
    await drag();
    assert.match(await page.getAttribute('#preview','data-zone'), /west|east/);
    assert.match(await page.innerText('#preview'), /67%/);
    for (const [key, text] of [['1','33%'], ['2','50%'], ['3','67%']]) {
      await page.keyboard.press(key);
      assert.equal(await page.innerText('#rail .drag-size b'), text);
      assert.ok((await page.innerText('#preview')).includes(text));
    }
    for (const [key, op, zone] of [['Shift','Swap','swap'], ['Control','Group','east'], ['Alt','Auto','east']]) {
      await page.keyboard.down(key);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.innerText('#rail [data-lit] span'), op);
      assert.equal(await page.getAttribute('#preview', 'data-zone'), zone);
      assert.equal(await page.locator('.held [role=tab]').count(), op==='Group' ? 2 : 0);
      assert.equal(await page.locator('.held > section').count(), op==='Group' ? 1 : 0);
      assert.equal(await page.isVisible('#tab-carry'),op!=='Group');
      if (key==='Control') await shot('rail');
      await page.keyboard.up(key);
      assert.equal(await page.innerText('#rail .drag-mode'), 'Split');
    }
    await page.keyboard.press('1');
    await cancel();
    await drag();
    assert.equal(await page.innerText('#rail .drag-size b'), '67%');
    await page.keyboard.down('Shift');
    await page.mouse.up();
    await page.keyboard.up('Shift');
    assert.equal(await page.locator('#p-seq #tab-phase').count(), 1);
    await page.keyboard.press('Control+z');
    assert.equal(await page.locator('#p-wave #tab-phase').count(), 1);
    // Check the rail independently of a surface resize canceling the real drag.
    await page.evaluate(() => {
      document.body.dataset.drag = 'dock';
      dragControls.legend(dragControls.action({ctrlKey:true}), .33);
    });
    for (const width of [940, 730, 660, 520, 390, 320]) {
      await page.setViewportSize({width, height: 700});
      assert.ok(await page.locator('#rail').evaluate(e => e.clientWidth >= e.scrollWidth), `rail at ${width}`);
    }
    await page.evaluate(() => delete document.body.dataset.drag);
    await page.emulateMedia({ reducedMotion:'reduce' });
    await page.click('#help');
    await shot('phone');
    await page.click('#drag-reset');
    assert.deepEqual(await profile(), defaults);
    await page.click('#guide-keys summary');
    assert.ok(await page.locator('#guide').evaluate(e => e.clientWidth >= e.scrollWidth));
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#guide').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log('Dock guide, keyboard previews, remaps, ratio, responsive rail and restore passed.');
  } finally { await browser.close(); }
})();
