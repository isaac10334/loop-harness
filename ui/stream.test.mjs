import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const binary = resolve(process.env.CARGO_TARGET_DIR ?? "../target", "debug", process.platform === "win32" ? "loop-harness.exe" : "loop-harness");

async function start(fixture, db, port) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (/^LH_/i.test(key)) delete env[key];
  Object.assign(env, { LH_BACKEND: "rustingstrata", LH_STRATA_PORT: String(port), LH_MODEL: "fixture", LH_BEARER: "fixture-only" });
  const child = spawn(binary, ["--db", db], { env, stdio: ["ignore", "pipe", "ignore"] });
  const done = once(child, "exit");
  const stop = async () => { if (child.exitCode === null && !child.killed) child.kill(); await done; };
  fixture.stop = stop;
  const [line] = await Promise.race([once(child.stdout, "data"), done]);
  const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+\/#\w+/)?.[0];
  assert.ok(url, "service must print a private loopback URL");
  const { origin, hash } = new URL(url);
  const headers = { Authorization: `Bearer ${hash.slice(1)}`, "Content-Type": "application/json" };
  async function chat(room, command) {
    const response = await fetch(origin + (room === 1 ? "/chat" : "/chat?room=2"), {
      headers, method: command ? "POST" : "GET", body: JSON.stringify(command)
    });
    assert.equal(response.status, 200);
    return response.json();
  }
  async function send(room, text) {
    const { revision } = await chat(room);
    await chat(room, { kind: "send", text, revision });
  }
  async function expectTurn(room, status, reply) {
    for (let n = 0; n < 250; ++n) {
      const page = await chat(room);
      const turn = page.turns.at(-1);
      if (!page.active || turn.reply === reply && status === "streaming") {
        assert.equal(turn.status, status);
        assert.equal(turn.reply, reply);
        assert.equal(page.active, status === "streaming" ? turn.id : null);
        return page;
      }
      await delay(20);
    }
    assert.fail(`room ${room} did not reach ${status}`);
  }
  return { chat, send, expectTurn, stop };
}

const frame = data => `data: ${JSON.stringify(data)}\r\n\r\n`;
const delta = content => frame({ choices: [{ delta: { content }, finish_reason: null }] });
const stopFrame = frame({ choices: [{ delta: {}, finish_reason: "stop" }] });
const usageFrame = frame({ choices: [], usage: { prompt_tokens: 20, completion_tokens: 7, prompt_tokens_details: { cached_tokens: 3 } } });
const doneFrame = "data: [DONE]\r\n\r\n";

test("RustingStrata SSE: independent rooms, partial replies and restart without replay", { timeout: 35000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "desk-stream-"));
  const db = join(dir, "chat.sqlite");
  const requests = [];
  const streams = new Map();
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const bytes of req) body += bytes;
    const { model, stream, messages } = JSON.parse(body);
    requests.push([req.method, req.url, req.headers.authorization === "Bearer fixture-only", model, stream, messages]);
    const prompt = messages[0].content;
    streams.set(prompt, res);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    // Separate HTTP chunks within a code point and between CR and LF.
    const bytes = Buffer.from(delta("café"));
    const split = bytes.indexOf("é") + 1;
    res.write(bytes.subarray(0, split));
    await delay(10);
    res.write(bytes.subarray(split, -3));
    await delay(10);
    res.write(bytes.subarray(-3));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); server.closeAllConnections(); });
  const port = server.address().port;
  const fixture = {};
  t.after(async () => {
    await fixture.stop?.();
    await rm(dir, { recursive: true }); // Only the unique mkdtemp fixture above.
  });
  const service = await start(fixture, db, port);
  await service.send(1, "first");
  const first = await service.expectTurn(1, "streaming", "café");
  await service.send(2, "second");
  await service.expectTurn(2, "streaming", "café");
  const closed = once(streams.get("first"), "close", { signal: AbortSignal.timeout(5000) });
  await service.chat(1, { kind: "stop", revision: first.revision, turn: first.active });
  await closed;
  const cancelled = await service.expectTurn(1, "cancelled", "café");
  streams.get("second").end(delta(" ☕") + stopFrame + usageFrame + doneFrame);
  const complete = await service.expectTurn(2, "complete", "café ☕");

  for (const [prompt, tail, status] of [
    ["missing usage", stopFrame + doneFrame, "complete"],
    ["invalid", "data: not-json\r\n\r\n" + stopFrame + doneFrame, "interrupted"],
    ["truncated", stopFrame, "interrupted"]
  ]) {
    await service.send(2, prompt);
    await service.expectTurn(2, "streaming", "café");
    streams.get(prompt).end(tail);
    await service.expectTurn(2, status, "café");
  }
  const snapshot = await service.chat(2);
  await service.stop();
  const again = await start(fixture, db, port);
  const restored = await again.chat(2);
  assert.deepEqual(restored.turns, snapshot.turns);
  assert.deepEqual((await again.chat(1)).turns, cancelled.turns);
  assert.equal(restored.active, null);
  await again.stop();
  assert.deepEqual(requests, ["first", "second", "missing usage", "invalid", "truncated"].map(content =>
    ["POST", "/v1/chat/completions", true, "fixture", true, [{ role: "user", content }]]));
  const usage = { input: 20, output: 7, cached: 3 };
  assert.deepEqual(complete.turns[0].usage, usage);
  assert.equal(cancelled.turns[0].usage, null);
  assert.deepEqual(restored.turns.map(turn => turn.usage), [usage, null, null, null]);
});
