import { h, type UiNode } from "@loop-kit/ui";
import { surface } from "./surface";

type Task = {
  id: number; title: string; agent: string; parent?: number; blocker?: number;
  phase: string; revision: number; attempt: number; reply: string; base: string; planner_link?: string;
  dependency?: {
    owner: string; contract: string; version: string; continuation: string; wake: string;
    source?: { change: string; integrated: string; descendant: string; digest: string };
    missing: string[]; preview?: string; result?: string;
  };
  proposal?: { digest: string; rule: string; preview: string; request: {
    target: string; actor: string; contents: string; correlation: string;
  } };
};
type Page = {
  tasks: Task[]; cursor: number; older: boolean; fenced: boolean;
  events: { seq: number; task: number; attempt: number; message: string }[];
};
const view = surface(e => void act(e.key));
const headers = { Authorization: `Bearer ${location.hash.slice(1)}`, "Content-Type": "application/json" };
const draft = document.querySelector<HTMLInputElement>("#draft")!;
const feedback = document.querySelector<HTMLElement>("#feedback")!;
let page: Page;
let selected = 1;
let before = 0;
let busy = false;
let epoch = 0;
let preview = false;
let notice = "";
const button = (key: string, text: string) => h("button", { key, label: text, text, disabled: page.fenced });
const line = (key: string, text: string) => h("text", { key, text });
const active = (t: Task) => ["running", "approved", "awaiting_approval"].includes(t.phase);
const status = (t: Task) => t.phase.replaceAll("_", " ");

function detail(t?: Task) {
  if (!t) return [line("empty", "Enter a short task above. Capture a plan, triage it and claim it. Delegate one child to the coding agent.")];
  const p = t.proposal;
  const commands: UiNode[] = [];
  if (t.phase === "inbox") {
    commands.push(button("triage", "Ready"));
    for (const other of page.tasks.filter(o => o.id < t.id)) commands.push(button(`block-${other.id}`, `Wait for #${other.id}`));
  }
  if (["ready", "denied", "cancelled", "interrupted"].includes(t.phase)) {
    if (t.blocker && page.tasks[t.blocker - 1]?.phase !== "in_review") commands.push(line("waiting", `Blocked until #${t.blocker} reaches review`));
    else if (page.tasks.some(o => o.agent === t.agent && active(o))) commands.push(line("taken", "Agent busy with another task"));
    else commands.push(button("claim", t.attempt ? "New attempt" : "Claim & start"));
  }
  if (active(t)) commands.push(button("cancel", "Cancel"), button("message", "Send note"));
  if (t.agent === "planner" && ["running", "evidence"].includes(t.phase) && !page.tasks.some(o => o.parent === t.id)) commands.push(button("delegate", "Delegate patch"));
  if (t.phase === "awaiting_approval") commands.push(button("preview", "Preview freeze"), button("deny", "Deny"), button("approve", "Approve once · 120s"));
  if (t.phase === "approved") commands.push(button("apply", "Apply patch"));
  if (t.phase === "evidence") commands.push(button("submit", "Submit for review"));
  if (t.phase === "evidence" && t.agent === "planner" && t.planner_link) commands.push(button("park", "Check palette dependency"));
  const request = t.dependency;
  const source = request?.source;
  if (request && t.phase === "parked") {
    commands.push(button("substitute", "Approve preview only"));
    if (source) commands.push(button("sim-review", "Simulate review"), button("sim-merge", "Simulate merge"),
      button("sim-wrong_source", "Try wrong source"), button("sim-release", "Simulate release"));
  }
  if (request && ["parked", "queued", "check_passed", "in_review"].includes(t.phase)) commands.push(button("reconcile", "Recheck evidence"));
  if (t.phase === "check_passed" && !request?.missing.length) commands.push(button("submit", "Submit for review"));
  if (t.phase === "queued" && !request?.missing.length) commands.push(button("rerun", "Grant read & run once"));
  return [line("title", `#${t.id} · ${t.title}`),
    line("phase", `${status(t)} · attempt ${t.attempt} · v${t.revision}${t.parent ? ` · delegated by #${t.parent}` : ""}${t.blocker ? ` · waits for #${t.blocker}` : ""}`),
    line("role", t.agent === "planner" ? "Planner · deterministic model stream · read only" : "Coder · deterministic tool agent · no external model"),
    line("reply", t.reply || "No output yet"),
    ...(t.base ? [line("base", `run-${t.id}-${t.attempt}/sandbox · ${t.base}`)] : []),
    ...(p ? [line("diff", `--- /dev/null\n+++ ${p.request.target}\n+${p.request.contents}`),
      line("rule", `${p.request.actor} · ${p.rule}. No merge or release. Verify base and bytes.`),
      line("identity", `SHA-256 ${p.digest}\nRequest ${p.request.correlation}`),
      ...(preview ? [line("previewRule", `Preview only · ${p.preview}`)] : [])] : []),
    ...(request ? [line("releaseTitle", `Offline release exercise · ${request.owner}`),
      line("contract", `Missing at capture: ${request.contract} ${request.version}. ${request.continuation}.`),
      line("conditions", request.missing.length ? `Waiting for: ${request.missing.join(" · ")}` : "Fixture conditions verified at last check. No production evidence."),
      ...(source ? [line("identity", `Proposed ${source.change}\nIntegration anchor ${source.integrated}\nCandidate ${source.descendant}\nSHA-256 ${source.digest}\nWake key ${request.wake}`)] : []),
      line("scope", "Preview: substitute data in memory only. Run: one read of pinned local bytes. No live release or external action."),
      ...(request.preview ? [line("substituted", `Preview only · ${request.preview}`)] : []),
      ...(request.result ? [line("result", request.result)] : []),
    ] : []),
    h("row", { key: "commands" }, commands, request ? null : button("fallback", "Log fallback")),
    line("historyTitle", "Decision trail · newest first"),
    ...page.events.filter(e => e.task === t.id).map(e => line(`event-${e.seq}`, `${e.seq} / ${e.attempt} · ${e.message}`)),
    h("row", { key: "paging" }, page.older ? button("older", "Earlier") : null, before ? button("latest", "Latest") : null)];
}

// Retain keyed text and buttons while streams interleave. The draft is a
// trusted native text input; it never becomes a path, executable or grant.
function sync(parent: HTMLElement, nodes: readonly UiNode[]) {
  const retained = new Map(Array.from(parent.children, n => [n.id, n as HTMLElement]));
  nodes.forEach((n, i) => {
    const tag = n.type === "button" ? "button" : n.type === "row" ? "div" : n.key === "title" || n.key === "historyTitle" ? "h2" : ["base", "identity", "diff"].includes(n.key) ? "pre" : "p";
    const el = retained.get(n.key) ?? document.createElement(tag);
    retained.delete(n.key);
    el.id = n.key;
    if (n.children) { el.className = "actions"; sync(el, n.children); }
    else if (el.textContent !== n.text) el.textContent = n.text ?? "";
    if (el instanceof HTMLButtonElement) {
      el.disabled = !!n.disabled;
      el.onclick = () => void view.emit(n.key);
      if (n.key.startsWith("task-")) el.setAttribute("aria-current", String(n.key === `task-${selected}`));
    }
    if (parent.children[i] !== el) parent.insertBefore(el, parent.children[i] ?? null);
  });
  retained.forEach(n => n.remove());
}
function render() {
  const root = view.render(h("column", { key: "board" },
    h("row", { key: "capture" }, button("planner", "Capture plan"), button("coder", "Capture patch")),
    h("column", { key: "queue" }, line("count", `Work queue · ${page.tasks.length}/12`), page.tasks.map(t => button(`task-${t.id}`, `#${t.id} ${t.title}\n${t.agent} · ${status(t)}`))),
    h("column", { key: "detail" }, detail(page.tasks[selected - 1]))));
  for (const group of root.children!) sync(document.getElementById(group.key)!, group.children!);
  feedback.textContent = page.fenced ? "Storage failure · stop and inspect before recovery" : `${notice || "Connected"} · cursor ${page.cursor}`;
}
async function load(command?: unknown, clear?: string) {
  const version = ++epoch;
  const options = { headers, signal: view.signal };
  try {
    if (command) {
      const result = await fetch("/board", { ...options, method: "POST", body: JSON.stringify(command) });
      if (!result.ok && ![409,422].includes(result.status)) throw Error();
      notice = result.ok ? "" : "Refused · check scope, task version and input (160 bytes)";
      if (result.ok && clear === draft.value) draft.value = "";
    }
    const result = await fetch(`/board?task=${selected}${before ? `&before=${before}` : ""}`, options);
    if (!result.ok) throw Error();
    const next = await result.json();
    if (version !== epoch || view.signal.aborted) return;
    page = next;
    render();
  } catch {
    if (version !== epoch || view.signal.aborted) return;
    feedback.textContent = "Unreachable · showing last known evidence. Reopen the private URL after recovery. No retries of commands.";
    document.querySelectorAll("button").forEach(b => b.disabled = true);
  }
}
async function act(key: string) {
  if (busy || page.fenced) return;
  const t = page.tasks[selected - 1];
  const capture = ["planner", "coder"].includes(key);
  const input = draft.value;
  const needsText = capture || ["message", "delegate", "fallback"].includes(key);
  if (needsText && !input.trim()) { draft.focus(); return; }
  busy = true;
  try {
    if (key === "preview") { preview = !preview; render(); return; }
    preview = false;
    before = key === "older" ? page.events.at(-1)!.seq : 0;
    if (key.startsWith("task-")) selected = Number(key.slice(5));
    if (key.startsWith("task-") || ["older", "latest"].includes(key)) return await load();
    const action = capture ? { kind: "capture", agent: key, title: input }
      : key === "triage" || key.startsWith("block-") ? { kind: "triage", blocker: Number(key.slice(6)) || null }
      : key === "substitute" ? { kind: "preview", wake: t?.dependency?.wake }
      : key === "rerun" ? { kind: key, wake: t?.dependency?.wake, digest: t?.dependency?.source?.digest }
      : key.startsWith("sim-") ? { kind: "simulate", fact: key.slice(4) }
      : key === "message" ? { kind: key, text: input }
      : key === "fallback" ? { kind: key, reason: input }
      : key === "delegate" ? { kind: key, title: input }
      : key === "apply" ? { kind: key, digest: t?.proposal?.digest }
      : ["approve", "deny"].includes(key) ? { kind: "decide", allow: key === "approve", digest: t?.proposal?.digest }
      : { kind: key };
    const target = capture ? { id: 0, revision: page.tasks.length, attempt: 0 } : { id: t!.id, revision: t!.revision, attempt: t!.attempt };
    await load({ ...target, action }, needsText ? input : undefined);
  } finally { busy = false; }
}
async function poll() {
  if (!busy) await load();
  if (!view.signal.aborted) setTimeout(poll, 350);
}
void poll();
