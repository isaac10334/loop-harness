import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "playwright-core";

const binary = resolve(process.env.CARGO_TARGET_DIR ?? "../target", "debug", process.platform === "win32" ? "loop-harness.exe" : "loop-harness");

import { createServer } from "node:http";
import { mkdir, readdir } from "node:fs/promises";

async function start(db, t, config = {}) {
  const env = { ...globalThis.process.env };
  for (const key of Object.keys(env)) if (/^LH_/i.test(key)) delete env[key];
  const process = spawn(binary, ["--db", db], { env: Object.assign(env, config), stdio: ["ignore", "pipe", "inherit"] });
  const done = once(process, "exit");
  const stop = async () => { if (process.exitCode === null) process.kill(); await done; };
  t.after(stop);
  const [line] = await Promise.race([once(process.stdout, "data"), done]);
  const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+\/#\w+/)?.[0];
  assert.ok(url, "service must print a private loopback URL");
  const { origin, hash } = new URL(url);
  const headers = { Authorization: `Bearer ${hash.slice(1)}`, "Content-Type": "application/json" };
  return { url, origin, headers, stop, read: async () => (await fetch(origin + "/chat", { headers })).json() };
}

test("diagnostics: actual socket loss, manual reconnect, sample replay and interrupted turn", { timeout: 90000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "loop-observe-"));
  const db = join(dir, "session.sqlite");
  let service;
  t.after(async () => { await service?.stop(); await rm(dir,{recursive:true,force:true}); });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel:"chrome" });
  t.after(() => browser.close());
  const p = await browser.newPage({viewport:{width:1160,height:1000}});
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror",e => errors.push(e.message));
  const click = name => p.getByRole("button", { name,exact:true }).click();
  const contains = (key,pattern) => p.locator(`#${key}`).filter({hasText:pattern}).waitFor();
  service = await start(db,t);
  // Keep a handle to the real browser socket to drop only that transport.
  await p.addInitScript(() => {
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(...args) {
        super(...args); window.channel = this;
        this.addEventListener("message", event => { window.observedFrame = event.data; });
      }
    };
  });
  await p.goto(service.url);
  const refused = await p.evaluate(() => new Promise(resolve => {
    const socket = new WebSocket(`ws://${location.host}/observe`);
    socket.onopen = () => socket.send("Bearer bogus");
    socket.onmessage = () => resolve(false);
    socket.onclose = () => resolve(true);
  }));
  assert.ok(refused);
  await click("Session diagnostics");
  await contains("health",/Connected · WebSocket 1/);
  await click("Load long run");
  await contains("totals",/950,000 \/ 1,070,000 input tokens/);
  await contains("heading-events",/compactions · 0/);
  await contains("lane-scout",/Usage unavailable/);
  await click("Record first compaction");
  await contains("receipt-4",/112,000 → 18,000 · retained checkpoint 41/);
  await click("Record second & finish");
  await contains("receipt-7",/120,000 → 24,000 · checkpoint unavailable/);
  await contains("task-Review",/estimated \$1.43/);
  await contains("lane-lead",/24,000 \/ 128,000/);
  const totals = await p.locator("#totals").innerText();
  const send = async () => {
    const { revision } = await service.read();
    const response = await fetch(service.origin+"/chat",{method:"POST",headers:service.headers,body:JSON.stringify({kind:"send",revision,text:"private marker 867"})});
    assert.equal(response.status,200);
  };
  await send(); await contains("health",/Running/);
  await p.evaluate(() => window.channel.close());
  await contains("health",/Disconnected · worker unknown/);
  await contains("progress",/Turn 1/);
  await contains("state",/^complete$/);
  await contains("health",/Reconnect manually/);
  await click("Reconnect observer");
  await contains("health",/Reconnected · WebSocket 2/);
  await contains("health",/last turn complete/);
  await contains("connections",/disconnected/);
  await click("Replay same events"); await contains("outcome",/Replay confirmed/);
  assert.equal(await p.locator("#totals").innerText(),totals);
  assert.equal(await p.locator("[id^=receipt-]").count(),2);
  assert.ok(!(await p.locator("#report").innerText()).includes("private marker"));
  if (process.env.SHOT_DIR) await p.screenshot({ path:join(process.env.SHOT_DIR,"diagnostics.png") });
  await send(); await contains("health",/Running/);
  await service.stop(); await contains("health",/worker unknown/);
  service = await start(db,t);
  await p.goto(service.url); await p.setViewportSize({width:375,height:805});
  await click("Session diagnostics");
  await contains("health",/Interrupted · review/);
  await contains("progress",/Turn 2/);
  await contains("connections",/restart detected/);
  assert.equal(await p.locator("#totals").innerText(),totals);
  assert.equal(await p.locator("[id^=receipt-]").count(),2);
  assert.equal((await service.read()).turns.length,2);
  assert.ok(await p.locator("#diagnostics").evaluate(d => d.scrollWidth <= d.clientWidth));
  if (process.env.SHOT_DIR) await p.screenshot({path:join(process.env.SHOT_DIR,"diagnostics-narrow.png")});
  // Simulate an old running snapshot buffered on a stalled connection.
  await p.evaluate(() => {
    const frame = JSON.parse(window.observedFrame);
    frame[2].captured_ms -= 10000;
    frame[2].progress.status = "streaming";
    window.channel.dispatchEvent(new MessageEvent("message", {data:JSON.stringify(frame)}));
  });
  await contains("health",/worker unknown/);
  await click("Reconnect observer"); await contains("health",/Interrupted · review/);
  await click("Close"); await p.waitForFunction(() => window.channel.readyState === WebSocket.CLOSED);
  assert.deepEqual(errors,[]);
});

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
    await p.waitForFunction(() => !document.querySelector("#draft").disabled);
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
  assert.equal(await recovered.locator("#draft").inputValue(), "restore this draft");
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
  const draft = p.locator("#draft");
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
  // Each individual text fits Loop UI, but the escaped window exceeds one frame.
  const large = new DatabaseSync(db);
  const insert = large.prepare("INSERT INTO turn(prompt,reply,status) VALUES (?,?,'complete')");
  for (let i = 0; i < 8; i++) insert.run('"'.repeat(2208), '"'.repeat(4096));
  large.close();
  const full = await start(db, t);
  const wide = await open(full);
  assert.equal(await wide.locator("article").count(), 8);
  assert.equal((await wide.locator("article p").last().textContent()).length, 4096);
  await wide.fill("#draft", "/help");
  await wide.click("#send");
  await wide.click("#stop");
  await wide.locator("#state").getByText("cancelled").waitFor();
  await wide.close();
  await full.stop();
  await rm(dir, { recursive: true }); // only the unique directory created by mkdtemp above
});

test("loopback NDJSON: isolated Stop, scoped inspection and recovery", { timeout: 35000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "desk-test-"));
  const root = join(dir, "selected workspace");
  await mkdir(root);
  const db = join(dir, "chat.sqlite");
  const requests = [];
  let survivor;
  let closed = false;
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const bytes of req) body += bytes;
    const input = JSON.parse(body);
    requests.push([req.url, req.headers.authorization, input]);
    if (input.prompt === "broken") return res.end("not-json\n");
    if (input.prompt === "first") res.on("close", () => { closed = true; });
    else survivor = res;
    res.write('{"response":"part');
    res.write('ial","done":false}\n');
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const config = { LH_OLLAMA_PORT: String(server.address().port), LH_MODEL: "fixture", LH_BEARER: "fixture-only" };
  if (process.env.TEST_LOOP_BIN) Object.assign(config, { LH_LOOP: process.env.TEST_LOOP_BIN, LH_WORKSPACE: root });
  const service = await start(db, t, config);
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "chrome" });
  t.after(() => browser.close());
  const a = await browser.newPage();
  a.setDefaultTimeout(6000);
  await a.goto(service.url);
  await a.locator("#other").waitFor();
  const b = await browser.newPage();
  await b.goto(await a.locator("#other").getAttribute("href").then(h => new URL(h, service.url).href));
  const send = async (p, text) => { await p.fill("#draft", text); await p.click("#send"); };
  await send(a, "first");
  await a.getByText("partial", { exact: true }).waitFor();
  await send(b, "second");
  await b.getByText("partial", { exact: true }).waitFor();
  // A stale Stop can lose a revision race while the same turn is still active.
  let stops = 0;
  await a.route("**/chat", route => {
    if (route.request().postDataJSON()?.kind === "stop" && ++stops === 1) {
      return route.fulfill({ status: 409 });
    }
    return route.continue();
  });
  await a.click("#stop");
  await a.locator("#problem").getByText(/still running/).waitFor();
  assert.equal(stops, 1);
  assert.ok((await service.read()).active);
  await a.click("#stop");
  await a.locator("#state").getByText("cancelled").waitFor();
  survivor.end('{"response":" result","done":true}\n');
  await b.getByText("partial result", { exact: true }).waitFor();
  assert.ok(closed);
  for (const [tab, status] of [[a, 'cancelled'], [b, 'complete']]) {
    await tab.getByRole('button', {name:'Session diagnostics'}).click();
    await tab.locator('#health').getByText(new RegExp(`last turn ${status}`)).waitFor({ timeout: 6000 });
    await tab.keyboard.press('Escape');
  }
  if (config.LH_LOOP) {
    const before = await service.read();
    const approve = path => fetch(service.origin + "/chat", { method: "POST", headers: service.headers,
      body: JSON.stringify({ revision: before.revision, approve_task_list: path }) });
    assert.equal((await approve(dir)).status, 422);
    a.once("dialog", async dialog => {
      assert.ok(dialog.message().includes(`loop task list --root ${JSON.stringify(before.root)} --json`));
      await dialog.accept();
    });
    await a.click("#inspect");
    await a.locator("#state").getByText("complete").waitFor();
    assert.equal((await approve(before.root)).status, 409);
    assert.ok(JSON.parse((await service.read()).turns.at(-1).reply).tasks.length);
    assert.deepEqual(await readdir(root), []);
  } else t.diagnostic("CLI integration not run: set TEST_LOOP_BIN to native Loop 0.3.0");
  await send(a, "broken");
  await a.locator("#state").getByText("interrupted").waitFor();
  assert.deepEqual(requests, ["first", "second", "broken"].map(prompt => ["/api/generate", "Bearer fixture-only", { model:"fixture", prompt, stream:true, options:{num_predict:512} }]));
  const snapshot = await service.read();
  assert.ok(!JSON.stringify(snapshot).includes("fixture-only"));
  await browser.close();
  await service.stop();
  const again = await start(db, t, config);
  assert.deepEqual(await again.read(), snapshot);
  await again.stop();
  await rm(dir, { recursive: true });
});
