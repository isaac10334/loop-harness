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

## Keep a local workspace library

After building the UI, run `cargo run --locked -- --assets PRIVATE_DIRECTORY`. Choose a **new** directory outside existing checkouts; repeat the command with the same directory to reopen. This separate operator launch exposes only its own inventory, not chat or patch execution. Keep its URL and storage private. Never enter secrets: notes, imports and backups are plaintext.

1. Open the private URL in two trusted views. Capture a short note in one, open it in the other, then **Pin to desk**. A desk entry stores only the asset ID. Remove the pin or close a view: neither deletes the original. Browser drafts are local and unsaved.
2. Select **Source · notes**, authorize just that source and **Import sample**. This creates a document and a SHA-256 artifact for its original imported payload. The separate catalog source imports an inert repository descriptor. Neither adapter can open a real repository or network connection.
3. On the imported document, **Preview ownership**. Accepting the transfer lets the operator edit it and prevents the connector from refreshing it. Try another import to see the conflict. Archiving a local note or document makes it permanently read-only. Revoke the source to stop all its imports; previously copied data stays available offline.
4. Stop the service. `cargo run --locked -- --export-assets PRIVATE_DIRECTORY NEW_FILE` writes a versioned JSON backup. `cargo run --locked -- --restore-assets NEW_FILE NEW_DIRECTORY` validates the checksum, graph and schema and creates a new inventory without overwriting the old one. Open the new directory with `--assets`. Asset IDs, origin, revision, owner and pins survive; integrations require explicit reauthorization. Roll back by stopping the process and reopening the untouched original. Restored copies are independent; do not edit both expecting synchronization.

[The local host](src/assets.rs) owns each source grant in process memory. The adapters are fixed synthetic fixtures that need no real credentials, vault, account or managed service. New launches never restore grants. [SQLite and backup validation](src/assets/store.rs) enforce one live process per directory. Trust your local directory, backup and browser: the checksum detects accidental damage, not malicious changes. This is a bounded local exercise (24 assets including bindings, receipts and desk; 512 UTF-8 bytes per note). Run `cargo test --locked assets::` and `npm --prefix ui test` for cross-workspace denials, failed writes, two-view Chrome interactions and offline recovery.

## Review one isolated patch

After building the UI, use `cargo run --locked -- --review NEW_DIRECTORY` with Git on PATH. Pick a **new** directory under a private, trusted, local parent outside existing checkouts. The service creates an empty synthetic Git repository (`source`), a detached worktree (`sandbox`) and a redacted `receipts.jsonl` there. It never accepts an existing directory. This is a separate reviewer-only launch, **not** a chat capability. Its full URL authorizes the local reviewer; do not give it to agents. No remote, user repositories, paid providers or hidden reasoning are used.

1. Open the private URL. Choose **Preview freeze** on notes: compare the stricter deny rule with the live ask rule. Preview changes no decision and writes nothing. **Freeze project** and **Revoke grant** are real, one-way restrictions for that fixture.
2. **Deny** guide. Review the notes diff, base, grant and SHA-256. **Approve once** authorizes only that request for 120 seconds; it does not write. **Apply patch** creates `sandbox/notes.md` once, without overwriting. Inspect other action rules: merge, release, deployment and trusted code require distinct decisions and have no executor.
3. Stop the service. Read the JSON lines offline by correlation ID. Each digest covers the serialized Rust request including exact UTF-8 contents, target, base, actor, tool, policy version, attempt and random correlation. The log omits contents and paths. If a final receipt is missing or uncertain, inspect the worktree; no restart or retry reuses an approval. For rollback, return to the original `source` checkout, which remains unchanged. Start a new fixture to repeat.

[Host checks](src/review.rs) serialize approval, revocation and execution; [the adapter](src/review/worktree.rs) pins directory handles, rechecks detached HEAD and uses create-only writes for two fixed names. This is a single-owner fixture: don't allow other processes to edit its Git metadata or directory concurrently. No hostile local-user isolation, tamper-proof audit, identity service or cross-process filesystem transaction is claimed. Run `cargo test --locked review::` for direct-tool and drift tests, and `npm --prefix ui test` for the real browser and file checks.

## A task can wait without keeping an agent alive

A consumer needs a new capability. It saves a checkpoint, requests the capability upstream, and releases its worker. An isolated preview may use a substitute. The real task stays parked until the right reviewed change has merged and every required artifact is independently available. A merge, a tag, or a passing source build alone is insufficient.

[The first contract](src/lib.rs) tests this decision over verified facts. The caller must verify review, revision, artifact provenance and availability. The contract does not authenticate messages, persist a queue, or grant execution rights. The next step is to commit a wake request and a fenced attempt in one durable transaction, reconcile after restart, and recheck grants before continuing.

## Design direction

- A workspace owns tasks, versioned assets, approvals and run history. A desk arranges views over that state. Closing a view is not cancellation.
- Loop UI panels expose semantic controls and inspectable state changes. A trusted host owns effects. Use Rust and TypeScript through public contracts; keep the shell independent of React, Vite and Tailwind.
- An agent can propose a WebAssembly Component for a typed slot. Preview it with substitutes, inspect requested capabilities, pin it, fork it or revert it. Registry membership never grants access to data.
- Local operation does not require a managed account. Remote storage, execution and sharing are explicit choices.
