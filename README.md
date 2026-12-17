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

## Review one isolated patch

After building the UI, use `cargo run --locked -- --review NEW_DIRECTORY` with Git on PATH. Pick a **new** directory under a private, trusted, local parent outside existing checkouts. The service creates an empty synthetic Git repository (`source`), a detached worktree (`sandbox`) and a redacted `receipts.jsonl` there. It never accepts an existing directory. This is a separate reviewer-only launch, **not** a chat capability. Its full URL authorizes the local reviewer; do not give it to agents. No remote, user repositories, paid providers or hidden reasoning are used.

1. Open the private URL. Choose **Preview freeze** on notes: compare the stricter deny rule with the live ask rule. Preview changes no decision and writes nothing. **Freeze project** and **Revoke grant** are real, one-way restrictions for that fixture.
2. **Deny** guide. Review the notes diff, base, grant and SHA-256. **Approve once** authorizes only that request for 120 seconds; it does not write. **Apply patch** creates `sandbox/notes.md` once, without overwriting. Inspect other action rules: merge, release, deployment and trusted code require distinct decisions and have no executor.
3. Stop the service. Read the JSON lines offline by correlation ID. Each digest covers the serialized Rust request including exact UTF-8 contents, target, base, actor, tool, policy version, attempt and random correlation. The log omits contents and paths. If a final receipt is missing or uncertain, inspect the worktree; no restart or retry reuses an approval. For rollback, return to the original `source` checkout, which remains unchanged. Start a new fixture to repeat.

[Host checks](src/review.rs) serialize approval, revocation and execution; [the adapter](src/review/worktree.rs) pins directory handles, rechecks detached HEAD and uses create-only writes for two fixed names. This is a single-owner fixture: don't allow other processes to edit its Git metadata or directory concurrently. No hostile local-user isolation, tamper-proof audit, identity service or cross-process filesystem transaction is claimed. Run `cargo test --locked review::` for direct-tool and drift tests, and `npm --prefix ui test` for the real browser and file checks.

## Run a local workday

With the UI built and Git on PATH, run `cargo run --locked -- --board PRIVATE_DIRECTORY`. Choose a new directory outside checkouts on the first run. The same command reopens this board. The URL grants **operator** access (including patch decisions); give it only to trusted reviewers. The planner and coder are deterministic local workers, not live models or external autonomous agents. The planner streams text. The coder invokes the host's isolated Git and patch tools. Neither gets the operator URL.

1. Enter a short title, **Capture plan**, choose **Ready**, then **Claim & start**. Enter a second title and **Delegate patch**. Select the new item, claim it and watch both tasks. **Send note** records an acknowledged message without changing scope. **Cancel** stops only the selected attempt. A separate capture can wait on an earlier task reaching review.
2. Close and reopen the view while a worker runs. Stop and restart the process and open the **new** URL. An interrupted stream retains its last committed output. **New attempt** always uses a new repository and detached worktree. Repeated claims, stale revisions and old attempts are refused.
3. For the coder, **Preview freeze**, **Deny**, then start a new attempt. Inspect the diff, base, request and rule. **Approve once** does not write. **Apply patch** invokes the same policy and create-only adapter as isolated review. Check the receipt, then **Submit for review**. For each action you still need another tool for, enter the reason and choose **Log fallback**.

[The ledger](src/board/store.rs) uses one exclusive SQLite owner. Each event saves its after-image; stream ticks advance the cursor independently of task revisions. A durable intent precedes each patch. After a crash, matching base, checkout link and exact bytes are reported as observed evidence, **not proof of who wrote them**. Missing, changed or uncertain effects stay fenced. Inspect `run-ID-ATTEMPT/receipts.jsonl` and `sandbox` manually; no write is replayed. Stop the service to inspect `board.sqlite` offline (`SELECT seq,task,attempt,message,snapshot FROM event ORDER BY seq`). For rollback keep the directory offline, switch back to the previous build and use the unchanged `source` repositories.

Limits: one trusted local operator, 12 tasks per board, one active attempt per role (a pending coding claim expires after five minutes; approval starts a separate 120-second deadline), one child per plan, one reviewed file per coding attempt. Titles and notes are plaintext (160 UTF-8 bytes each); don't enter secrets. The input is a native trusted adapter, not a saved draft. Keep the whole private directory intact. No malicious local editor isolation, external provider or general command execution. `cargo test --locked board::` exits a real test subprocess after file sync and before the terminal receipt. `npm --prefix ui test` races claims over HTTP and exercises Chromium, including detachment and service interruption.

## A task can wait without keeping an agent alive

A consumer needs a new capability. It saves a checkpoint, requests the capability upstream, and releases its worker. An isolated preview may use a substitute. The real task stays parked until the right reviewed change has merged and every required artifact is independently available. A merge, a tag, or a passing source build alone is insufficient.

### Try a missed release in the local board

1. Start a new board as above. Capture a plan, mark it ready, claim it and let the stream finish. **Check palette dependency** looks for a missing JSON palette in the consumer worktree. The service saves the failed check, owner, exact package version, continuation and wake key **before** constructing a second Git repository. The planner can now take other work.
2. **Approve preview only** checks substitute data in memory. **Simulate review**, **Simulate merge**, then **Try wrong source**. The task still waits. Restart the service and inspect the missing conditions. **Simulate release** supplies the matching offline receipt; use **Recheck evidence** after changes. Out-of-order and repeated facts cannot create a second continuation.
3. **Grant read & run once** explicitly authorizes the local contrast check on the pinned bytes. Inspect the result and the decision trail. No preview bytes are installed or passed to this check. Only a passing check can be submitted for review, which unblocks dependent work without granting another run. Rechecks and restart detect changes to the consumer link and HEAD pinned at claim; restore the original checkout before continuing. Plans from older builds without a claim-time pin require a fresh plan for this exercise. Stop and inspect `SELECT wake,task,consumed FROM outbox` in the private database. A crash after consumption leaves a failed attempt, not an automatic retry.

[The pure gate](src/lib.rs) still trusts its resolver. [The local exercise](src/board/dependency.rs) uses **simulated** review, integration and availability receipts scoped to a generated request. It constructs real disposable Git history, verifies ancestry at creation and rechecks the SHA-256 of the inert JSON candidate when reconciling and running. The fixture uses a linear integration witness, not an actual merge. There is no package publication, production consumer, registry authentication, arbitrary program execution or real webhook. The only consumer is a fixed local Rust check of ink contrast against white.

[SQLite](src/board/store.rs) persists facts before reconciliation. Restart and explicit rechecks rebuild readiness, committing the queue row and state transition together. No parked agent, timer or external subscription waits on the release. If setup fails, inspect the directory and use a new plan. Back up an offline v1 board **before** opening it: v2 adds fact and outbox tables transactionally. For rollback, stop the service and reopen the untouched v1 backup with the previous build, never downgrade an active database.

## Design direction

- A workspace owns tasks, versioned assets, approvals and run history. A desk arranges views over that state. Closing a view is not cancellation.
- Loop UI panels expose semantic controls and inspectable state changes. A trusted host owns effects. Use Rust and TypeScript through public contracts; keep the shell independent of React, Vite and Tailwind.
- An agent can propose a WebAssembly Component for a typed slot. Preview it with substitutes, inspect requested capabilities, pin it, fork it or revert it. Registry membership never grants access to data.
- Local operation does not require a managed account. Remote storage, execution and sharing are explicit choices.
