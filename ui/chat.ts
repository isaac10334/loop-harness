import { h, type UiEvent, type UiNode } from "@loop-kit/ui";
import { surface } from "./surface";
import { diagnostics } from "./diagnostics";
import { brief, type Brief } from "./brief";

type Usage = { input: number; output: number; cached: number | null };
type Turn = { id: number; prompt: string; reply: string; status: string; usage: Usage | null };
const second = location.search === "?room=2";
const api = second ? "/chat?room=2" : "/chat";
type Page = { model: string | null; root: string | null; brief: Brief; turns: Turn[]; older: boolean; draft: string; revision: number; active: number | null };
type Action = { kind: "brief"; brief: Brief } | { kind: "inspect"; root: string } | { kind: "send" | "draft"; text: string } | { kind: "stop"; turn: number };
const byId = (key: string) => document.getElementById(key)!;
const draft = byId("draft") as HTMLTextAreaElement;
const transcript = byId("history");
const view = surface(onEvent);
const { signal } = view;
const token = location.hash.slice(1);
diagnostics(token, second);
const cursors: number[] = [];
let page: Page | undefined;
let input = "";
let composing = false;
let follow = true;
let intent: Action | undefined;
let dirty = false;
let saving = false;
let failed = false;
let polling = false;
let refresh = false;
let debounce: number | undefined;
let timer: number | undefined;

const compact = matchMedia("(max-width: 820px)");
let folded = compact.matches;
const panel = byId("brief-panel");
const toggle = byId("toggle-brief");
const editor = brief(value => {
  intent = { kind: "brief", brief: value };
  render();
  void pump();
}, render);
compact.addEventListener("change", () => { folded = compact.matches; render(); }, { signal });
toggle.addEventListener("click", () => void view.emit(toggle.id), { signal });
panel.addEventListener("keydown", event => {
  if (event.key === "Escape" && !event.isComposing) { folded = true; render(); toggle.focus(); }
}, { signal });

function decision(page: Page) {
  if (failed) return "Contact lost. Copy unconfirmed edits before reopening.";
  if (editor.dirty()) return "Save or discard the brief before sending.";
  if (page.active) return "Reply in progress. Stop keeps the partial text.";
  if (cursors.length) return "Jump to latest to review the current result.";
  switch (page.turns.at(-1)?.status) {
    case "interrupted": return "Review the partial result. Nothing was retried.";
    case "cancelled": return "Stopped. Review the partial result before continuing.";
    case "complete": return "Review the result. Correct the brief for your next message.";
    default: return "Choose what to share with this chat.";
  }
}

function button(key: string, label: string, disabled: boolean) {
  return h("button", { key, label, text: label, disabled: disabled || failed });
}

function project(current: Page) {
  const last = current.turns.at(-1);
  const state = current.active ? "Streaming" : last && !cursors.length ? last.status : "Ready";
  const usage = last?.usage;
  return h("column", { key: "chat" },
    h("text", { key: "connection", text: failed ? "Offline" : "Connected" }),
    h("button", { key: "toggle-brief", label: "Work brief", text: `${folded ? "Open" : "Fold"} brief${editor.dirty() ? " *" : ""}` }),
    h("text", { key: "decision", text: decision(current) }),
    h("text", { key: "workspace", text: current.root ? `Local only · ${current.root}` : "No folder selected" }),
    h("text", { key: "usage", text: cursors.length ? "Viewing history" : usage
      ? `${usage.input} input · ${usage.output} output tokens${usage.cached === null ? "" : ` · ${usage.cached} cached input`}`
      : "Token usage unavailable" }),
    h("text", { key: "state", text: failed ? "Disconnected" : state }),
    button("older", "Earlier", !current.older), button("newer", "Newer", !cursors.length),
    button("latest", "Jump to latest", false),
    h("column", { key: "history", label: "Transcript" }),
    h("input", { key: "draft", label: "Message", value: input }),
    h("text", { key: "saved", text: failed ? "Check draft" : composing || dirty || saving ? "Not saved" : "Saved" }),
    button("inspect", "List tasks…", !current.root || !!current.active || !!intent || composing || dirty || saving || !!input),
    button("stop", "Stop", !current.active || !!intent),
    button("send", "Send", !!current.active || !!intent || composing || editor.dirty() || !input.trim()),
  );
}

function setText(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value;
}

// Preserve the actual text nodes, focus and selection. Only the growing reply
// gets appendData; paging replaces the bounded window, not the editor.
const transcriptView = surface(() => {});
function history(turns: Turn[]) {
  // An eight-turn window can exceed the frame budget after JSON escaping.
  // Validate one read-only turn at a time, independent of the composer frame.
  const nodes = turns.map(turn => {
    const key = `turn-${turn.id}`;
    return transcriptView.render(h("column", { key },
      h("text", { key: `${key}-user`, label: `You · ${turn.id}`, text: turn.prompt }),
      h("text", { key: `${key}-reply`, label: `Local · ${turn.status}`, text: turn.reply }),
    ));
  });
  const keep = new Set(nodes.map(node => node.key));
  for (const row of Array.from(transcript.children)) {
    if (!keep.has(row.id)) row.remove();
  }
  if (!nodes.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = page?.model ? "Start with a message or set a reusable work brief." : "No messages yet. Send /help for a tour, or try a word count.";
    transcript.append(empty);
  }
  for (const turn of nodes) {
    let row = byId(turn.key);
    if (!row) {
      row = document.createElement("article");
      row.id = turn.key;
      for (const message of turn.children!) {
        const heading = document.createElement("h2");
        heading.id = message.key;
        const text = document.createElement("p");
        text.append(document.createTextNode(""));
        row.append(heading, text);
      }
      transcript.append(row);
    }
    for (const message of turn.children!) {
      const heading = byId(message.key);
      setText(heading, message.label!);
      const text = heading.nextElementSibling!.firstChild as Text;
      if (text.data !== message.text) text.appendData(message.text!.slice(text.length));
    }
  }
  if (follow) transcript.scrollTop = transcript.scrollHeight;
}

function render() {
  if (!page || signal.aborted) return;
  toggle.hidden = !page.model;
  panel.hidden = folded || !page.model;
  toggle.setAttribute("aria-expanded", String(!panel.hidden));
  if (page.model) {
    editor.render(page.brief, !!intent, failed);
    const other = byId("other") as HTMLAnchorElement;
    other.hidden = false;
    other.href = `${second ? "/" : "/?room=2"}#${token}`;
    setText(other, `Open chat ${second ? 1 : 2}`);
    const scope = page.brief.intent || page.brief.context ? "Message + saved brief" : "Message only";
    setText(document.querySelector(".note")!, `Chat ${second ? 2 : 1} · ${scope} to ${page.model}`);
    draft.placeholder = "Send one prompt…";
    byId("inspect").hidden = !page.root;
  }
  for (const node of view.render(project(page)).children!) {
    const el = byId(node.key);
    switch (node.type) {
      case "column": history(page.turns); break;
      case "text": setText(el, node.text!); break;
      case "button":
        setText(el, node.text!);
        (el as HTMLButtonElement).disabled = !!node.disabled;
        break;
      case "input":
        draft.disabled = false;
        draft.readOnly = failed;
        if (!composing && draft.value !== node.value) draft.value = String(node.value);
        break;
    }
  }
}

function onEvent(event: UiEvent) {
  if (event.key === "toggle-brief") {
    folded = !folded;
    render();
    if (!folded) byId("brief-intent").focus({ preventScroll: true });
    return;
  }
  if (failed || !page) return;
  if (event.key === "draft") {
    input = String(event.value);
    dirty = true;
    clearTimeout(debounce);
    debounce = window.setTimeout(() => { debounce = undefined; void pump(); }, 180);
    render();
    return;
  }
  if (event.key === "inspect" && page.root) {
    if (!confirm(`Run once locally? No results sent to model.\nloop task list --root ${JSON.stringify(page.root)} --json`)) return;
    intent = { kind: "inspect", root: page.root };
    cursors.length = 0;
    follow = true;
  } else if (event.key === "send") {
    if (editor.dirty()) return;
    intent = { kind: "send", text: input };
    cursors.length = 0;
    follow = true;
  } else if (event.key === "stop") {
    intent = { kind: "stop", turn: page.active! };
  } else {
    if (event.key === "older") cursors.push(page.turns[0]!.id);
    if (event.key === "newer") cursors.pop();
    if (event.key === "latest") cursors.length = 0;
    follow = true;
  }
  render();
  void pump();
}

// Serialize requests, coalescing edits but never retrying a command after an
// ambiguous response. Don't adopt another view's revision over an unsaved edit.
async function pump() {
  if (signal.aborted || failed) return;
  if (polling) { refresh = true; return; }
  polling = true;
  clearTimeout(timer);
  const before = cursors.at(-1);
  const action = intent ?? (dirty && debounce === undefined && !composing ? { kind: "draft", text: input } as const : undefined);
  saving = !!action;
  try {
    const payload = action?.kind === "inspect" ? { approve_task_list: action.root } : action;
    let response = await fetch(before && !action ? `${api}${second ? "&" : "?"}before=${before}` : api, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]), method: action ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: action ? JSON.stringify({ ...payload, revision: page!.revision }) : undefined,
    });
    // A final tick can beat Stop without changing the edit revision. Re-read
    // once, never resubmit Stop (especially not against a different turn).
    const lateStop = action?.kind === "stop" && response.status === 409;
    if (lateStop) {
      response = await fetch(api, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]), headers: { Authorization: `Bearer ${token}` } });
    }
    if (!response.ok) throw new Error(String(response.status));
    const next: Page = await response.json();
    if (signal.aborted) return;
    if ((!action || lateStop) && page && next.revision !== page.revision &&
        (dirty || editor.dirty() || composing || (intent && !lateStop))) throw new Error("409");
    if (action) byId("problem").textContent = !lateStop ? "" : next.active === action.turn
      ? "Conversation changed. The turn is still running. Choose Stop again to cancel."
      : "Stop arrived too late. Showing the current conversation.";
    if (page && action?.kind !== "brief" &&
        (next.brief.intent !== page.brief.intent || next.brief.context !== page.brief.context)) {
      folded = false;
      byId("problem").textContent += " The brief changed in another view. Review it before sending.";
    }
    if (action && "text" in action && input === action.text && !composing) dirty = false;
    if (!dirty && !composing) input = next.draft;
    if (action?.kind === "brief") editor.acknowledge(next.brief);
    if (action === intent) intent = undefined;
    saving = false;
    // A mutation returns the live tail. Keep the current older window and
    // refresh it separately, even when navigation raced a request.
    page = page && (action ? cursors.length : before !== cursors.at(-1))
      ? { ...next, turns: page.turns, older: page.older } : next;
    render();
  } catch (error) {
    if (signal.aborted) return;
    failed = true;
    if (!page) setText(byId("connection"), "Offline");
    const cause = error instanceof Error && error.message === "409" ? "Conversation changed." : "Cannot confirm the last state.";
    byId("problem").textContent = `${cause} Copy any unsaved text and reopen the private URL. Commands are not retried.`;
    render();
  } finally {
    polling = false;
    if (!failed && !signal.aborted) {
      timer = window.setTimeout(pump, refresh ? 0 : page?.active ? 125 : 2000);
      refresh = false;
    }
  }
}

for (const button of document.querySelectorAll("nav button, .composer button")) {
  button.addEventListener("click", () => void view.emit(button.id), { signal });
}
transcript.addEventListener("scroll", () => {
  follow = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 6;
}, { signal });
draft.addEventListener("compositionstart", () => { composing = true; render(); }, { signal });
draft.addEventListener("compositionend", () => { composing = false; void view.emit("draft", draft.value); }, { signal });
draft.addEventListener("input", () => { if (!composing) void view.emit("draft", draft.value); }, { signal });
draft.addEventListener("keydown", event => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing && !composing) {
    event.preventDefault();
    (byId("send") as HTMLButtonElement).click();
  }
}, { signal });
signal.addEventListener("abort", () => { clearTimeout(timer); clearTimeout(debounce); }, { once: true });
void pump();
