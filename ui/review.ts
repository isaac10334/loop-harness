import { h, type UiEvent, type UiNode } from "@loop-kit/ui";
import { surface } from "./surface";

type Proposal = {
  correlation: string; project: string; actor: string; tool: string; target: string;
  contents: string; base: string; attempt: number; policy: number;
};
type Item = {
  request: Proposal; digest: string; stage: string; frozen: boolean; granted: boolean;
  rule: string; preview: string; inspection: string; restricted: [string, string][];
};
type Snapshot = {
  items: Item[]; ttl: number; fenced: boolean;
  trace: { correlation: string; project: string; event: string; digest: string }[];
};

const projects = document.getElementById("projects")!;
const trail = document.getElementById("trail")!;
const feedback = document.getElementById("feedback")!;
const view = surface(event => void handle(event));
const headers = { Authorization: `Bearer ${location.hash.slice(1)}`, "Content-Type": "application/json" };
const previews = new Set<string>();
let snapshot: Snapshot;
let busy = false;

function project(item: Item) {
  const r = item.request;
  const key = r.project;
  const blocked = !item.granted || item.frozen;
  const preview = previews.has(key);
  const line = (id: string, text: string) => h("text", { key: `${key}:${id}`, text });
  const command = (id: string, text: string, disabled: boolean) => h("button", {
    key: `${key}:${id}`, text, label: `${text} · ${key}`, disabled: disabled || snapshot.fenced,
  });
  return h("column", { key, label: key },
    line("title", `${key} · ${item.stage}`),
    line("intent", `${r.actor} · ${r.tool} · attempt ${r.attempt}`),
    line("diff", `--- /dev/null\n+++ sandbox/${r.target}\n@@ -0,0 +1 @@\n+${r.contents}`),
    line("identity", `Base ${r.base}\nSHA-256 ${item.digest}\nRequest ${r.correlation}`),
    line("rule", item.rule),
    line("grant", `Grant: ${item.granted ? `create sandbox/${r.target} only` : "revoked"}. No overwrite. Check detached HEAD and absence first; verify bytes after writing.`),
    line("scope", [`inspect — ${item.inspection}`, ...item.restricted.map(([action, rule]) => `${action} — ${rule}`)].join("\n")),
    preview ? line("preview-result", `Preview only · ${item.preview}. No decision or file change.`) : null,
    h("row", { key: `${key}:decision` },
      command("deny", "Deny", item.stage !== "pending"),
      command("approve", `Approve once (${snapshot.ttl}s)`, item.stage !== "pending" || blocked),
      command("execute", "Apply patch", item.stage !== "approved" || blocked)),
    h("row", { key: `${key}:policy` },
      command("preview", preview ? "Close preview" : "Preview freeze", item.frozen),
      command("freeze", "Freeze project", !preview || item.frozen),
      command("revoke", "Revoke grant", !item.granted)),
  );
}

function element(tag: string, text?: string) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
}

// Trusted control mapping. Only fixed local elements; no HTML from proposals.
function renderNode(node: UiNode): HTMLElement {
  const id = node.key.split(":")[1];
  if (node.type === "text") {
    if (id === "scope") {
      const details = element("details");
      details.append(element("summary", "Other actions and matching rules"), element("pre", node.text));
      return details;
    }
    if (id === "title") return element("h2", node.text);
    if (id === "diff" || id === "identity") return element("pre", node.text);
    return element("p", node.text);
  }
  if (node.type === "button") {
    const button = document.createElement("button");
    button.textContent = node.text!;
    button.setAttribute("aria-label", node.label!);
    if (id === "approve" || id === "execute") button.dataset.primary = "";
    button.disabled = !!node.disabled;
    button.id = node.key;
    button.onclick = () => void view.emit(node.key);
    return button;
  }
  const group = element(node.type === "row" ? "div" : "article");
  if (node.type === "row") group.className = "actions";
  if (node.label) group.setAttribute("aria-label", node.label);
  group.append(...node.children!.map(renderNode));
  return group;
}

function render() {
  const root = view.render(h("column", { key: "review" },
    h("column", { key: "work" }, snapshot.items.map(project)),
    h("column", { key: "trace" }, snapshot.trace.map((entry, i) =>
      h("text", { key: `event-${i}`, text: `${entry.project} · ${entry.correlation} · ${entry.event}` })))));
  const focused = document.activeElement?.id;
  projects.replaceChildren(...root.children![0]!.children!.map(renderNode));
  trail.replaceChildren(...root.children![1]!.children!.map(row => element("li", row.text)));
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

async function load(body?: unknown) {
  busy = true;
  const signal = view.signal;
  try {
    let result = await fetch("/review", { headers, signal, method: body ? "POST" : "GET", body: JSON.stringify(body) });
    const denied = [403, 409].includes(result.status) && body !== undefined;
    if (denied) result = await fetch("/review", { headers, signal });
    if (!result.ok) throw new Error();
    snapshot = await result.json();
    if (signal.aborted) return;
    feedback.textContent = snapshot.fenced ? "Journal failure. All actions are fenced. Inspect the sandbox and receipts; no retries."
      : denied ? "Request refused or uncertain. Inspect the decision trail." : "Review exact bytes before approving. Approval alone does not write.";
    render();
  } catch {
    if (!signal.aborted) {
      feedback.textContent = "Disconnected. Check receipts and the sandbox before proceeding. No automatic retries.";
      projects.querySelectorAll("button").forEach(b => { b.disabled = true; });
    }
  } finally { busy = false; }
}

async function handle(event: UiEvent) {
  if (busy) return;
  const [project, kind] = event.key.split(":");
  const item = snapshot.items.find(x => x.request.project === project);
  if (!project || !item) return;
  if (kind === "preview") {
    if (!previews.delete(project)) previews.add(project);
    render();
    return;
  }
  previews.delete(project);
  await load(kind === "execute" ? { kind, request: item.request } : { kind, digest: item.digest });
}

void load();
