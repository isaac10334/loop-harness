# Loop Harness

Keep the repository public-safe. Do not commit provider payloads, private paths, credentials, databases or personal run history. Use disposable workspace fixtures. Never run an agent against the checkout serving that same agent.

Use Loop Kit public APIs, not sibling source imports. Prefer Rust for the service and Loop UI for the work surface. A trusted adapter is not a guest permission. Keep provider-specific types out of the shared protocol. Test denial, cancellation, restart and disposal alongside successful effects.

Inspect status, worktrees, open issues and PRs. Preserve other work. Branch from a refreshed base; use focused draft PRs. Run `cargo fmt --check`, `cargo test --locked` and `cargo clippy --locked --all-targets -- -D warnings`. Do not promote a build, publish, merge, or use paid providers without explicit permission.
