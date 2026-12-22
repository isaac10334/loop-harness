# Loop Harness

A local-first engineering workspace built around [Loop Kit](https://github.com/isaac10334/loop). The first goal is to run two agent sessions, review a change, and resume interrupted work without repeating a write. The longer-term goal is a programmable work surface shared across authorized machines.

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

SQLite stores prompts, replies and **acknowledged** drafts in plaintext in `local/chat.sqlite` by default. Do not enter secrets. A crash can lose unacknowledged keystrokes. To roll back, stop the service first, keep the database as a private backup and run the previous checkout. No migration of other applications or automatic downgrade occurs; unknown database formats are refused. A fresh `--db` starts empty.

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
