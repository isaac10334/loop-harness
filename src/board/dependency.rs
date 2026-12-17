//! Offline release exercise. An operator can select fixture events, never
//! supply a repository, revision, package, command or executable payload.
use super::*;
use loop_harness::{Artifact, Gate, Verified};
use rusqlite::params;
use sha2::{Digest, Sha256};
use std::{collections::BTreeSet, fs};
#[cfg(test)]
mod tests;

const NAME: &str = "@example/palette";
const VERSION: &str = "2.0.0";
const PACKAGE: &[u8] = br##"{"name":"@example/palette","version":"2.0.0","ink":"#153830"}"##;
const SUBSTITUTE: &[u8] = br##"{"name":"@example/palette","version":"2.0.0","ink":"#222222"}"##;
fn digest(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

#[derive(Clone, Serialize, Deserialize, PartialEq)]
struct Source {
    change: String,
    integrated: String,
    descendant: String,
    digest: String,
}

#[derive(Clone, Serialize, Deserialize, PartialEq)]
pub(super) struct Request {
    pub wake: String,
    owner: String,
    contract: String,
    version: String,
    continuation: String,
    consumer_base: String,
    consumer_link: String,
    source: Option<Source>,
    missing: Vec<String>,
    preview: Option<String>,
    result: Option<String>,
}

#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "snake_case")]
pub(super) enum Signal {
    Review,
    Merge,
    Release,
    WrongVersion,
    WrongSource,
}

// This is the local trust boundary. A live resolver must verify review and
// integration identities and fetch its own bytes. Nothing in this fixture
// can mint evidence outside its own board and generated wake key.
#[derive(Serialize, Deserialize)]
enum Receipt {
    Accepted {
        change: String,
    },
    Integrated {
        change: String,
        revision: String,
    },
    Available {
        name: String,
        version: String,
        revision: String,
        digest: String,
    },
}
impl Source {
    fn simulate(&self, signal: Signal) -> Receipt {
        match signal {
            Signal::Review => Receipt::Accepted {
                change: self.change.clone(),
            },
            Signal::Merge => Receipt::Integrated {
                change: self.change.clone(),
                revision: self.integrated.clone(),
            },
            _ => Receipt::Available {
                name: NAME.into(),
                version: if matches!(signal, Signal::WrongVersion) {
                    "1.9.0"
                } else {
                    VERSION
                }
                .into(),
                revision: if matches!(signal, Signal::WrongSource) {
                    &self.change
                } else {
                    &self.descendant
                }
                .clone(),
                digest: self.digest.clone(),
            },
        }
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Palette {
    name: String,
    version: String,
    ink: String,
}

// A real, fixed read-only consumer of inert JSON. Check black-on-white
// contrast via the WCAG relative luminance formula, not a success flag.
fn check(bytes: Option<&[u8]>) -> std::result::Result<String, &'static str> {
    let package: Palette = serde_json::from_slice(bytes.ok_or("Missing @example/palette 2.0.0")?)
        .map_err(|_| "Malformed palette")?;
    if package.name != NAME || package.version != VERSION {
        return Err("Wrong package identity");
    }
    let hex = package
        .ink
        .strip_prefix('#')
        .filter(|h| h.len() == 6 && h.bytes().all(|b| b.is_ascii_hexdigit()))
        .ok_or("Invalid ink token")?;
    let linear = |i| {
        let c = f64::from(u8::from_str_radix(&hex[i..i + 2], 16).expect("validated hex")) / 255.0;
        if c <= 0.04045 {
            c / 12.92
        } else {
            ((c + 0.055) / 1.055).powf(2.4)
        }
    };
    let contrast = 1.05 / (0.05 + 0.2126 * linear(0) + 0.7152 * linear(2) + 0.0722 * linear(4));
    if contrast < 4.5 {
        return Err("Ink contrast below 4.5:1");
    }
    Ok(format!("{} on white · {contrast:.2}:1", package.ink))
}

impl Request {
    fn fetch(&self, path: &Path) -> Option<Vec<u8>> {
        let source = self.source.as_ref()?;
        let file = path.join("upstream/sandbox/palette.json");
        let meta = fs::symlink_metadata(&file).ok()?;
        if !meta.is_file() || meta.len() > 4096 {
            return None;
        }
        let bytes = fs::read(file).ok()?;
        (digest(&bytes) == source.digest).then_some(bytes)
    }

    // Rebuild the pure gate from the durable evidence set on each operation.
    // A notification is a hint, never a permission or a queue message.
    fn resolve(&mut self, db: &Connection, path: &Path) -> Result<Option<Vec<u8>>> {
        let mut accepted = false;
        let mut merged = false;
        let mut available = false;
        let mut ready = false;
        let bytes = self.fetch(path);
        if let Some(s) = &self.source {
            let required = Artifact::Npm(&self.contract, &self.version);
            let mut gate = Gate::new(&s.integrated, [required]).ok_or(Error::Storage)?;
            let lineage = BTreeSet::from([s.integrated.as_str(), s.descendant.as_str()]);
            let mut stmt = db.prepare_cached("SELECT body FROM fact WHERE wake=?")?;
            for row in stmt.query_map([&self.wake], |r| r.get::<_, String>(0))? {
                match serde_json::from_str(&row?).map_err(|_| Error::Storage)? {
                    Receipt::Accepted { change } => accepted |= change == s.change,
                    Receipt::Integrated { change, revision } => {
                        merged |= change == s.change && revision == s.integrated
                    }
                    Receipt::Available {
                        name,
                        version,
                        revision,
                        digest,
                    } if name == self.contract
                        && version == self.version
                        && digest == s.digest
                        && bytes.is_some()
                        && lineage.contains(revision.as_str()) =>
                    {
                        gate.observe_release(&s.integrated, &lineage, &revision, required);
                        available = true;
                    }
                    _ => {}
                }
            }
            if accepted && merged {
                ready = gate.observe(&s.integrated, Verified::ReviewedMerge)
            }
        }
        self.missing.clear();
        for (ok, condition) in [
            (accepted, "accepted review of this change"),
            (merged, "matching integrated revision"),
            (
                available,
                "released version, lineage and digest-verified bytes",
            ),
        ] {
            if !ok {
                self.missing.push(condition.into())
            }
        }
        if Worktree::pinned_link(path, &self.consumer_base).as_ref() != Some(&self.consumer_link) {
            self.missing
                .push("original consumer checkout link and HEAD".into());
            ready = false;
        }
        Ok(if ready { bytes } else { None })
    }
}

impl Board {
    pub(super) fn park(&mut self, mut task: Task) -> Result<()> {
        let path = task.directory(&self.root);
        // Existing packages, unreadable files and symlinks are not a
        // missing-dependency signal. Only a fresh isolated checkout qualifies.
        let installed = match fs::symlink_metadata(path.join("sandbox/palette.json")) {
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
            _ => return Err(Error::Conflict),
        };
        let failure = check(installed).expect_err("missing candidate");
        let mut nonce = [0u8; 32];
        getrandom::fill(&mut nonce).map_err(|_| Error::Storage)?;
        let mut request = Request {
            wake: digest(&nonce),
            owner: "Palette maintainers".into(),
            contract: NAME.into(),
            version: VERSION.into(),
            continuation: "Verify ink on white ≥ 4.5:1".into(),
            consumer_base: task.base.clone(),
            consumer_link: task
                .planner_link
                .clone()
                .filter(|link| Worktree::pinned_link(&path, &task.base).as_ref() == Some(link))
                .ok_or(Error::Conflict)?,
            source: None,
            missing: vec![],
            preview: None,
            result: None,
        };
        request.resolve(&self.db, &path)?;
        task.phase = Parked;
        task.dependency = Some(request);
        self.save(
            task.clone(),
            &format!("FAIL · {failure}; requested upstream, worker released"),
        )?;
        // Persist the checkpoint *before* creating any upstream revision.
        let Ok([change, integrated, descendant]) =
            Worktree::lineage(&path.join("upstream"), PACKAGE)
        else {
            return self.save(
                task,
                "Upstream fixture unavailable; no release can be inferred",
            );
        };
        task.dependency.as_mut().unwrap().source = Some(Source {
            change,
            integrated,
            descendant,
            digest: digest(PACKAGE),
        });
        self.save(
            task,
            "Offline candidate prepared; not review, merge or release evidence",
        )
    }

    fn record(&self, request: &Request, signal: Signal) -> Result<()> {
        let receipt = request
            .source
            .as_ref()
            .ok_or(Error::Conflict)?
            .simulate(signal);
        let body = serde_json::to_string(&receipt).map_err(|_| Error::Storage)?;
        self.db.execute(
            "INSERT INTO fact(wake,body) VALUES(?,?) ON CONFLICT DO NOTHING",
            params![request.wake, body],
        )?;
        Ok(())
    }

    pub(super) fn reconcile(&mut self, mut task: Task) -> Result<()> {
        let path = task.directory(&self.root);
        let request = task.dependency.as_mut().ok_or(Error::Storage)?;
        let previous = request.missing.clone();
        let ready = request.resolve(&self.db, &path)?.is_some();
        if ready && task.phase == Parked {
            task.phase = Queued;
            self.save(
                task,
                "All fixture conditions verified; queued once, no execution grant",
            )
        } else if !ready && task.phase == InReview {
            task.phase = CheckPassed;
            self.save(
                task,
                "Original check preserved; changed evidence requires resubmission",
            )
        } else if previous != request.missing {
            self.save(
                task,
                "Release evidence reconciled; inspect outstanding conditions",
            )
        } else {
            Ok(())
        }
    }

    pub(super) fn dependency_command(&mut self, mut task: Task, action: Action) -> Result<()> {
        let path = task.directory(&self.root);
        let request = task.dependency.as_mut().ok_or(Error::Storage)?;
        match action {
            Action::Submit if task.phase == CheckPassed => {
                if request.resolve(&self.db, &path)?.is_none() {
                    self.save(task, "Review withheld: consumer or release changed")?;
                    return Err(Error::Conflict);
                }
                task.phase = InReview;
                self.save(
                    task,
                    "Submitted passing fixture check for review; wake remains consumed",
                )
            }
            Action::Reconcile if matches!(task.phase, CheckPassed | InReview) => {
                self.reconcile(task)
            }
            _ if !matches!(task.phase, Parked | Queued) => Err(Error::Conflict),
            Action::Preview { wake } if task.phase == Parked && wake == request.wake => {
                request.preview = Some(check(Some(SUBSTITUTE)).map_err(|_| Error::Storage)?);
                self.save(
                    task,
                    "Approved preview only · substitute in memory, no grant or release credit",
                )
            }
            Action::Simulate { fact } => {
                self.record(request, fact)?;
                self.reconcile(task)
            }
            Action::Reconcile => self.reconcile(task),
            Action::Rerun { wake, digest }
                if task.phase == Queued
                    && wake == request.wake
                    && request.source.as_ref().is_some_and(|s| s.digest == digest) =>
            {
                // Fresh authenticated operator command for this wake, revision,
                // attempt and digest. Re-resolve *before* consuming the key.
                let Some(bytes) = request.resolve(&self.db, &path)? else {
                    self.save(
                        task,
                        "Read denied: release evidence unavailable; continuation not consumed",
                    )?;
                    return Err(Error::Conflict);
                };
                task.phase = Checking;
                self.save(
                    task.clone(),
                    "One-shot read grant accepted; continuation consumed",
                )?;
                let (phase, msg) = match check(Some(&bytes)) {
                    Ok(report) => (CheckPassed, format!("Fixture consumer PASS · {report}")),
                    Err(reason) => (CheckFailed, format!("Fixture consumer FAIL · {reason}")),
                };
                task.phase = phase;
                task.dependency.as_mut().unwrap().result = Some(msg.clone());
                self.save(task, &msg)
            }
            _ => Err(Error::Conflict),
        }
    }
}
