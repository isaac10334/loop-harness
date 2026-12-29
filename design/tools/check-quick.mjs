import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(new URL('../orbit/console.html', import.meta.url).href);
  const dialog = page.getByRole('dialog', { name: 'Quick open' });
  const search = dialog.getByRole('combobox', { name: 'Search workspace' });
  const trigger = page.getByRole('button', { name: 'Quick open', exact: true });
  const focused = (locator) => locator.evaluate((element) => document.activeElement === element);
  const act = async (steps) => {
    const result = await page.evaluate((steps) => window.dockAgent.act({ steps }), steps);
    assert.ok(result.ok, JSON.stringify(result));
  };

  await trigger.click();
  assert.ok(await focused(search));
  await search.fill('no matches here');
  await dialog.getByText('No matches', { exact: true }).waitFor();
  await search.press('Escape');
  assert.ok(await focused(trigger));

  await act([
    { ref: 'Quick open', action: 'press' },
    { ref: 'Workspace commands', action: 'setQuery', args: ['keyboard flow'] },
  ]);
  assert.equal(await dialog.getByRole('option').count(), 1);
  await act([{ ref: 'Workspace commands', action: 'run' }]);
  assert.equal(await page.inputValue('#task-title'), 'Check keyboard flow');

  const reviewPrompt = await page.inputValue('#instruction');
  await page.fill('#task-title', 'Build quick open');
  await page.keyboard.press('Control+k');
  await search.fill('Build quick open');
  const duplicates = dialog.getByRole('option', { name: 'Build quick open' });
  assert.equal(await duplicates.count(), 2);
  await duplicates.first().click();
  assert.notEqual(await page.inputValue('#instruction'), reviewPrompt);
  await trigger.click();
  await duplicates.last().click();
  assert.equal(await page.inputValue('#instruction'), reviewPrompt);

  await page.setViewportSize({ width: 360, height: 620 });
  await page.keyboard.press('Control+k');
  assert.equal(await search.inputValue(), '');
  assert.ok((await dialog.getByRole('option').count()) > 16);
  await search.press('ArrowUp');
  await page.waitForFunction(() => {
    const list = document.querySelector('#quick-dialog [role=listbox]');
    const active = document.getElementById(
      document.querySelector('#quick-dialog input').getAttribute('aria-activedescendant'),
    );
    const bounds = list.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    return list.scrollTop > 0 && item.top >= bounds.top - 1 && item.bottom <= bounds.bottom + 1;
  });
  assert.ok(await focused(search));
  assert.ok(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth));
  await search.fill('POCKET REEF');
  await search.press('Enter');
  await page.locator('#deck #pixels iframe').waitFor();
  await trigger.click();
  await dialog.getByRole('button', { name: 'Close quick search' }).click();
  assert.ok(await focused(trigger));
  assert.deepEqual(errors, []);
  console.log('Quick open passed keyboard, focus, UI SDK agent and narrow study checks.');
} finally {
  await browser.close();
}
