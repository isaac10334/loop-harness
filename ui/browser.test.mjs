import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "playwright-core";

const binary = resolve(process.env.CARGO_TARGET_DIR ?? "../target", "debug", process.platform === "win32" ? "loop-harness.exe" : "loop-harness");

async function start(db, t, flag = "--db") {
  const process = spawn(binary, [flag, db], { stdio: ["ignore", "pipe", "inherit"] });
  const done = once(process, "exit");
  const stop = async () => { if (process.exitCode === null && !process.killed) process.kill(); await done; };
  t.after(stop);
  const [line] = await Promise.race([once(process.stdout, "data"), done]);
  const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+\/#\w+/)?.[0];
  assert.ok(url, "service must print a private loopback URL");
  const { origin, hash } = new URL(url);
  const headers = { Authorization: `Bearer ${hash.slice(1)}`, "Content-Type": "application/json" };
  return { url, origin, headers, stop, read: async () => (await fetch(origin + "/chat", { headers })).json() };
}

test("trusted browser: permission, streaming, detach, cancellation, recovery and a bounded history", { timeout: 60000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "loop-chat-"));
  const db = join(dir, "chat.sqlite");
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "chrome" });
  t.after(() => browser.close());
  const errors = [];
  const open = async service => {
    const p = await browser.newPage({ viewport: { width: 1024, height: 760 } });
    p.setDefaultTimeout(6000);
    p.on("pageerror", error => errors.push(error.message));
    await p.goto(service.url);
    await p.waitForFunction(() => !document.querySelector("textarea").disabled);
    return p;
  };
  const first = await start(db, t);
  const endpoint = first.origin + "/chat";
  assert.equal((await fetch(endpoint)).status, 403);
  assert.equal((await fetch(endpoint, { headers: { ...first.headers, Origin: "https://example.invalid" } })).status, 403);
  const post = body => fetch(endpoint, { method: "POST", headers: first.headers, body: JSON.stringify(body) });
  assert.equal((await post({ kind: "write", path: "test" })).status, 422);
  assert.equal((await post({ kind: "send", text: "no", revision: 2 })).status, 409);
  assert.equal((await post({ kind: "send", text: "x".repeat(1025), revision: 0 })).status, 422);
  const page = await open(first);
  const input = page.getByRole("textbox", { name: "Message" });
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.id), "latest");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.id), "history");
  await page.keyboard.press("Tab");
  await input.fill("/count one two three");
  await input.press("Control+Enter");
  await page.getByText(/I counted 3 words/).waitFor();
  await input.fill("saved after cancel");
  await page.getByText("Saved", { exact: true }).waitFor();
  assert.equal((await first.read()).draft, "saved after cancel");
  await page.getByRole("button", { name: "Stop" }).click();
  await page.locator("#state").getByText("cancelled").waitFor();
  const cancelled = (await first.read()).turns[0].reply;
  assert.ok(cancelled.length > 0);
  await input.fill("/help");
  await input.press("Control+Enter");
  await page.getByText(/Try \/count followed/).waitFor();
  await input.fill("restore this draft");
  await page.getByText("Saved", { exact: true }).waitFor();
  const checkpoint = await first.read();
  await page.close();
  const second = await open(first);
  await second.waitForFunction(n => document.querySelector("article:last-child p:last-child").textContent.length > n, checkpoint.turns.at(-1).reply.length);
  assert.equal((await first.read()).turns[0].reply, cancelled);
  await first.stop(); // no graceful shutdown; the next process must not replay
  await second.getByRole("alert").getByText(/Cannot confirm/).waitFor();
  await second.close();

  const restarted = await start(db, t);
  assert.equal((await fetch(restarted.origin + "/chat", { headers: first.headers })).status, 403);
  const recovered = await open(restarted);
  assert.equal(await recovered.locator("textarea").inputValue(), "restore this draft");
  assert.deepEqual((await restarted.read()).turns.map(t => t.status), ["cancelled", "interrupted"]);
  await recovered.close();
  await restarted.stop();

  const data = new DatabaseSync(db);
  data.exec(`WITH RECURSIVE seq(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM seq WHERE n<5000)
    INSERT INTO turn(prompt,reply,status) SELECT 'Example '||n, 'Sample reply '||n, 'complete' FROM seq;`);
  data.close();
  const long = await start(db, t);
  const p = await open(long);
  assert.equal(await p.locator("article").count(), 8);
  await p.getByRole("button", { name: "Earlier" }).click();
  const rowIds = () => p.locator("article").evaluateAll(rows => rows.map(row => row.id));
  const windowOf = start => Array.from({ length: 8 }, (_, i) => `turn-${start + i}`);
  await p.getByText("Example 4992", { exact: true }).waitFor();
  assert.deepEqual(await rowIds(), windowOf(4987));
  await p.getByRole("button", { name: "Jump to latest" }).click();
  await p.getByText("Example 5000", { exact: true }).waitFor();
  assert.deepEqual(await rowIds(), windowOf(4995));
  const draft = p.locator("textarea");
  await draft.fill("/count red blue");
  await draft.press("Control+Enter");
  await p.getByText(/I counted 2 words/).waitFor();
  await p.evaluate(() => {
    const history = document.querySelector("#history");
    history.scrollTop = 20;
    const text = document.querySelector("article p").firstChild;
    window.getSelection().setBaseAndExtent(text, 0, text, 7);
  });
  await p.getByText(/splitting at whitespace/).waitFor();
  assert.equal(await p.evaluate(() => getSelection().toString()), "Example");
  assert.equal(await p.locator("#history").evaluate(el => el.scrollTop), 20);
  await draft.click(); // move the caret out of the transcript selection
  assert.equal(await p.evaluate(() => document.activeElement.id), "draft");
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Input.imeSetComposition", { text: "日本語", selectionStart: 3, selectionEnd: 3 });
  await p.getByText(/result was computed/).waitFor();
  assert.equal(await draft.inputValue(), "日本語");
  assert.equal((await long.read()).draft, "");
  await cdp.send("Input.insertText", { text: "日本語" });
  await p.getByText("Saved", { exact: true }).waitFor();
  assert.equal((await long.read()).draft, "日本語");
  assert.equal(await p.evaluate(() => document.activeElement.id), "draft");
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  for (const [role, name] of [["region", "Transcript"], ["textbox", "Message"], ["heading", "Local · streaming"], ["button", "Stop"]]) {
    assert.ok(nodes.some(node => node.role?.value === role && node.name?.value === name), `${role}: ${name}`);
  }
  const headings = nodes.filter(node => node.role?.value === "heading").map(node => node.name.value);
  assert.deepEqual(headings, ["Conversation", ...Array.from({ length: 8 }, (_, i) =>
    [`You · ${4996 + i}`, i === 7 ? "Local · streaming" : "Local · complete"]
  ).flat()]);
  await p.getByRole("button", { name: "Jump to latest" }).click();
  // Hold Stop until the final tick commits. A rejected stop must not drop
  // edits made in flight, disconnect the composer, or retry the command.
  const held = Promise.withResolvers();
  const release = Promise.withResolvers();
  let stops = 0;
  await p.route("**/chat", async route => {
    if (route.request().postDataJSON()?.kind === "stop") {
      ++stops;
      held.resolve();
      await release.promise;
    }
    await route.continue();
  });
  await p.getByRole("button", { name: "Stop" }).click();
  await held.promise;
  await draft.fill("late edit 日本語");
  const observer = await open(long);
  await observer.locator("#state").getByText("complete").waitFor();
  await observer.close();
  assert.equal((await long.read()).active, null);
  const rejected = p.waitForResponse(r => r.request().method() === "POST" && r.status() === 409);
  release.resolve();
  await rejected;
  await p.locator("#state").getByText("complete").waitFor();
  await p.getByText("Saved", { exact: true }).waitFor();
  assert.equal(stops, 1);
  assert.equal((await long.read()).draft, "late edit 日本語");
  assert.equal(await draft.inputValue(), "late edit 日本語");
  assert.equal(await p.getByRole("button", { name: "Send" }).isEnabled(), true);
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, "chat.png") });
  await p.setViewportSize({ width: 375, height: 720 });
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 375);
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, "narrow.png") });
  assert.deepEqual(errors, []);
  await p.close();
  await long.stop();
  await rm(dir, { recursive: true }); // only the unique directory created by mkdtemp above
});

test("isolated review: preview, deny, approve once, execute and inspect offline", { timeout: 30000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "loop-review-"));
  const root = join(dir, "new");
  let service;
  t.after(async () => {
    await service?.stop();
    await rm(dir, { recursive: true, force: true }); // only the directory created above
  });
  service = await start(root, t, "--review");
  const endpoint = service.origin + "/review";
  const { headers } = service;
  const post = body => fetch(endpoint, { headers, method: "POST", body: JSON.stringify(body) });
  assert.equal((await fetch(endpoint)).status, 403);
  assert.equal((await fetch(service.origin + "/chat", { headers })).status, 404);
  const { items: [guide, notes] } = await (await fetch(endpoint, { headers })).json();
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "chrome" });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 1220, height: 875 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", error => errors.push(error.message));
  await p.goto(service.url);
  const button = name => p.getByRole("button", { name, exact: true });
  await button("Preview freeze · notes").click();
  await p.getByText(/Preview only · deny/).waitFor();
  const receipts = () => readFile(join(root, "receipts.jsonl"), "utf8");
  assert.equal((await receipts()).trim().split("\n").length, 2);
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, "review.png"), fullPage: true });
  await button("Close preview · notes").click();
  await button("Deny · guide").click();
  await p.getByRole("heading", { name: "guide · denied" }).waitFor();
  assert.equal((await post({ kind: "execute", request: guide.request })).status, 403);
  await button("Approve once (120s) · notes").click();
  await p.getByRole("heading", { name: "notes · approved" }).waitFor();
  const target = join(root, "sandbox", "notes.md");
  await assert.rejects(readFile(target), { code: "ENOENT" });
  await button("Apply patch · notes").click();
  await p.getByRole("heading", { name: "notes · applied" }).waitFor();
  assert.equal(await readFile(target, "utf8"), notes.request.contents);
  assert.equal((await post({ kind: "execute", request: notes.request })).status, 403);
  for (const tool of ["merge", "release"]) {
    assert.equal((await post({ kind: "execute", request: { ...notes.request, tool } })).status, 403);
  }
  await p.setViewportSize({ width: 375, height: 745 });
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 375);
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, "review-narrow.png"), fullPage: true });
  assert.deepEqual(errors, []);
  await p.close();
  await service.stop();
  await assert.rejects(readFile(join(root, "source", "notes.md")), { code: "ENOENT" });
  await assert.rejects(readFile(join(root, "sandbox", "guide.md")), { code: "ENOENT" });
  const offline = await receipts();
  const events = offline.trim().split("\n").map(row => JSON.parse(row)).filter(row => row.correlation === notes.request.correlation);
  assert.deepEqual(events.slice(0, 4).map(e => e.event.split(":")[0]), ["request", "decision", "effect", "receipt"]);
  assert.equal(events.filter(e => e.event.startsWith("effect:")).length, 1);
  assert.ok(events.every(e => e.digest === notes.digest));
  assert.ok(!offline.includes("# Review notes") && !offline.includes(dir));
});
