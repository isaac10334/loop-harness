import { h } from "@loop-kit/ui";
import { surface } from "./surface";

export type Brief = { intent: string; context: string };
const same = (a: Brief, b: Brief) => a.intent === b.intent && a.context === b.context;

export function brief(save: (value: Brief) => void, changed: () => void) {
  const root = document.getElementById("brief-controls")!;
  const note = document.createElement("p");
  note.className = note.id = "brief-note";
  const intent = document.createElement("input");
  const context = document.createElement("textarea");
  intent.maxLength = 160;
  context.maxLength = 1024;
  context.rows = 4;
  const status = document.createElement("p");
  status.className = "brief-status";
  status.setAttribute("role", "status");
  const actions = document.createElement("div");
  actions.className = "brief-actions";

  let saved: Brief = { intent: "", context: "" };
  let pending: Brief | undefined;
  let composing = false;
  let busy = false;
  let failed = false;
  let conflict = false;
  let wasDirty = false;
  const draft = (): Brief => ({ intent: intent.value, context: context.value });
  const unsavedBrief = (value: Brief) => composing || !!pending || !same(value, saved);
  const dirty = () => unsavedBrief(draft());

  const view = surface(event => {
    if (event.type === "change") {
      // A newer native edit can already be visible when the Kit accepts this one.
      update();
      return;
    }
    if (composing || failed) return;
    if (event.key === "brief-save" && !busy && !pending && !conflict && dirty()) {
      pending = draft();
      update();
      save(pending);
    } else if (event.key === "brief-discard" && !pending) {
      conflict = false;
      update(saved);
      intent.focus();
    } else if (event.key === "brief-clear") {
      update({ intent: intent.value, context: "" });
      context.focus();
    }
  });
  const { signal } = view;

  function field(control: HTMLInputElement | HTMLTextAreaElement, key: string) {
    const label = document.createElement("label");
    label.className = "brief-field";
    label.append(document.createTextNode(""), control);
    control.id = control.name = key;
    control.autocomplete = "off";
    control.setAttribute("aria-describedby", note.id);
    control.addEventListener("compositionstart", () => { composing = true; update(); }, { signal });
    control.addEventListener("compositionend", () => {
      composing = false;
      void view.emit(key, control.value);
    }, { signal });
    control.addEventListener("input", () => {
      if (!composing) void view.emit(key, control.value);
    }, { signal });
    return label;
  }
  root.replaceChildren(note, field(intent, "brief-intent"), field(context, "brief-context"), status, actions);
  const buttons = new Map<string, HTMLButtonElement>();
  for (const key of ["brief-save", "brief-discard", "brief-clear"]) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = key;
    el.addEventListener("click", () => void view.emit(key), { signal });
    buttons.set(key, el);
    actions.append(el);
  }

  function paint(value: Brief) {
    const unsaved = unsavedBrief(value);
    const message = failed ? "Brief unconfirmed. Copy your edits before reopening."
      : conflict ? "Brief changed elsewhere. Copy your edits, then discard to see the saved brief."
      : pending && same(value, pending) ? "Saving brief…"
      : unsaved ? "Unsaved changes" : "Brief saved";
    const button = (key: string, label: string, disabled: boolean) =>
      h("button", { key, label, text: label, disabled: failed || composing || disabled });
    const frame = view.render(h("column", { key: "brief" }, [
      h("text", { key: note.id, text: "Each new message includes the saved task intent and reviewed context. No files or chat history are added automatically." }),
      h("input", { key: intent.id, label: "Task intent", value: value.intent }),
      h("input", { key: context.id, label: "Reviewed context", value: value.context }),
      h("text", { key: "brief-status", text: message }),
      button("brief-save", "Save brief", busy || !!pending || conflict || !unsaved),
      button("brief-discard", "Discard changes", !!pending || !unsaved),
      button("brief-clear", "Clear context", !value.context),
    ]));
    for (const node of frame.children!) {
      if (node.type === "input") {
        const control = node.key === intent.id ? intent : context;
        const label = control.parentElement!.firstChild!;
        if (label.textContent !== node.label) label.textContent = node.label!;
        if (!composing && control.value !== node.value) control.value = String(node.value);
      } else {
        const el = node.type === "button" ? buttons.get(node.key)! : node.key === note.id ? note : status;
        if (el.textContent !== node.text) el.textContent = node.text!;
        if (el instanceof HTMLButtonElement) el.disabled = !!node.disabled;
      }
    }
    status.dataset.dirty = String(unsaved);
  }

  function update(value = draft()) {
    if (signal.aborted) return;
    if (same(value, saved) && !composing) conflict = false;
    paint(value);
    if (wasDirty !== dirty()) {
      wasDirty = dirty();
      // Let the parent install the acknowledged page before it renders again.
      queueMicrotask(() => { if (!signal.aborted) changed(); });
    }
  }

  return {
    dirty,
    render(value: Brief, isBusy: boolean, hasFailed: boolean) {
      if (signal.aborted) return;
      busy = isBusy;
      failed = hasFailed;
      const keep = dirty();
      if (!pending && !same(value, saved)) {
        conflict = keep && !same(value, draft());
        saved = { ...value };
      }
      paint(keep ? draft() : saved);
      wasDirty = dirty();
    },
    acknowledge(value: Brief) {
      if (!pending || !same(value, pending)) return;
      saved = pending;
      pending = undefined;
      update();
    },
  };
}
