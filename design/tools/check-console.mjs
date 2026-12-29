import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const url = new URL('../orbit/console.html', import.meta.url).href;
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  args: ['--mute-audio'],
});
const errors = [];
async function page(width, height, extra = {}) {
  const p = await browser.newPage({ viewport: { width, height }, offline: true, ...extra });
  p.setDefaultTimeout(12000);
  p.on('pageerror', (error) => errors.push(error.stack));
  p.on('requestfailed', (r) => errors.push(r.url()));
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  return p;
}
async function capture(p, name) {
  if (process.env.CAPTURE)
    await p.screenshot({
      path: fileURLToPath(new URL(`../exports/console/${name}.png`, import.meta.url)),
    });
}
async function checkTabCorners(p) {
  const tabs = await p.locator('#deck [data-view=tabs] .bar').evaluateAll((bars) =>
    bars.map((bar) => {
      const tab = bar.querySelector('[role=tab]');
      const frame = bar.getBoundingClientRect();
      const rect = tab.getBoundingClientRect();
      const style = getComputedStyle(tab);
      const offsets = [...tab.querySelectorAll('.voice svg, .name')]
        .map((part) => part.getBoundingClientRect())
        .filter((part) => part.height)
        .map((part) => part.top + part.height / 2 - rect.top - rect.height / 2);
      return {
        left: rect.left - frame.left,
        top: rect.top - frame.top,
        radius: parseFloat(style.borderTopLeftRadius),
        height: rect.height,
        shadow: style.boxShadow,
        offsets,
      };
    }),
  );
  assert.ok(tabs.length);
  for (const tab of tabs) {
    assert.ok(tab.top > 0 && Math.abs(tab.left - tab.top) < 1);
    assert.ok(tab.radius >= tab.height / 2);
    assert.equal(tab.shadow, 'none');
    assert.ok(tab.offsets.length && tab.offsets.every((offset) => Math.abs(offset) < 1));
  }
}
async function fits(p) {
  const issues = await p.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('.lh-panel, .lh-agents, [data-log]')]
      .filter((n) => n.clientWidth && n.scrollWidth > n.clientWidth + 2)
      .map((n) => [n.parentNode.id, n.scrollWidth, n.clientWidth]),
  );
  assert.deepEqual(issues, []);
}
try {
  const p = await page(1360, 850);
  const click = (selector) => p.locator(selector).click();
  await p.addInitScript(() => {
    if (!window.GPUQueue) return;
    const submit = GPUQueue.prototype.submit;
    window.submissions = 0;
    GPUQueue.prototype.submit = function (...args) {
      window.submissions++;
      return submit.apply(this, args);
    };
  });
  await p.goto(url);
  await p.waitForSelector('#instruction');
  assert.equal(await p.locator('.lh-panel').count(), 4);
  assert.equal(await p.locator('.tl-header strong').textContent(), '40 min');
  await p.waitForSelector('html:not([data-renderer=loading])');
  if (await p.evaluate(async () => !!(await navigator.gpu?.requestAdapter()))) {
    await p.waitForFunction(
      () => window.submissions && document.querySelector('html[data-renderer=gpu] #alloy[data-ready]'),
    );
  }
  await fits(p);
  await checkTabCorners(p);
  await capture(p, 'workspace');
  assert.ok(
    await p.evaluate(
      async () => (await dockAgent.act({ steps: [{ ref: 'Instruments', action: 'press' }] })).ok,
    ),
  );
  await p.waitForSelector('#catalog:popover-open [data-instrument=timeline]');
  await p.keyboard.press('Escape');
  await p.press('#result', 'ArrowRight');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'show-packet');
  const original = await p.inputValue('#instruction');
  await click('#split');
  assert.equal(await p.locator('.lh-parts textarea').count(), 3);
  await capture(p, 'split');
  await click('#apply-split');
  assert.equal(await p.locator('.tl-row').count(), 6);
  await click('#merge');
  assert.equal(await p.inputValue('#instruction'), original);
  await click('#undo-plan');
  await click('.lh-items .child:nth-of-type(3)');
  assert.ok(await p.isDisabled('#copy'));
  await click('.lh-items .child:nth-of-type(2)');
  await click('#result');
  await p.fill('#result-dialog textarea', 'Search dialog passes keyboard checks.');
  await click('#result-dialog .lh-accent');
  await click('.lh-items .child:nth-of-type(3)');
  await click('#show-packet');
  assert.match(await p.inputValue('#preview-dialog textarea'), /Search dialog passes keyboard checks/);
  await p.keyboard.press('Escape');
  await p.fill('#instruction', 'Filter labels. Preserve ordering.');
  await click('#split');
  await click('#apply-split');
  await p.fill('#instruction', 'Filter by path.');
  await click('#merge');
  await click('#merge');
  assert.match(await p.inputValue('#instruction'), /Filter by path/);
  assert.equal(await p.locator('.tl-row').count(), 4);
  await p.fill('#instruction', original);
  await click('#split');
  await p.selectOption('#split-dialog select', 'parallel');
  await click('#apply-split');
  await p.selectOption('#owner', 'forge');
  assert.equal(await p.getAttribute('[data-agent-id=forge]', 'aria-pressed'), 'true');
  await click('[data-task=review]');
  assert.equal(await p.locator('.lh-deps button').count(), 4);
  await click('[data-select=index].tl-name');
  await p.press('[data-resize=index]', 'ArrowRight');
  assert.equal(await p.getAttribute('[data-resize=index]', 'aria-valuenow'), '17');
  await click('[data-new-agent]');
  await p.fill('[name=name]', 'Pip');
  await p.fill('[name=role]', 'Test writer');
  const personality = 'select[name=personality]';
  const [voice] = await p.selectOption(personality, { index: 1 });
  const advanced = p.locator('details:not([open]):has([name=context]) > summary');
  if (await advanced.count()) await advanced.click();
  await p.fill('[name=context]', '80');
  await p.fill('[name=instruction]', 'Use deterministic fixtures.');
  await click('#lh-agent-form button[type=submit]');
  await click('[data-profile]');
  await click('[data-edit-agent]');
  assert.equal(await p.inputValue(personality), voice);
  await p.press(personality, 'Escape');
  await click('[data-back]');
  const message = 'textarea[name=message]';
  const direct = 'Check <b>all</b> empty states.';
  await p.fill(message, direct);
  await p.press(message, 'Enter');
  assert.ok((await p.innerText('[data-log]')).includes(direct));
  assert.equal(await p.inputValue(message), '');
  await p.fill(message, 'Unsent follow-up');
  await click('[data-back]');
  await p.press('[data-agent-id=mira]', 'Enter');
  assert.equal(await p.inputValue(message), '');
  assert.ok(!(await p.innerText('[data-log]')).includes(direct));
  await click('[data-back]');
  await click('[data-new-group]');
  await p.fill('input[name=group]', 'Release crew');
  await p.check('[name=member][value=nova]');
  await p.check('[name=member][value=mira]');
  await click('form:has(input[name=group]) button[type=submit]');
  await p.fill(message, 'Ready for release?');
  await p.press(message, 'Enter');
  await fits(p);
  await capture(p, 'group-chat');
  await click('[data-back]');
  const crew = p.locator('[data-group-id]').filter({ hasText: 'Release crew' });
  await crew.click();
  assert.match(await p.innerText('[data-log]'), /Ready for release\?/);
  await click('[data-back]');
  await p.locator('[data-agent-id]').filter({ hasText: 'Pip' }).click();
  assert.equal(await p.inputValue(message), 'Unsent follow-up');
  assert.ok((await p.innerText('[data-log]')).includes(direct));
  assert.doesNotMatch(await p.innerText('[data-log]'), /Ready for release\?/);
  await click('[data-back]');
  await p.selectOption('#owner', { label: 'Pip' });
  await p.fill('#instruction', 'Check each case. '.repeat(50));
  assert.match(await p.textContent('#budget'), /Over budget/);
  await click('#split');
  assert.ok((await p.locator('.lh-parts textarea').count()) > 2);
  await p.keyboard.press('Escape');
  await click('[data-agent-id=nova]');
  await click('[data-profile]');
  await click('[data-edit-agent]');
  assert.equal(await p.locator('[name=manager] option').count(), 1);
  await click('[data-cancel]');
  await click('[data-back]');
  await click('[data-back]');
  await p.keyboard.press('Control+k');
  await p.fill('#quick-dialog input', 'keyboard flow');
  await p.keyboard.press('Enter');
  assert.equal(await p.inputValue('#task-title'), 'Check keyboard flow');
  await click('#finish');
  await click('#surfaces [data-material=sand]');
  await p.keyboard.press('Escape');
  await capture(p, 'sand-workspace');
  const seam = p.locator('#seam0'),
    x = (await seam.boundingBox()).x;
  await seam.press('ArrowRight');
  assert.ok((await seam.boundingBox()).x > x);
  await click('#project');
  await click('[data-view-id=team]');
  await click('#project');
  await click('[data-view-id=workspace]');
  assert.equal(await p.getAttribute('html', 'data-finish'), 'sand');
  assert.equal(await p.locator('[data-agent-id]').count(), 5);
  await crew.click();
  assert.match(await p.innerText('[data-log]'), /Ready for release\?/);
  await click('[data-back]');
  await click('#add');
  await p.fill('#task-title', 'Edit me');
  await p.fill('#instruction', 'alpha beta');
  await p.locator('#instruction').evaluate((el) => el.setSelectionRange(5, 5));
  await click('#split');
  assert.equal(await p.inputValue('#part-0'), 'alpha');
  await click('#apply-split');
  await click('#merge');
  assert.equal(await p.inputValue('#instruction'), 'alpha beta');
  await p.setViewportSize({ width: 390, height: 760 });
  await p.waitForFunction(() => document.querySelectorAll('#bench .panel').length === 1);
  await fits(p);
  assert.equal(await p.getAttribute('html', 'data-finish'), 'sand');
  await p.setViewportSize({ width: 1360, height: 850 });
  await p.waitForFunction(() => document.querySelectorAll('#bench .panel').length === 4);
  assert.equal(await p.inputValue('#instruction'), 'alpha beta');
  await click('#project');
  await click('#new-plan');
  await p.fill('[aria-label="New workspace goal"]', 'Prepare a release');
  await p.fill('#first-prompt', 'Plan a release. Check the notes.');
  await click('#new-dialog .lh-accent');
  assert.equal(await p.locator('.tl-row').count(), 1);
  await p.locator('#instruction').evaluate((el) => el.setSelectionRange(0, 0));
  await click('#split');
  await p.fill('#part-0', 'Review the release plan.');
  await click('#apply-split');
  await click('#merge');
  assert.match(await p.inputValue('#instruction'), /Review the release plan/);
  await p.close();
  for (const width of [320, 390, 844, 1120]) {
    const touch = await page(width, 760, { hasTouch: true, reducedMotion: 'reduce' });
    await touch.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
    await touch.goto(url);
    await touch.waitForSelector('#instruction');
    await fits(touch);
    await checkTabCorners(touch);
    if (width < 740) {
      await touch.tap('#split');
      await touch.tap('#apply-split');
      await touch.tap('#merge');
      await touch.tap('#tab-tasks');
      await touch.tap('[data-task=index]');
      await touch.waitForSelector('#instruction:visible');
      await touch.tap('#tab-agents');
      await touch.tap('[data-agent-id=mira]');
      await touch.fill(message, 'Review the mobile layout.');
      await touch.press(message, 'Enter');
      assert.match(await touch.innerText('[data-log]'), /Review the mobile layout/);
      await fits(touch);
      await touch.tap('[data-profile]');
      await touch.tap('[data-edit-agent]');
      await fits(touch);
      await touch.tap('[data-cancel]');
      await touch.tap('[data-back]');
      await touch.tap('[data-back]');
      await touch.tap('[data-new-group]');
      await fits(touch);
    }
    await touch.tap('#finish');
    await touch.tap('[data-material=sand]');
    await touch.keyboard.press('Escape');
    assert.equal(await touch.getAttribute('html', 'data-renderer'), 'fallback');
    await capture(touch, 'desk-' + width);
    await touch.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    'Loop Harness workspace passed: SDK controls, split, nested merge, dependencies, result handoff, scheduling, agent profiles, direct and group chats, layouts, touch and fallback.',
  );
} finally {
  await browser.close();
}
