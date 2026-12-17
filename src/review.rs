//! Offline policy fixture. The only execution adapter can add one fixed file
//! per project in a fresh detached Git worktree. No arbitrary Git commands.
mod patch;
#[cfg(test)]
mod tests;
pub(crate) mod worktree;
pub(crate) use patch::{Outcome, Patch, Proposal};

use axum::{Json, Router, extract::State, http::StatusCode, routing::get};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::VecDeque,
    fs::File,
    io::{self, Write},
    path::Path,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use worktree::Worktree;

const TTL: Duration = Duration::from_secs(120);

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
struct Request {
    correlation: String,
    project: String,
    actor: String,
    tool: String,
    target: String,
    base: String,
    contents: String,
    attempt: u32,
    policy: u32,
}

impl Request {
    fn digest(&self) -> String {
        let bytes = serde_json::to_vec(self).expect("fixed fields are JSON-safe");
        Sha256::digest(bytes)
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect()
    }
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase", deny_unknown_fields)]
enum Command {
    Deny { digest: String },
    Approve { digest: String },
    Freeze { digest: String },
    Revoke { digest: String },
    Execute { request: Request },
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
enum Stage {
    Pending,
    Denied,
    Approved,
    Rejected,
    Uncertain,
    Applied,
}

#[derive(Clone, Serialize)]
struct Item {
    request: Request,
    digest: String,
    stage: Stage,
    #[serde(skip)]
    deadline: Option<Instant>,
    frozen: bool,
    granted: bool,
}

impl Item {
    fn new(project: &str, base: &str, contents: &str) -> io::Result<Self> {
        let mut random = [0; 16];
        getrandom::fill(&mut random).map_err(|_| io::Error::other("missing entropy"))?;
        let request = Request {
            correlation: format!("{:032x}", u128::from_be_bytes(random)),
            project: project.into(),
            actor: "local-writer".into(),
            tool: "add-file".into(),
            target: format!("{project}.md"),
            base: base.into(),
            contents: contents.into(),
            attempt: 1,
            policy: 1,
        };
        Ok(Self {
            digest: request.digest(),
            request,
            stage: Stage::Pending,
            deadline: None,
            frozen: false,
            granted: true,
        })
    }

    fn decision(&self, action: &str, freeze: bool) -> Rule {
        match action {
            "inspect" => Rule::Metadata,
            "add-file" if !self.granted => Rule::Revoked,
            "add-file" if self.frozen || freeze => Rule::Frozen,
            "add-file" => Rule::ReviewPatch,
            "merge" | "release" | "deploy" | "trusted-code" => Rule::SeparateApproval,
            _ => Rule::Unknown,
        }
    }

    fn rule(&self, action: &str, freeze: bool) -> &'static str {
        match self.decision(action, freeze) {
            Rule::Metadata => "allow: this project's review metadata only",
            Rule::Revoked => "deny: grant revoked",
            Rule::Frozen => "deny: project frozen (policy v2)",
            Rule::ReviewPatch => "ask: review one create-only patch (policy v1)",
            Rule::SeparateApproval => "ask: separate approval required; no executor",
            Rule::Unknown => "deny: no rule",
        }
    }
}

#[derive(PartialEq)]
enum Rule {
    Metadata,
    Revoked,
    Frozen,
    ReviewPatch,
    SeparateApproval,
    Unknown,
}

#[derive(Clone, Serialize)]
struct Receipt {
    correlation: String,
    digest: String,
    project: String,
    event: &'static str,
}

#[derive(Serialize)]
struct Projection {
    #[serde(flatten)]
    item: Item,
    rule: &'static str,
    preview: &'static str,
    inspection: &'static str,
    restricted: Vec<(&'static str, &'static str)>,
}

#[derive(Serialize)]
struct Snapshot {
    items: Vec<Projection>,
    trace: VecDeque<Receipt>,
    ttl: u64,
    fenced: bool,
}

struct Review {
    worktree: Worktree,
    items: Vec<Item>,
    log: File,
    trace: VecDeque<Receipt>,
    failed: bool,
    now: Box<dyn Fn() -> Instant + Send>,
    sync: fn(&File, &str) -> io::Result<()>,
}

impl Review {
    fn create(root: &Path) -> io::Result<Self> {
        let worktree = Worktree::create(root)?;
        let items = vec![
            Item::new("guide", &worktree.base, "# Draft guide\n")?,
            Item::new("notes", &worktree.base, "# Review notes\n")?,
        ];
        Self::initialize(root, worktree, items)
    }

    fn initialize(root: &Path, worktree: Worktree, items: Vec<Item>) -> io::Result<Self> {
        let mut review = Self {
            worktree,
            items,
            log: File::create_new(root.join("receipts.jsonl"))?,
            trace: VecDeque::new(),
            failed: false,
            now: Box::new(Instant::now),
            sync: |file, _| file.sync_all(),
        };
        for index in 0..review.items.len() {
            review.record(index, "request: local-writer proposed add-file")?;
        }
        Ok(review)
    }

    fn record(&mut self, index: usize, event: &'static str) -> io::Result<()> {
        // Only server-owned identifiers and static summaries reach disk, even
        // for forged HTTP requests. A failed journal fences all further writes.
        self.failed = true;
        let item = &self.items[index];
        let entry = Receipt {
            correlation: item.request.correlation.clone(),
            digest: item.digest.clone(),
            project: item.request.project.clone(),
            event,
        };
        serde_json::to_writer(&mut self.log, &entry)?;
        self.log.write_all(b"\n")?;
        (self.sync)(&self.log, event)?;
        self.trace.push_back(entry);
        if self.trace.len() > 16 {
            self.trace.pop_front();
        }
        self.failed = false;
        Ok(())
    }

    fn snapshot(&self) -> Snapshot {
        Snapshot {
            items: self
                .items
                .iter()
                .map(|item| Projection {
                    item: item.clone(),
                    rule: item.rule("add-file", false),
                    preview: item.rule("add-file", true),
                    inspection: item.rule("inspect", false),
                    restricted: ["merge", "release", "deploy", "trusted-code"]
                        .into_iter()
                        .map(|a| (a, item.rule(a, false)))
                        .collect(),
                })
                .collect(),
            trace: self.trace.clone(),
            ttl: TTL.as_secs(),
            fenced: self.failed,
        }
    }

    fn apply(&mut self, command: Command) -> Result<(), StatusCode> {
        if self.failed {
            return Err(StatusCode::SERVICE_UNAVAILABLE);
        }
        let index = self
            .items
            .iter()
            .position(|item| match &command {
                Command::Execute { request } => request.correlation == item.request.correlation,
                Command::Deny { digest }
                | Command::Approve { digest }
                | Command::Freeze { digest }
                | Command::Revoke { digest } => digest == &item.digest,
            })
            .ok_or(StatusCode::FORBIDDEN)?;
        let mut item = self.items[index].clone();
        let event = match command {
            Command::Deny { .. } if item.stage == Stage::Pending => {
                item.stage = Stage::Denied;
                "decision: reviewer denied; no effect"
            }
            Command::Approve { .. }
                if item.stage == Stage::Pending
                    && item.decision(&item.request.tool, false) == Rule::ReviewPatch =>
            {
                item.stage = Stage::Approved;
                item.deadline = Some(Instant::now() + TTL);
                "decision: reviewer approved this digest once"
            }
            Command::Revoke { .. } if item.granted => {
                item.granted = false;
                "decision: grant revoked"
            }
            Command::Freeze { .. } if !item.frozen => {
                item.frozen = true;
                "decision: reviewer froze project (policy v2)"
            }
            Command::Execute { request } => return self.execute(index, request),
            _ => return Err(StatusCode::CONFLICT),
        };
        self.record(index, event)
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        self.items[index] = item;
        Ok(())
    }

    fn execute(&mut self, index: usize, request: Request) -> Result<(), StatusCode> {
        let item = &mut self.items[index];
        // Check the exact reviewed request, not an ID, digest supplied by the
        // caller, or a boolean from the renderer. Consume before attempting I/O.
        let deadline = item.deadline;
        let denial = if item.stage != Stage::Approved {
            Some("receipt: no unused approval")
        } else if item.request != request || item.digest != request.digest() {
            Some("receipt: request differs from reviewed bytes")
        } else if item.decision(&request.tool, false) != Rule::ReviewPatch {
            Some("receipt: authority changed")
        } else if deadline.is_none_or(|end| (self.now)() >= end) {
            Some("receipt: approval expired")
        } else if !self.worktree.matches(&request.target) {
            Some("receipt: base or target changed")
        } else {
            None
        };
        if let Some(reason) = denial {
            self.record(index, reason)
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            if self.items[index].stage == Stage::Approved {
                self.items[index].stage = Stage::Rejected;
            }
            return Err(StatusCode::FORBIDDEN);
        }
        item.stage = Stage::Uncertain;
        self.record(
            index,
            "effect: create requested; reconcile if no final receipt",
        )
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        // Intent sync and filesystem validation can outlive the approval.
        let outcome = self
            .worktree
            .add(&request.target, request.contents.as_bytes(), || {
                deadline.is_some_and(|end| (self.now)() < end)
            });
        let (event, stage, result) = match outcome {
            Ok(true) => (
                "receipt: created and readback verified",
                Stage::Applied,
                Ok(()),
            ),
            Ok(false) => (
                "receipt: approval expired; no effect",
                Stage::Rejected,
                Err(StatusCode::FORBIDDEN),
            ),
            Err(_) => (
                "receipt: uncertain; inspect worktree, never retry",
                Stage::Uncertain,
                Err(StatusCode::CONFLICT),
            ),
        };
        self.record(index, event)
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        self.items[index].stage = stage;
        result
    }
}

type Shared = Arc<Mutex<Review>>;

async fn read(State(shared): State<Shared>) -> Result<Json<Snapshot>, StatusCode> {
    tokio::task::spawn_blocking(move || {
        let review = shared.lock().map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;
        Ok(Json(review.snapshot()))
    })
    .await
    .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?
}

async fn change(
    State(shared): State<Shared>,
    Json(command): Json<Command>,
) -> Result<Json<Snapshot>, StatusCode> {
    tokio::task::spawn_blocking(move || {
        let mut review = shared.lock().map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;
        review.apply(command)?;
        Ok(Json(review.snapshot()))
    })
    .await
    .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?
}

pub fn routes(root: &Path) -> io::Result<Router> {
    let review = Arc::new(Mutex::new(Review::create(root)?));
    Ok(Router::new()
        .route("/review", get(read).post(change))
        .with_state(review))
}
