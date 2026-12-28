import { h, type UiNode } from "@loop-kit/ui";
import { surface } from "./surface";

type Usage = { cached:number; uncached:number; output:number };
type Lane = { provider:string; agent:string; task:string; usage:Usage|null; window:[number,number]|null; finished:boolean };
type Sample = {
  through:number; known:Usage; missing:number; lanes:Record<string,Lane>;
  timeline:{ seq:number; agent:string; before:number; after:number; checkpoint:number|null }[];
  tasks:Record<string,{complete:boolean; estimate_micros:number|null}>;
};
type Report = {
  captured_ms:number;
  progress:{ turn:number; status:string; characters:number; observed:number|null }|null;
  connections:{ id:number; opened:number; closed:number|null; reason:string|null }[];
  sample:Sample;
};
const n = (value:number) => value.toLocaleString("en-US");
const when = (value:number|null) => value === null ? "time unavailable" : new Date(value*1000).toISOString().replace("T"," ").replace(".000Z"," UTC");
const text = (key:string, text:string) => h("text",{key,text});
const button = (key:string,label:string,disabled=false) => h("button",{key,label,text:label,disabled});
function totals({cached,uncached,output}:Usage) {
  const input = cached+uncached;
  const rate = input > 0 ? `${(100*cached/input).toFixed(1)}%` : "unavailable";
  return `${n(input)} input (${n(cached)} cached + ${n(uncached)} uncached) · ${n(output)} output\nCache hits: ${n(cached)} / ${n(input)} input tokens · ${rate}`;
}
function sampleRows(sample:Sample) {
  if (!sample.through) return [text("empty-sample","No example loaded. The synthetic run is separate from your local conversation.")];
  return [
    text("totals",`Known cumulative · ${totals(sample.known)}\n${sample.missing} missing usage report · totals are partial`),
    ...Object.entries(sample.lanes).map(([key,lane]) => {
      const context = lane.window ? `${n(lane.window[0])} / ${n(lane.window[1])} (${(100*lane.window[0]/lane.window[1]).toFixed(1)}%)` : "unavailable";
      return text(`lane-${key}`,`${lane.provider} · ${lane.agent} · ${lane.task} · ${lane.finished ? "complete" : "active"}\n${lane.usage ? totals(lane.usage) : "Usage unavailable"}\nContext: ${context}`);
    }),
    text("heading-cost","Cost per completed task"),
    ...Object.entries(sample.tasks).map(([name,task]) => text(`task-${name}`,`${name} · ${!task.complete ? "pending" : task.estimate_micros === null ? "estimate unavailable" : `estimated $${(task.estimate_micros/1e6).toFixed(2)}`} · billed usage unavailable`)),
    text("rates","Sample rates per million tokens: $1 cached, $2 uncached, $5 output. Child work is counted once."),
    text("heading-events",`Recorded compactions · ${sample.timeline.length}`),
    ...sample.timeline.map(r => text(`receipt-${r.seq}`,`Event ${r.seq} · ${r.agent} · ${n(r.before)} → ${n(r.after)} · ${r.checkpoint === null ? "checkpoint unavailable" : `retained checkpoint ${r.checkpoint}`}`)),
  ];
}

export function diagnostics(token:string, second:boolean) {
  const dialog = document.querySelector<HTMLDialogElement>("#diagnostics")!;
  const body = document.getElementById("report")!;
  const view = surface(event => {
    if (event.key === "reconnect") connect();
    else if (event.key === "detach") close();
    else if (event.key === "sample" && socket?.readyState === WebSocket.OPEN && report && !waiting) {
      const through = report.sample.through;
      waiting = through === 0 ? 3 : through === 3 ? 4 : 9;
      socket.send(`sample:${waiting}`);
      render();
    }
  });
  let report:Report|undefined;
  let socket:WebSocket|undefined;
  let session = 0;
  let lastSeen = 0;
  let waiting:number|undefined;
  let timer:number|undefined;
  let connected = false;
  let reconnect = false;
  let outcome = "";

  function render() {
    if (view.signal.aborted) return;
    const p = report?.progress;
    const progress = p ? `Turn ${p.turn} · ${p.characters} reply characters · ${when(p.observed)}` : "No turn confirmed";
    const worker = p?.status === "interrupted" ? "Interrupted · review the partial reply before manually starting a new turn."
      : p?.status === "streaming" ? "Running · local reply in progress"
      : p ? `Idle · last turn ${p.status}` : "Idle · no turns";
    const health = connected ? `${reconnect ? "Reconnected" : "Connected"} · WebSocket ${session}\n${worker}`
      : `${socket ? "Connecting" : "Disconnected"} · worker unknown. ${socket ? "Awaiting confirmation." : "Reconnect manually. If the service restarted, use its new private URL."}`;
    const rows:UiNode[] = [text("health",health),
      text("progress",`Last confirmed progress: ${progress}`),
      text("actual","Observer · no token, capacity, billing or compaction feed."),
      socket ? button("detach","Disconnect observer") : button("reconnect","Reconnect observer")];
    if (report) {
      rows.push(text("connections",report.connections.map(c => `Socket ${c.id} · opened ${when(c.opened)}${c.closed ? ` · ${c.reason} ${when(c.closed)}` : ""}`).join("\n")),
        text("heading-example","Synthetic run · sample data only"),
        ...sampleRows(report.sample),
        text("outcome",outcome),
        button("sample", ({0:"Load long run",3:"Record first compaction",4:"Record second & finish",9:"Replay same events"} as Record<number,string>)[report.sample.through]!, !connected || !!waiting));
    }
    const frame = view.render(h("column",{key:"report"},rows));
    const keep = new Set(frame.children!.map(node => node.key));
    for (const child of Array.from(body.children)) if (!keep.has(child.id)) child.remove();
    for (const [index,node] of frame.children!.entries()) {
      let el = document.getElementById(node.key);
      if (!el) {
        el = document.createElement(node.type === "button" ? "button" : node.key.startsWith("heading-") ? "h2" : "p");
        el.id = node.key;
        if (node.key === "health") el.setAttribute("role","status");
        if (node.type === "button") el.onclick = () => void view.emit(node.key);
        body.insertBefore(el,body.children[index] ?? null);
      }
      if (el.textContent !== node.text) el.textContent = node.text!;
      if (node.key === "health") el.dataset.alert = String(!connected || p?.status === "interrupted");
      if (el instanceof HTMLButtonElement) el.disabled = !!node.disabled;
    }
  }
  function close() {
    clearTimeout(timer);
    const old = socket;
    socket = undefined; connected = false;
    if (waiting) outcome = "Sample update unconfirmed. Check recorded events before proceeding.";
    waiting = undefined;
    old?.close();
    render();
  }
  function watch(age = 0) {
    clearTimeout(timer);
    timer = window.setTimeout(close,6000-age);
  }
  function connect() {
    if (socket || view.signal.aborted) return;
    reconnect = !!lastSeen;
    const ws = new WebSocket(`ws://${location.host}/observe${second ? '?room=2' : ''}`);
    socket = ws;
    watch(); render();
    ws.onopen = () => { if (socket === ws) ws.send(`Bearer ${token}`); };
    ws.onmessage = e => {
      if (socket !== ws || view.signal.aborted) return;
      const [id,ack,snapshot]:[number,number|null,Report] = JSON.parse(e.data);
      // Same-host clock: buffered reports must not reset a full freshness window.
      const age = Date.now() - snapshot.captured_ms;
      if (!Number.isFinite(age) || age < -1000 || age >= 6000) { close(); return; }
      if (ack !== null && ack === waiting) {
        outcome = report?.sample.through === ack ? "Replay confirmed · no new usage" : `Sample confirmed through event ${ack}`;
        waiting = undefined;
      }
      session = id; connected = true; report = snapshot; lastSeen = Date.now();
      watch(Math.max(0,age)); render();
    };
    ws.onclose = () => { if (socket === ws) close(); };
  }
  document.getElementById("show-diagnostics")!.onclick = () => { dialog.showModal(); connect(); };
  document.getElementById("hide")!.onclick = () => dialog.close();
  dialog.onclose = close;
  view.signal.addEventListener("abort",close,{once:true});
}
