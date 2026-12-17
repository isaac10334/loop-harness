//! Private single-owner board. A browser may request a transition, never
//! deliver output on behalf of an agent. No prompts become paths or code.
mod dependency;
mod store;
#[cfg(test)]
mod tests;
use crate::{
    chat::Error,
    review::{Outcome, Patch, Proposal, worktree::Worktree},
};
use Phase::*;
use axum::{
    Json, Router,
    extract::{Query, State},
    routing::get,
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};
use store::{Page, Window};

type Result<T> = std::result::Result<T, Error>;
const LIMIT: usize = 12;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Phase {
    Inbox,
    Ready,
    Running,
    AwaitingApproval,
    Approved,
    Writing,
    Evidence,
    InReview,
    Cancelled,
    Interrupted,
    Uncertain,
    Denied,
    Parked,
    Queued,
    Checking,
    CheckPassed,
    CheckFailed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Agent {
    Planner,
    Coder,
}

#[derive(Clone, Serialize, Deserialize)]
struct Task {
    id: usize,
    title: String,
    agent: Agent,
    parent: Option<usize>,
    blocker: Option<usize>,
    phase: Phase,
    revision: u64,
    attempt: u32,
    base: String,
    reply: String,
    proposal: Option<Proposal>,
    dependency: Option<dependency::Request>,
    planner_link: Option<String>,
}

impl Task {
    fn directory(&self, root: &Path) -> PathBuf {
        root.join(format!("run-{}-{}", self.id, self.attempt))
    }
    fn claimed(&self) -> bool {
        matches!(self.phase, Running | AwaitingApproval | Approved | Writing)
    }
    fn verified(&self, root: &Path) -> bool {
        self.proposal
            .as_ref()
            .is_some_and(|p| p.verified(&self.directory(root)))
    }
    fn digest(&self, digest: &str) -> Result<()> {
        if self.proposal.as_ref().is_some_and(|p| p.digest == digest) {
            Ok(())
        } else {
            Err(Error::Conflict)
        }
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Command {
    id: usize,
    revision: u64,
    attempt: u32,
    action: Action,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
enum Action {
    Capture { title: String, agent: Agent },
    Triage { blocker: Option<usize> },
    Claim,
    Delegate { title: String },
    Message { text: String },
    Cancel,
    Decide { digest: String, allow: bool },
    Apply { digest: String },
    Submit,
    Fallback { reason: String },
    Park,
    Preview { wake: String },
    Simulate { fact: dependency::Signal },
    Reconcile,
    Rerun { wake: String, digest: String },
}

struct Board {
    db: Connection,
    root: PathBuf,
    tasks: Vec<Task>,
    patches: HashMap<usize, Patch>,
    fenced: bool,
}

fn text(input: String) -> Result<String> {
    let value = input.trim();
    if value.is_empty() || value.len() > 160 || value.chars().any(char::is_control) {
        return Err(Error::Invalid);
    }
    Ok(value.to_owned())
}

impl Board {
    fn task(&self, id: usize) -> Result<&Task> {
        self.tasks.iter().find(|t| t.id == id).ok_or(Error::Invalid)
    }
    fn capture(&mut self, title: String, agent: Agent, parent: Option<usize>) -> Result<()> {
        if self.tasks.len() >= LIMIT {
            return Err(Error::Conflict);
        }
        let task = Task {
            id: self.tasks.len() + 1,
            title: text(title)?,
            agent,
            parent,
            blocker: None,
            phase: if parent.is_some() { Ready } else { Inbox },
            revision: 0,
            attempt: 0,
            base: String::new(),
            reply: String::new(),
            proposal: None,
            dependency: None,
            planner_link: None,
        };
        let msg = match parent {
            Some(id) => format!("Planner #{id} delegated one isolated notes patch"),
            None => "Captured by operator".into(),
        };
        self.save(task, &msg)
    }
    fn change(&mut self, cmd: Command) -> Result<()> {
        if self.fenced {
            return Err(Error::Storage);
        }
        self.expire(std::time::Instant::now())?;
        if let Action::Capture { title, agent } = cmd.action {
            if cmd.id != 0 || cmd.attempt != 0 || cmd.revision != self.tasks.len() as u64 {
                return Err(Error::Conflict);
            }
            return self.capture(title, agent, None);
        }
        let mut task = self.task(cmd.id)?.clone();
        if task.revision != cmd.revision || task.attempt != cmd.attempt {
            return Err(Error::Conflict);
        }
        if task.dependency.is_some() {
            return self.dependency_command(task, cmd.action);
        }
        let message = match cmd.action {
            Action::Park if task.agent == Agent::Planner && task.phase == Evidence => {
                return self.park(task);
            }
            Action::Triage { blocker } if task.phase == Inbox => {
                // Edges point backwards so cycles cannot be introduced.
                if blocker.is_some_and(|id| id >= task.id || self.task(id).is_err()) {
                    return Err(Error::Invalid);
                }
                task.blocker = blocker;
                task.phase = Ready;
                "Triaged; blockers must reach review before claim"
            }
            Action::Claim if matches!(task.phase, Ready | Cancelled | Interrupted | Denied) => {
                if let Some(id) = task.blocker
                    && let Ok(t) = self.task(id)
                    && t.phase == InReview
                    && t.dependency.is_some()
                {
                    self.reconcile(t.clone())?;
                }
                if self
                    .tasks
                    .iter()
                    .any(|t| t.agent == task.agent && t.claimed())
                    || task
                        .blocker
                        .is_some_and(|id| !self.task(id).is_ok_and(|t| t.phase == InReview))
                {
                    return Err(Error::Conflict);
                }
                task.attempt += 1;
                task.phase = Running;
                task.reply.clear();
                task.proposal = None;
                task.planner_link = None;
                task.base.clear();
                self.save(task.clone(), "Claim reserved; preparing isolated worktree")?;
                let path = task.directory(&self.root);
                let setup = (|| -> Result<()> {
                    match task.agent {
                        Agent::Planner => {
                            let tree = Worktree::create(&path).map_err(|_| Error::Storage)?;
                            task.planner_link = Some(tree.link_digest());
                            task.base = tree.base;
                        }
                        Agent::Coder => {
                            let (patch, proposal) =
                                Patch::create(&path, task.attempt).map_err(|_| Error::Storage)?;
                            task.base = proposal.base().into();
                            task.proposal = Some(proposal);
                            self.patches.insert(task.id, patch);
                        }
                    }
                    Ok(())
                })();
                if setup.is_err() {
                    task.phase = Interrupted;
                    return self.save(task, "Setup failed; check Git and disk; no patch attempted");
                }
                "Claimed fresh worktree; no write approved"
            }
            Action::Delegate { title }
                if task.agent == Agent::Planner && matches!(task.phase, Running | Evidence) =>
            {
                if self.tasks.iter().any(|t| t.parent == Some(task.id)) {
                    return Err(Error::Conflict);
                }
                return self.capture(title, Agent::Coder, Some(task.id));
            }
            Action::Message { text: note } if task.claimed() => {
                let note = text(note)?;
                return self.save(
                    task,
                    &format!("Operator → agent: {note} · acknowledged, scope unchanged"),
                );
            }
            Action::Cancel if task.claimed() => {
                self.patches.remove(&task.id);
                task.phase = Cancelled;
                "Operator cancelled; attempt fenced and approval dropped"
            }
            Action::Decide { digest, allow } if task.phase == AwaitingApproval => {
                task.digest(&digest)?;
                self.patches
                    .get_mut(&task.id)
                    .ok_or(Error::Conflict)?
                    .decide(digest, allow)
                    .map_err(|_| Error::Storage)?;
                if allow {
                    task.phase = Approved;
                    "Operator approved this digest once for 120 seconds"
                } else {
                    self.patches.remove(&task.id);
                    task.phase = Denied;
                    "Operator denied; no write"
                }
            }
            Action::Apply { digest } if task.phase == Approved => {
                task.digest(&digest)?;
                let patch = self.patches.remove(&task.id).ok_or(Error::Conflict)?;
                task.phase = Writing;
                self.save(task.clone(), "Write intent committed; no retries")?;
                match patch.execute() {
                    Outcome::Applied if task.verified(&self.root) => {
                        task.phase = Evidence;
                        "Receipt: create-only patch; detached HEAD, link and exact bytes PASS"
                    }
                    Outcome::NoEffect => {
                        task.phase = Interrupted;
                        "Rejected before creation; no effect, start a new attempt"
                    }
                    _ => {
                        task.phase = Uncertain;
                        "Interrupted: inspect receipt and worktree; retry prohibited"
                    }
                }
            }
            Action::Submit if task.phase == Evidence => {
                if task.agent == Agent::Coder && !task.verified(&self.root) {
                    task.phase = Uncertain;
                    "Interrupted: evidence changed; submission withheld"
                } else {
                    task.phase = InReview;
                    "Submitted transcript and verification for review; not accepted"
                }
            }
            Action::Fallback { reason } => {
                return self.save(
                    task,
                    &format!("External coordination fallback: {}", text(reason)?),
                );
            }
            _ => return Err(Error::Conflict),
        };
        self.save(task, message)
    }

    fn expire(&mut self, now: std::time::Instant) -> Result<()> {
        if let Some((&id, _)) = self.patches.iter().find(|(_, p)| p.expired(now)) {
            self.patches.remove(&id);
            let mut t = self.task(id)?.clone();
            t.phase = Interrupted;
            self.save(
                t,
                "Claim expired; grant dropped before write, new attempt required",
            )?;
        }
        Ok(())
    }

    fn tick(&mut self) -> Result<()> {
        if self.fenced {
            return Err(Error::Storage);
        }
        self.expire(std::time::Instant::now())?;
        for mut task in self
            .tasks
            .clone()
            .into_iter()
            .filter(|t| t.phase == Running)
        {
            let output = match task.agent {
                Agent::Planner => format!("Plan for {}: inspect the detached base. Delegate only a notes file. Compare the proposal with the requested change, then ask for review.",task.title),
                Agent::Coder => "Tool: inspect detached HEAD. Prepare an isolated, create-only patch for notes.md. Waiting for a human decision before changing files.".into(),
            };
            let chunk: String = output[task.reply.len()..].chars().take(5).collect();
            task.reply.push_str(&chunk);
            let event = if task.reply == output {
                match task.agent {
                    Agent::Planner => {
                        task.phase = Evidence;
                        "Planner: detached fixture initialized; stream complete"
                    }
                    Agent::Coder => {
                        task.phase = AwaitingApproval;
                        "Coder: inspect complete; review this digest"
                    }
                }
            } else {
                "Stream"
            };
            self.save(task, event)?;
        }
        Ok(())
    }
}

#[derive(Clone)]
struct Service(Arc<Mutex<Board>>);
impl Service {
    async fn run<T: Send + 'static>(
        &self,
        f: impl FnOnce(&mut Board) -> Result<T> + Send + 'static,
    ) -> Result<T> {
        let service = self.clone();
        tokio::task::spawn_blocking(move || {
            let mut board = service.0.lock().map_err(|_| Error::Storage)?;
            f(&mut board)
        })
        .await
        .map_err(|_| Error::Storage)?
    }
}
async fn read(State(s): State<Service>, Query(w): Query<Window>) -> Result<Json<Page>> {
    s.run(move |b| b.page(w).map(Json)).await
}
async fn change(
    State(s): State<Service>,
    Json(c): Json<Command>,
) -> Result<axum::http::StatusCode> {
    s.run(move |b| b.change(c)).await?;
    Ok(axum::http::StatusCode::NO_CONTENT)
}

pub fn routes(root: &Path) -> Result<Router> {
    let service = Service(Arc::new(Mutex::new(Board::open(root)?)));
    let worker = Arc::downgrade(&service.0);
    tokio::spawn(async move {
        let mut timer = tokio::time::interval(Duration::from_millis(210));
        timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            timer.tick().await;
            let Some(board) = worker.upgrade() else { break };
            if Service(board).run(Board::tick).await.is_err() {
                break;
            }
        }
    });
    Ok(Router::new()
        .route("/board", get(read).post(change))
        .with_state(service))
}
