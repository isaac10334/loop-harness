# Loop Harness

[Product vision](VISION.md) · [Harness interaction spec](specs/harness.md) · [Offline prototype](design/index.html) · [Task workspace](design/orbit/CONSOLE.md) · [Design guide](design/README.md)

A local-first engineering workspace built around [Loop Kit](https://github.com/isaac10334/loop). The first goal is to run two agent sessions, review a change, and resume interrupted work without repeating a write. The longer-term goal is a programmable work surface shared across authorized machines.

**Try the prototype.** With Node 24.2+ and npm, run `npm --prefix design ci --ignore-scripts` and `npm --prefix design run dev`. Open [Studio](http://127.0.0.1:4173/) to arrange Orbit and lab instruments beside a prompt. This [design workspace](design/README.md) uses local fixtures and runs independently of the Rust service.

**Try the local conversation.** This is a deterministic, read-only chat fixture, not a model or a delegated agent. It counts words, streams a reply and keeps a private draft. No account, external API, tools or model downloads. The Rust service listens only on IPv4 loopback.

### Start from a clean checkout

With current stable Rust, a C compiler for bundled SQLite, Node 24 and npm:

```sh
npm --prefix ui ci --ignore-scripts && npm --prefix ui start
```

Open the **complete private URL** from the terminal in a trusted browser. Its fragment is a bearer secret for this process: don't share it, screenshots of the address bar, history or terminal output. Use a private profile. The terminal and browser are trusted, not sandboxed. On subsequent runs without UI changes, `cargo run --locked` suffices. Use `cargo run --locked -- --db PATH` for a disposable database (choose a new file in an existing private directory).

1. Type `/count red green blue` and press Ctrl/⌘ + Enter. Select text while it streams. Choose **Stop**. The partial response stays cancelled.
2. Send `/help`, type a new draft and wait for **Saved**. Close the tab and reopen the same URL. The run belongs to the service.
3. Press Ctrl+C in the terminal during a reply. Restart, open the **new** URL and inspect the interrupted reply and your draft. No turn is automatically retried. A second process can't own the same conversation. If two views edit concurrently, copy unsaved text before reopening a stale view.

SQLite stores prompts, replies, briefs and **acknowledged** drafts in plaintext. Do not enter secrets. A crash can lose unacknowledged keystrokes. Development builds default to `local/chat.sqlite`. **Before opening older conversations**, stop the service and back up both the primary file and its `.second` sibling. The v1 or v2 upgrade to v3 is transactional per file, not across the pair: even a failed startup can upgrade one file. Roll back with the previous build and untouched backups, not the upgraded files. Unknown formats are refused.

### Take the desk outside the checkout

After `npm --prefix ui ci --ignore-scripts`, run `npm --prefix ui run package`. Copy `target/release/loop-harness` (`.exe` on Windows) to a trusted directory outside your project. This build embeds the browser client and requires `--db PATH` in a private directory. A fresh path starts empty. The packaged executable needs no checkout or Node at runtime. Stop before replacing it.

### Inspect a run without steering it

Send a message and open **Session diagnostics**. The top section reports the actual local worker, turn ID, committed reply length and last update time. **Disconnect observer** closes only the WebSocket. The worker can keep going: until you **Reconnect observer**, its current status is unknown. An interrupted worker after restart needs manual review, not automatic resubmission. Closing the dialog disconnects it. The observer shows the six most recent socket sessions across views, with restart detection time when no close was recorded.

The observer follows only the selected conversation. It does not receive model usage, billing or compaction records. **Load long run** adds a separate synthetic sample to this conversation. Its first three records have high cumulative input but zero compactions. Record two compactions to inspect the separate context windows, retained checkpoint when known, missing counters and per-task estimates. **Replay same events** does not add to totals. These are illustrative rates, never a bill. Stop and reopen with the same `--db` to check the receipts.

[The observer](src/observer.rs) requires same-origin loopback and authenticates its first frame before returning data. It can request only fixed sample prefixes. [Its report](src/chat/diagnostics.rs) omits prompts, reply text, drafts and credentials. WebSocket loss or six seconds without a fresh observation makes the panel show unknown; no automatic reconnect or worker retry. `npm --prefix ui test` exercises actual socket loss, manual replay, worker interruption and restart.

### Opt-in local model and workspace inspection

Default startup stays offline. Select one trusted, already-running model on IPv4 loopback. The operator owns the server: verify the listener and keep it under your control until Harness exits. Harness never launches a model or downloads weights.

- For RustingStrata, set `LH_BACKEND=rustingstrata`, `LH_STRATA_PORT` and `LH_MODEL` to the installed model alias. Require authentication on the server and supply its matching `LH_BEARER` privately to Harness. Send streams `/v1/chat/completions`; the reply needs a stop reason and a terminal marker. Truncated responses are interrupted.
- For Ollama, set `LH_OLLAMA_PORT` and `LH_MODEL`. The `/api/generate` adapter accepts an optional `LH_BEARER`.

Supply credentials only to the service, never through browser settings or build scripts. No proxy, redirects or automatic credential discovery. Start with a fresh private `--db` outside the workspace. Open chat 2 in a second tab. Each chat has its own Stop, history, brief and draft (second database suffix `.second`). Replies over 4096 bytes, invalid streams and timeouts interrupt rather than retry.

**Edit what the model sees.** Open the work brief beside the conversation. Enter a task intent and paste only reviewed context. Save or discard edits before sending. Saving does not run a model or change earlier turns. Send transmits the saved brief plus the message as one prompt, not the transcript, folder or inspection results. The transcript shows that exact prompt. Clear the fields and save to stop including them. Fold the brief with the header button or Escape; compact desks start folded.

**Read the outcome.** Connected means the local service answered, not that a provider is healthy. The brief shows the next decision and the latest turn’s reported RustingStrata input and output tokens, including cached input when supplied. Missing counters are unavailable, not zero; no cost is inferred. These are separate from the diagnostics sample. After a lost response, copy unsaved edits and reopen to reconcile before acting. A restart requires the new private URL.

Optionally set `LH_LOOP` to the absolute path of a trusted native Loop 0.3.0 executable and `LH_WORKSPACE` to a disposable, stable directory you control. Keep both outside the checkout and don't swap paths while running. With an empty draft choose **List tasks…** and inspect the exact arguments before approving. The host checks the version and selected root, runs only `loop task list --root <root> --json` without a shell, and stores the result locally in plaintext (4096-byte limit). Restart never resubmits. No model can request a tool. Clear the variables to return to offline mode.

For fixture verification set `TEST_LOOP_BIN` to the trusted absolute Loop binary before `npm --prefix ui test` to include CLI coverage. **Separate live smoke**, only with your approved local endpoint and installed model, from the repo root after `npm --prefix ui test` (replace port/model as needed):

```sh
node ui/live.mjs 11434 llama3.2
```

This sends one fixed prompt, checks for a completed nonempty reply, leaves a temporary transcript and never invokes the CLI. A protocol fixture is not evidence of live inference.

### How it works and what to verify

- [Chat storage](src/chat.rs) commits send and draft clearing atomically. Edits and cancellation use an expected conversation revision; a stop also identifies the exact turn. Stream ticks cannot revive a cancelled turn. One local owner, one conversation, one active turn.
- [The browser adapter](ui/chat.ts) consumes the pinned public Loop UI frame/event contract and [Loop host scope](ui/surface.ts). Transcript windows are eight turns; the textarea is a trusted native IME adapter and text nodes are retained during streaming. A view aborts polling on disposal. Authority is enforced by [the service](src/main.rs), not by the frame. This is a trusted local preview, not a remote access or multi-user protocol.
- Run `cargo fmt --check`, `cargo test --locked`, `cargo clippy --locked --all-targets -- -D warnings` and `cargo build --locked --release`. To typecheck, bundle and exercise the real local service in Chrome, run `npm --prefix ui test` (set `CHROMIUM` to another Chromium executable if needed). It uses temporary data, a fresh browser, 10,000 synthetic messages, real keyboard and composition input, selection, scrolling, the accessibility tree, denial, process restart and disposal. This is not a human screen-reader trial. `npm --prefix ui ls --all` shows the locked renderer/tooling graph.

## A task can wait without keeping an agent alive

A consumer needs a new capability. It saves a checkpoint, requests the capability upstream, and releases its worker. An isolated preview may use a substitute. The real task stays parked until the right reviewed change has merged and every required artifact is independently available. A merge, a tag, or a passing source build alone is insufficient.

[The first contract](src/lib.rs) tests this decision over verified facts. The caller must verify review, revision, artifact provenance and availability. The contract does not authenticate messages, persist a queue, or grant execution rights. The next step is to commit a wake request and a fenced attempt in one durable transaction, reconcile after restart, and recheck grants before continuing.

## Design direction

- A workspace owns tasks, versioned assets, approvals and run history. A desk arranges views over that state. Closing a view is not cancellation.
- Loop UI panels expose semantic controls and inspectable state changes. A trusted host owns effects. Use Rust and TypeScript through public contracts; keep the shell independent of React, Vite and Tailwind.
- An agent can propose a WebAssembly Component for a typed slot. Preview it with substitutes, inspect requested capabilities, pin it, fork it or revert it. Registry membership never grants access to data.
- Local operation does not require a managed account. Remote storage, execution and sharing are explicit choices.
