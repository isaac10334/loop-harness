import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(new URL('../../../ui/package.json', import.meta.url))('playwright-core');
const browser = await chromium.launch({channel:'msedge'});
try {
  const page = await browser.newPage({offline:true, reducedMotion:'reduce', viewport:{width:1240, height:735}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(4000);
  await page.goto(new URL('../index.html#learning', import.meta.url).href);
  const panel = page.locator('.lr-console');
  const control = name => panel.locator(`[data-key="${name}"]`);
  const minutes = () => page.evaluate(() => Orbit.forecast().minutes);
  const baseline = await minutes();
  const map = panel.getByRole('slider');
  await map.press('End');
  assert.match(await map.getAttribute('aria-valuetext'), /covers 36 of 36/);
  await map.press('Home');
  assert.match(await map.getAttribute('aria-valuetext'), /covers 0 of 36/);
  await control('next').press('Enter');
  assert.ok(Number(await map.inputValue()) > 0);
  const fitted = () => panel.locator('.lr-output strong').innerText();
  const original = await fitted();
  await control('clean').press('Enter');
  assert.notEqual(await fitted(), original, 'Removing correction time must change the preview');
  assert.equal(await minutes(), baseline);
  await control('full').press('Enter');
  assert.equal(await fitted(), original);
  await control('owner').selectOption('pip');
  const alternate = await fitted();
  assert.notEqual(original, alternate);
  await control('provider').selectOption('Heron');
  assert.notEqual(alternate, await fitted());
  assert.equal(await minutes(), baseline, 'Preview must not reassign the plan');
  await control('clear').press('Enter');
  assert.equal(await fitted(), original);
  assert.equal(await control('owner').evaluate(el => document.activeElement===el), true);
  for (const [kind,delta,claim,proof] of [['blocked',12,76,0], ['early',-7,100,100], ['revised',14,65,25], ['failure',12,100,50]]) {
    await control(kind).click();
    assert.equal(await minutes(), baseline+delta);
    const status = await control('task-glacier').locator(':scope > span').allTextContents();
    assert.deepEqual(status.slice(-2), [`${claim}%`,`${proof}%`]);
    for (let i=8; i<=10; i++) {
      await control('advance').press('Enter');
      assert.equal(await page.evaluate(()=>Orbit.state.step),i);
    }
    assert.equal(await control('amber').evaluate(el=>document.activeElement===el),true);
    await control('neither').press('Enter');
    assert.match(await panel.locator('.lr-print header').innerText(), /37 simulated runs/);
    assert.match(await panel.locator('[data-slip]').innerText(), /Lakeshore/);
    const history = await page.evaluate(()=>{
      const t = Orbit.state.tasks.find(t=>t.id==='glacier');
      const current = Orbit.calibration(Orbit.state,t);
      const next = Orbit.calibration(Orbit.state,t,true);
      return [current.samples.length, next.samples.length, current.factor!==next.factor, next.samples.at(-1).redo];
    });
    assert.deepEqual(history,[36,37,true,kind==='failure' ? 8 : 0]);
    assert.equal(await minutes(),baseline+delta,'New sample must not change the finished forecast');
    await control('advance').click();
    assert.match(await panel.locator('.lr-print header').innerText(), /36 simulated runs/);
  }
  await control('task-amber').click();
  await page.evaluate(()=>{Orbit.open('plan'); Orbit.open('learning');});
  assert.equal(await control('task').inputValue(),'amber');
  await page.evaluate(()=>{Orbit.state.people.mira.alias='<test & name>'; Orbit.emit('people');});
  assert.equal(await control('owner').locator('option:checked').textContent(), '<test & name>');
  for (const width of [1280,1024,920,880,720,600,480,360,320]) {
    await page.setViewportSize({width,height:560});
    await map.press('End');
    const excess = await page.locator('.orbit-panel').evaluate(el=>el.scrollWidth-el.clientWidth);
    assert.equal(excess, 0, `Horizontal overflow at ${width}px`);
  }
  assert.deepEqual(errors,[]);
  console.log('Learning: shared forecast, keyboard, 4 incidents, final records, rewind, remount and responsive widths passed.');
} finally {
  await browser.close();
}
