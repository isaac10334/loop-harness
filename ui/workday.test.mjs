import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const binary = resolve(process.env.CARGO_TARGET_DIR ?? "../target", "debug", process.platform === "win32" ? "loop-harness.exe" : "loop-harness");

async function openDesk(t, viewport) {
  const dir = await mkdtemp(join(tmpdir(), "loop-workday-"));
  const prompts = [];
  const model = createServer(async (req, res) => {
    let body = "";
    for await (const bytes of req) body += bytes;
    prompts.push(JSON.parse(body).prompt);
    res.setHeader("Content-Type", "application/x-ndjson");
    res.write('{"response":"Fixture reply ","done":false}\n');
    res.end(JSON.stringify({ response: String(prompts.length), done: true }) + "\n");
  });
  model.listen(0, "127.0.0.1");
  await once(model, "listening");
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (/^LH_/i.test(key)) delete env[key];
  env.LH_OLLAMA_PORT = String(model.address().port);
  env.LH_MODEL = "fixture";
  const service = spawn(binary, ["--db", join(dir, "chat.sqlite")], { env, stdio: ["ignore", "pipe", "ignore"] });
  const done = once(service, "close");
  let browser;
  t.after(async () => {
    await browser?.close();
    if (service.exitCode === null) service.kill();
    await done;
    model.closeAllConnections();
    model.close();
    await rm(dir, { recursive: true, force: true });
  });
  const [line] = await Promise.race([once(service.stdout, "data"), done]);
  const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+\/#\w+/)?.[0];
  assert.ok(url, "service must print a private loopback URL");
  browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "chrome" });
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  // Playwright navigation errors can include the private fragment.
  await page.goto(url).catch(() => assert.fail("Could not open the local desk"));
  await page.locator("#draft:enabled").waitFor();
  return { page, prompts };
}

async function checkLayout(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no horizontal page overflow");
  for (const control of await page.locator("#toggle-brief, #brief-panel:visible, #draft, #send, #history").all()) {
    assert.ok(await control.evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.left >= 0 && box.right <= innerWidth;
    }), "desk controls fit the viewport width");
  }
  assert.ok(await page.evaluate(() => document.getAnimations().every(a => a.effect.getComputedTiming().endTime <= 1)),
    "no sustained motion with reduced motion enabled");
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`workday ${viewport.width}x${viewport.height}: keyboard brief, recovery and prompt scope`, { timeout: 45000 }, async t => {
    const { page, prompts } = await openDesk(t, viewport);
    const toggle = page.locator("#toggle-brief");
    const panel = page.locator("#brief-panel");
    const intent = panel.getByLabel("Task intent", { exact: true });
    const context = panel.getByLabel("Reviewed context", { exact: true });
    const save = panel.getByRole("button", { name: "Save brief", exact: true });
    const draft = page.locator("#draft");
    const history = page.locator("#history");
    const narrow = viewport.width === 390;
    const checkFold = async expanded => {
      assert.equal(await toggle.getAttribute("aria-expanded"), String(expanded));
      assert.equal(await panel.isVisible(), expanded);
      await checkLayout(page);
    };
    await checkFold(!narrow);
    await toggle.press("Enter");
    await checkFold(narrow);
    await toggle.press("Space");
    await checkFold(!narrow);

    const unrelated = "Archive the old schedule";
    await draft.fill(unrelated);
    await draft.press("Control+Enter");
    await history.getByText("Fixture reply 1", { exact: true }).waitFor();
    await page.locator("#state").filter({ hasText: /^complete$/ }).waitFor();
    assert.deepEqual(prompts, [unrelated]);

    const message = "List the risks.\nKeep it short.";
    await draft.fill("List the risks.");
    await draft.press("Enter");
    await page.keyboard.type("Keep it short.");
    await page.locator("#saved").filter({ hasText: /^Saved$/ }).waitFor();
    assert.equal(await draft.inputValue(), message);
    if (narrow) await toggle.press("Enter");
    await checkFold(true);

    const editBrief = async (task, notes) => {
      await intent.focus();
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.type(task);
      await page.keyboard.press("Tab");
      assert.ok(await context.evaluate(el => el === document.activeElement));
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.type(notes);
      await page.keyboard.press("Tab");
      assert.ok(await save.evaluate(el => el === document.activeElement));
      await page.keyboard.press("Enter");
    };
    const saveBrief = async (task, notes) => {
      const [posted] = await Promise.all([
        page.waitForResponse(r => r.request().method() === "POST" && new URL(r.url()).pathname === "/chat"),
        editBrief(task, notes),
      ]);
      assert.ok(posted.ok());
      await page.getByText("Brief saved", { exact: true }).waitFor();
      assert.equal(await draft.inputValue(), message);
      assert.deepEqual(prompts, [unrelated]);
    };
    const task = "Review release readiness";
    const notes = "Revised: packaging passed.";
    await saveBrief("Plan a demo", "Superseded: packaging pending.");
    await saveBrief(task, notes);

    // Reject the next mutation before it reaches the host. Reload must recover
    // the last confirmed brief and the independent, still-unsent draft.
    let rejected = 0;
    await page.route("**/chat", route => {
      if (route.request().method() !== "POST") return route.continue();
      ++rejected;
      return route.fulfill({ status: 503, body: "Unavailable" });
    });
    await editBrief("Discarded edit", "Unconfirmed notes");
    await page.locator("#problem").filter({ hasText: /\S/ }).waitFor();
    assert.equal(rejected, 1);
    await page.unroute("**/chat");
    await page.reload().catch(() => assert.fail("Could not reload the local desk"));
    await page.locator("#draft:enabled").waitFor();
    if (narrow) await toggle.press("Enter");
    await checkFold(true);
    assert.equal(await intent.inputValue(), task);
    assert.equal(await context.inputValue(), notes);
    assert.equal(await draft.inputValue(), message);
    assert.equal((await page.locator("#problem").textContent()).trim(), "");
    assert.deepEqual(prompts, [unrelated]);

    await toggle.press("Space");
    await checkFold(false);
    assert.match(await page.locator(".note").innerText(), /Message \+ saved brief to fixture/);
    await page.locator("#send").press("Enter");
    await history.getByText("Fixture reply 2", { exact: true }).waitFor();
    await page.locator("#state").filter({ hasText: /^complete$/ }).waitFor();
    assert.equal(await draft.inputValue(), "");
    assert.deepEqual(prompts, [unrelated, `Task intent:\n${task}\n\nReviewed context:\n${notes}\n\nMessage:\n${message}`]);
    await checkLayout(page);

    // A clean view may follow another view's correction, but not silently.
    const other = await page.context().newPage();
    await other.goto(page.url()).catch(() => assert.fail("Could not reopen desk"));
    await other.locator("#draft:enabled").waitFor();
    if (narrow) await other.click("#toggle-brief");
    await other.fill("#brief-context", "From another view");
    await other.click(".brief-save");
    await page.getByText(/brief changed in another view/).waitFor();
    await checkFold(true);
    assert.equal(await context.inputValue(), "From another view");
    assert.equal(prompts.length, 2);
    await other.close();
  });
}
