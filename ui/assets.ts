import { h, type UiNode } from "@loop-kit/ui";
import { surface } from "./surface";

type Body = { kind: "capture" | "document"; text: string } | { kind: "binding"; adapter: string }
  | { kind: "panel"; refs: string[] } | { kind: "artifact"; of: string; sha256: string }
  | { kind: "repository"; label: string };
type Asset = { id: string; revision: number; owner: string; body: Body; origin?: string };
type View = {
  inventory: { workspace: string; revision: number; assets: Asset[] };
  grants: string[];
  controls: { id: string; writer: string; next?: string; preview?: string }[];
};
const view = surface(e => void handle(e.key));
const headers = { Authorization: `Bearer ${location.hash.slice(1)}`, "Content-Type": "application/json" };
const input = document.querySelector<HTMLTextAreaElement>("#input")!;
const status = document.querySelector<HTMLElement>("#status")!;
let snapshot: View;
let selected = "";
let preview: string | undefined;
let edit: { id: string; revision: number } | undefined;
let pending = false;
let generation = 0;
let notice = "";
let uncertain: { kind:string; binding?:string } | undefined;
const line = (key: string, text: string) => h("text", { key, text });
const command = (key: string, text: string) => h("button", { key, label: text, text });
const title = ({body}: Asset) => {
  switch (body.kind) {
    case "binding": return `Source · ${body.adapter}`;
    case "panel": return `Desk · ${body.refs.length} pinned`;
    case "repository": return "Repository · Example project";
    case "artifact": return `Import digest · ${body.of.slice(0, 6)}`;
    default: return `${body.kind === "document" ? "Document" : "Note"} · ${Array.from(body.text).slice(0, 36).join("")}`;
  }
};

function details(a: Asset, pins: string[]) {
  const control = snapshot.controls.find(c => c.id === a.id)!;
  const { body } = a;
  const commands: UiNode[] = [];
  let content: string;
  if (body.kind === "binding") {
    const allowed = snapshot.grants.includes(a.id);
    content = `${allowed ? "Authorized for this process only" : "Unavailable · reauthorize to import"}. Read only the built-in ${body.adapter} sample. No file or network access.`;
    if (allowed) commands.push(command("import", "Import sample"), command("revoke", "Revoke source"));
    else commands.push(command("grant", "Authorize this source"));
  } else if (body.kind === "panel") {
    content = "Open a pinned asset here. Removing a pin or closing this view keeps the shared original.";
    for (const id of pins) commands.push(command(`pin-${id}`, `Open ${title(snapshot.inventory.assets.find(x => x.id === id)!)}`));
  } else if (body.kind === "artifact") content = `SHA-256 of the original imported payload\n${body.sha256}`;
  else if (body.kind === "repository") content = body.label;
  else {
    content = body.text;
    if (a.owner === "workspace") commands.push(command("edit", "Edit text"));
    if (control.next) commands.push(command("preview", "Preview ownership"));
  }
  if (body.kind !== "panel") commands.push(command(pins.includes(a.id) ? "remove" : "pin", pins.includes(a.id) ? "Remove from desk" : "Pin to desk"));
  const changing = preview && preview === control.preview;
  if (changing) commands.push(command("accept", "Accept change"), command("dismiss", "Keep current owner"));
  return [line("title", title(a)), line("content", content),
    line("owner", `Owner: ${a.owner} · Writer: ${control.writer}`),
    line("metadata", `Local inventory · revision ${a.revision}\nID ${a.id}\nOrigin ${a.origin ?? (body.kind === "capture" ? "operator capture" : "workspace setup")}`),
    changing ? line("change", `Preview · ${a.owner} → ${control.next}. ${control.next === "archive" ? "Read only. No more edits." : "Local edits only. This source will no longer refresh this document."} Irreversible in this workspace.`) : null,
    h("row", { key: "actions" }, commands)];
}

// Retain the native draft independently of inventory refreshes. No data is
// inserted as HTML; all actions travel through the semantic event channel.
function element(n: UiNode): HTMLElement {
  const node = document.createElement(n.type === "button" ? "button" : n.type === "row" ? "div" : n.key === "title" ? "h2" : n.key === "metadata" ? "pre" : "p");
  node.id = n.key;
  if (n.type === "row") { node.className = "actions"; node.append(...(n.children ?? []).map(element)); }
  else node.textContent = n.text ?? "";
  if (node instanceof HTMLButtonElement) {
    node.onclick = () => void view.emit(n.key);
    if (n.key.startsWith("open-")) node.setAttribute("aria-current", String(n.key === `open-${selected}`));
  }
  return node;
}
function render() {
  const { assets, workspace, revision } = snapshot.inventory;
  const a = assets.find(x => x.id === selected) ?? assets[0]!;
  selected = a.id;
  const panel = assets.find(x => x.body.kind === "panel")!;
  const pins = panel.body.kind === "panel" ? panel.body.refs : [];
  const editing = assets.find(x => x.id === edit?.id);
  const conflict = editing && editing.revision !== edit?.revision;
  const frame = view.render(h("column", {key:"library"},
    h("row", {key:"compose"}, command("capture", "Capture note"),
      conflict ? line("conflict", `Changed in another view. Compare your draft with revision ${editing.revision}: ${"text" in editing.body ? editing.body.text : ""}`) : null,
      conflict && editing.owner === "workspace" ? command("reload", "Discard draft & reload") : null,
      edit && !conflict ? command("replace", "Save edit") : null,
      edit ? command("cancel", "Cancel edit") : null,
      uncertain ? command("ack", "Acknowledge warning") : null),
    h("column", {key:"list"}, line("count", `Inventory · ${assets.length}/24`), assets.map(x => command(`open-${x.id}`, title(x)))),
    h("column", {key:"detail"}, details(a, pins))));
  const focused = document.activeElement?.id;
  for (const group of frame.children!) document.getElementById(group.key)!.replaceChildren(...group.children!.map(element));
  if (focused && focused !== "input") document.getElementById(focused)?.focus({ preventScroll: true });
  const grant = uncertain?.binding ? ` · source ${snapshot.grants.includes(uncertain.binding) ? "still authorized" : "not authorized"}` : "";
  const summary = uncertain ? `Unconfirmed ${uncertain.kind}${grant}. Check current data; no automatic retry` : notice || "Stored locally";
  status.textContent = `${summary} · ${workspace.slice(0, 10)} · v${revision}`;
}
async function refresh(action?: { kind:string; binding?:string }, revision?: number, submitted?: string) {
  const epoch = ++generation;
  const options = { headers, signal: view.signal };
  try {
    let result = await fetch("/assets", { ...options, method: action ? "POST" : "GET", body: action ? JSON.stringify({ workspace:snapshot.inventory.workspace, revision, action }) : undefined });
    const denied = !!action && [403,409,422].includes(result.status);
    if (denied) result = await fetch("/assets", options);
    if (!result.ok) throw Error();
    const next: View = await result.json();
    if (epoch !== generation || view.signal.aborted) return;
    if (action) {
      notice = denied ? `Refused ${action.kind} · check writer, grant, revision or size. No retry` : "Stored locally";
      if (!denied && submitted !== undefined && input.value === submitted) { input.value = ""; edit = undefined; }
      else if (!denied && action.kind === "replace" && edit) {
        edit.revision = next.inventory.assets.find(x => x.id === edit!.id)!.revision;
        notice = "Saved previous text · newer edits not saved";
      }
      if (!denied && next.inventory.assets.length > snapshot.inventory.assets.length) selected = next.inventory.assets[snapshot.inventory.assets.length]!.id;
    }
    const changed = !snapshot || next.inventory.revision !== snapshot.inventory.revision;
    if (changed) preview = undefined;
    snapshot = next;
    if (changed || action || document.querySelector("button:disabled")) render();
  } catch {
    if (view.signal.aborted || epoch !== generation) return;
    if (action) uncertain = { kind:action.kind, binding:action.binding };
    status.textContent = `Unreachable · ${uncertain ? `unconfirmed ${uncertain.kind}. ` : ""}Keep your draft and check the inventory before repeating any action.`;
    document.querySelectorAll("button").forEach(b => b.disabled = true);
  }
}
async function handle(key: string) {
  if (pending) return;
  const a = snapshot.inventory.assets.find(x => x.id === selected)!;
  const revision = snapshot.inventory.revision;
  if (key.startsWith("open-") || key.startsWith("pin-")) {
    selected = key.slice(key.indexOf("-")+1); preview = undefined; edit = undefined; render(); return;
  }
  if (key === "ack") { uncertain = undefined; notice = "Check the current inventory before retrying"; render(); return; }
  if ((key === "edit" || key === "reload") && "text" in a.body) {
    if (key === "edit" && input.value) { notice = "Save or clear your draft first"; render(); return; }
    edit = { id:a.id, revision:a.revision }; input.value = a.body.text; render(); input.focus(); return;
  }
  if (key === "cancel") { edit = undefined; input.value = ""; render(); return; }
  if (key === "replace" && (edit?.id !== a.id || edit.revision !== a.revision)) { render(); return; }
  if (key === "preview" || key === "dismiss") { preview = key === "preview" ? snapshot.controls.find(c => c.id === a.id)?.preview : undefined; render(); return; }
  const text = input.value;
  const action = key === "capture" ? {kind:key,text}
    : key === "replace" ? {kind:key,asset:edit?.id,text}
    : key === "pin" || key === "remove" ? {kind:"pin",asset:a.id,present:key === "pin"}
    : key === "accept" ? {kind:key,asset:a.id,preview}
    : {kind:key,binding:a.id};
  pending = true;
  try { await refresh(action, revision, ["capture","replace"].includes(key) ? text : undefined); }
  finally { pending = false; }
}
async function poll() {
  if (!pending) await refresh();
  if (!view.signal.aborted) setTimeout(poll, 600);
}
void poll();
