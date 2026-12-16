# Loop Harness

A local-first engineering workspace built around [Loop Kit](https://github.com/isaac10334/loop). The first goal is to run two agent sessions, review a change, and resume interrupted work without repeating a write. The longer-term goal is a programmable work surface shared across authorized machines.

**Status: initial design and executable contract, not a usable agent application.** Run `cargo test --locked` with stable Rust to exercise the dependency gate. There is no server, account, network access or background worker here yet.

## A task can wait without keeping an agent alive

A consumer needs a new capability. It saves a checkpoint, requests the capability upstream, and releases its worker. An isolated preview may use a substitute. The real task stays parked until the right reviewed change has merged and every required artifact is independently available. A merge, a tag, or a passing source build alone is insufficient.

[The first contract](src/lib.rs) tests this decision over verified facts. The caller must verify review, revision, artifact provenance and availability. The contract does not authenticate messages, persist a queue, or grant execution rights. The next step is to commit a wake request and a fenced attempt in one durable transaction, reconcile after restart, and recheck grants before continuing.

## Design direction

- A workspace owns tasks, versioned assets, approvals and run history. A desk arranges views over that state. Closing a view is not cancellation.
- Loop UI panels expose semantic controls and inspectable state changes. A trusted host owns effects. Use Rust and TypeScript through public contracts; keep the shell independent of React, Vite and Tailwind.
- An agent can propose a WebAssembly Component for a typed slot. Preview it with substitutes, inspect requested capabilities, pin it, fork it or revert it. Registry membership never grants access to data.
- Local operation does not require a managed account. Remote storage, execution and sharing are explicit choices.
