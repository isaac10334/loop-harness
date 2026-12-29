import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { studies, studyIds } from '../lab/studies.ts';
import { serve } from './dev.ts';

const studio = await serve(0, false);
let browser;
try {
  const { url } = studio;
  for (const path of [
    '/node_modules/esbuild/package.json',
    '/exports/Loop%20Harness.html',
    '/.git/config',
    '/%2e%2e%2fui/chat.js',
  ]) {
    assert.equal((await fetch(url + path)).status, 404, path);
  }
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    args: ['--mute-audio'],
  });
  const page = await browser.newPage({
    viewport: { width: 1420, height: 860 },
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', (error) => errors.push(error.stack));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url());
  });
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === url) return route.continue();
    errors.push(route.request().url());
    return route.abort();
  });

  await page.goto(url);
  await page.locator('html:not([data-boot]) #tab-workday').waitFor();
  assert.equal(await page.title(), 'Loop Harness · Studio');
  assert.equal(await page.locator('#catalog [data-instrument]').count(), studyIds.length + 4);
  const prompt = await page.inputValue('#instruction');
  const owner = await page.inputValue('#owner');
  await page.click('#editor [data-switch=forge]');
  const message = page.locator('textarea[name=message]');
  await message.fill('Keep this draft');
  await page.click('#agents [data-switch=mira]');
  assert.equal(await message.inputValue(), '');
  await page.getByRole('button', { name: 'How do you work?' }).click();
  await message.press('Enter');
  assert.match(await page.innerText('[data-log]'), /Encourage collaboration/);
  await page.click('#agents [data-switch=forge]');
  assert.equal(await message.inputValue(), 'Keep this draft');
  await page.click('[data-prompt]');
  await page.waitForSelector('#instruction:visible');
  assert.equal(await page.inputValue('#instruction'), prompt);
  assert.equal(await page.inputValue('#owner'), owner);
  const head = page.frameLocator('#workday iframe').locator('#or-head');
  await page.frameLocator('#workday iframe').locator('#or-guide:not(:empty)').waitFor();
  await head.press('ArrowRight');
  assert.equal(await head.inputValue(), '1');
  const draft = 'Keep the edited instructions while comparing instruments';
  await page.fill('#instruction', draft);
  const orbit = page.frameLocator('#workday iframe');
  await orbit.locator('#or-sidebar').press('Enter');
  assert.ok(await orbit.locator('#or-rail').isHidden());
  await orbit.locator('#or-sidebar').press('Enter');
  await orbit.locator('#or-rail [data-tool=tasks]').click();
  const rows = orbit.locator('.ot-view tbody tr');
  assert.equal(await rows.count(), 5);
  await orbit.locator('[data-sort=duration]').click();
  assert.equal(await orbit.locator('th[aria-sort]').getAttribute('aria-sort'), 'ascending');
  await orbit.locator('.ot-tools input').fill('shoreline');
  assert.equal(await rows.count(), 1);
  for (const finish of ['sand','pool','liquid']) {
    await page.click('#finish');
    await page.click('[data-material=' + finish + ']');
    await page.keyboard.press('Escape');
    await orbit.locator('html[data-finish=' + finish + ']').waitFor();
    const accent = el => getComputedStyle(el).getPropertyValue('--accent').trim();
    assert.equal(await orbit.locator('html').evaluate(accent), await page.locator('html').evaluate(accent));
    assert.equal(await rows.count(), 1);
    assert.equal(await page.inputValue('#instruction'), draft);
  }
  await orbit.locator('[data-asset=original]').press('ArrowRight');
  await page.keyboard.press('Enter');
  await orbit.locator('.or-mode[aria-pressed=true]').waitFor();
  assert.equal(await orbit.locator('path-lens').getAttribute('data-provider'), 'Amber');
  await orbit.locator('#oa-toggle').click();
  assert.ok(await orbit.locator('#oa-browser').isHidden());
  await page.click('#tab-forecast');
  await page.click('#tab-workday');
  assert.equal(await head.inputValue(), '1');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#deck .panel:only-of-type').waitFor();
  assert.equal(await head.inputValue(), '1');
  await page.click('#tab-editor');
  assert.equal(await page.inputValue('#instruction'), draft);
  await page.setViewportSize({ width: 1420, height: 860 });
  await page.locator('#deck #workday iframe').waitFor();
  assert.equal(await head.inputValue(), '1');

  await page.click('#project');
  await page.click('[data-view-id=workspace]');
  assert.equal(await page.locator('#workday iframe').count(), 0);
  assert.equal(await page.inputValue('#instruction'), draft);
  for (const id of studyIds) {
    await page.click('#instruments');
    await page.click('[data-instrument="' + id + '"]');
    const selector = '#' + id + ' iframe';
    const frame = page.frameLocator(selector);
    await frame.locator('body').waitFor({ state: 'attached' });
    const src = new URL(await page.getAttribute(selector, 'src'));
    assert.equal(
      src.href,
      url + '/' + studies[id].path + (id === 'dock' ? '?level=1' : '?surface'),
    );
    await frame.locator('body > :first-child').first().waitFor({ state: 'attached' });
    if (id === 'dock')
      await frame.locator('html[data-nested]:not([data-boot]) #tab-pixels').waitFor();
    if (id === 'pixels') {
      await page.click('#finish');
      await page.click('[data-material=sand]');
      await page.keyboard.press('Escape');
      await frame.locator('html[data-dock-finish=sand]').waitFor();
    }
    await page.locator('#tab-' + id).click({ button: 'middle' });
    await page.locator(selector).waitFor({ state: 'detached' });
    assert.equal(await page.inputValue('#instruction'), draft);
    assert.deepEqual(errors, [], id);
  }
  await page.goto(url + '/orbit/console.html#study/workday');
  await page.frameLocator('#workday iframe').locator('#or-guide:not(:empty)').waitFor();
  await head.press('ArrowRight');
  assert.equal(await head.inputValue(), '1');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#deck .panel:only-of-type #workday iframe').waitFor();
  assert.equal(await head.inputValue(), '1', 'a custom study survives a density change');
  await page.goto(url + '/lab/#workday+pixels');
  await page.locator('#stage iframe').nth(1).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'Studio passed on loopback: all studies, live edits, layout changes, disposal, deep links and comparison.',
  );
} finally {
  await browser?.close();
  studio.close();
}
