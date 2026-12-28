// Explicit, manual smoke only. Never selected by npm test.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const [port, model] = process.argv.slice(2);
if (!/^\d+$/.test(port) || !model) throw Error("Pass a trusted local Ollama port and installed model name");
const db = join(await mkdtemp(join(tmpdir(), "loop-smoke-")), "chat.sqlite");
const binary = resolve(process.env.CARGO_TARGET_DIR ?? "target", "debug", process.platform === "win32" ? "loop-harness.exe" : "loop-harness");
// This manual smoke selects its own recipient, never an ambient credential.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^LH_/i.test(key)));
Object.assign(env, { LH_BACKEND: "ollama", LH_OLLAMA_PORT: port, LH_MODEL: model });
const child = spawn(binary, ["--db", db], { env, stdio: ["ignore", "pipe", "inherit"] });
const exited = once(child, "exit");
try {
  const [line] = await Promise.race([once(child.stdout, "data"), exited]);
  const url = new URL(String(line).split("Open privately: ")[1]);
  const headers = { Authorization: `Bearer ${url.hash.slice(1)}`, "Content-Type": "application/json" };
  const endpoint = url.origin + "/chat";
  const sent = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify({ kind: "send", text: "Name three colors.", revision: 0 }) });
  if (!sent.ok) throw Error("Send failed");
  for (let i = 0; i < 1300; i++) {
    await delay(100);
    const page = await (await fetch(endpoint, { headers })).json();
    if (page.active) continue;
    const turn = page.turns[0];
    if (turn.status !== "complete" || !turn.reply.trim()) throw Error("No completed response");
    console.log("Configured endpoint returned a complete nonempty answer. No tool invoked.");
    break;
  }
  if ((await (await fetch(endpoint, { headers })).json()).active) throw Error("Timed out");
} finally {
  child.kill();
  await exited;
}
