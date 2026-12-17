use super::*;
use tempfile::tempdir;

impl Board {
    fn send(&mut self, id: usize, action: Action) -> Result<()> {
        let task = self.task(id)?;
        self.change(Command {
            id,
            revision: task.revision,
            attempt: task.attempt,
            action,
        })
    }
    fn prepare(&mut self) -> String {
        self.capture("Write notes".into(), Agent::Coder, None)
            .unwrap();
        self.send(1, Action::Triage { blocker: None }).unwrap();
        self.send(1, Action::Claim).unwrap();
        for _ in 0..30 {
            self.tick().unwrap()
        }
        self.task(1)
            .unwrap()
            .proposal
            .as_ref()
            .unwrap()
            .digest
            .clone()
    }
}

#[test]
fn restart_after_sync_before_receipt_never_replays_an_effect() {
    const FLAG: &str = "LH_TEST_ABORT_AFTER_SYNC";
    if let Some(path) = std::env::var_os(FLAG) {
        let mut b = Board::open(Path::new(&path)).unwrap();
        let digest = b.prepare();
        b.send(
            1,
            Action::Decide {
                digest: digest.clone(),
                allow: true,
            },
        )
        .unwrap();
        b.send(1, Action::Apply { digest }).unwrap();
        panic!("expected child process to exit during write");
    }
    let dir = tempdir().unwrap();
    for (name, expected) in [("same", Evidence), ("partial", Uncertain)] {
        let root = dir.path().join(name);
        let status = std::process::Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                "board::tests::restart_after_sync_before_receipt_never_replays_an_effect",
            ])
            .env(FLAG, &root)
            .status()
            .unwrap();
        assert_eq!(status.code(), Some(86));
        let file = root.join("run-1-1/sandbox/notes.md");
        if expected == Uncertain {
            std::fs::write(&file, "# Partial").unwrap()
        }
        let before = std::fs::read(&file).unwrap();
        let mut b = Board::open(&root).unwrap();
        assert!(Board::open(&root).is_err());
        assert_eq!(b.task(1).unwrap().phase, expected);
        let digest = b.task(1).unwrap().proposal.as_ref().unwrap().digest.clone();
        assert!(b.send(1, Action::Apply { digest }).is_err());
        assert!(b.send(1, Action::Claim).is_err());
        if expected == Evidence {
            b.send(1, Action::Submit).unwrap()
        } else {
            assert!(b.send(1, Action::Submit).is_err())
        }
        let cursor = b.page(Window::default()).unwrap().cursor;
        drop(b);
        let b = Board::open(&root).unwrap();
        assert_eq!(b.page(Window::default()).unwrap().cursor, cursor);
        assert_eq!(std::fs::read(&file).unwrap(), before);
    }
}

#[test]
fn scope_dependencies_cancellation_and_old_attempts_are_enforced() {
    let dir = tempdir().unwrap();
    let root = dir.path().join("board");
    let mut b = Board::open(&root).unwrap();
    b.capture("Plan 💡".into(), Agent::Planner, None).unwrap();
    b.capture("Later".into(), Agent::Coder, None).unwrap();
    assert!(b.send(1, Action::Triage { blocker: Some(2) }).is_err());
    b.send(2, Action::Triage { blocker: Some(1) }).unwrap();
    assert!(b.send(2, Action::Claim).is_err());
    b.send(1, Action::Triage { blocker: None }).unwrap();
    b.send(1, Action::Claim).unwrap();
    let delegate = || Action::Delegate {
        title: "Notes".into(),
    };
    b.send(1, delegate()).unwrap();
    assert!(b.send(1, delegate()).is_err());
    b.send(3, Action::Claim).unwrap();
    assert!(b.send(3, delegate()).is_err());
    b.tick().unwrap();
    b.send(3, Action::Cancel).unwrap();
    b.tick().unwrap();
    assert!(b.task(1).unwrap().reply.len() > b.task(3).unwrap().reply.len());
    b.send(3, Action::Claim).unwrap();
    assert!(
        b.change(Command {
            id: 3,
            revision: b.task(3).unwrap().revision,
            attempt: 1,
            action: Action::Cancel
        })
        .is_err()
    );
    for _ in 0..50 {
        b.tick().unwrap()
    }
    b.send(1, Action::Submit).unwrap();
    assert!(b.send(2, Action::Claim).is_err());
    b.send(3, Action::Cancel).unwrap();
    b.send(2, Action::Claim).unwrap();
    let page = b.page(Window::default()).unwrap();
    assert!(page.older);
    let last = page.events.last().unwrap().seq;
    let older = b
        .page(Window {
            before: Some(last),
            task: None,
        })
        .unwrap();
    assert!(older.events.first().unwrap().seq < last);
}

#[test]
fn pending_and_approved_expiry_release_the_lane_and_fence_late_writes() {
    for approved in [false, true] {
        let dir = tempdir().unwrap();
        let mut b = Board::open(&dir.path().join("board")).unwrap();
        let digest = b.prepare();
        if approved {
            b.send(
                1,
                Action::Decide {
                    digest: digest.clone(),
                    allow: true,
                },
            )
            .unwrap()
        }
        b.expire(std::time::Instant::now() + Duration::from_secs(if approved { 121 } else { 301 }))
            .unwrap();
        assert_eq!(b.task(1).unwrap().phase, Interrupted);
        assert!(b.patches.is_empty());
        b.capture("Other".into(), Agent::Coder, None).unwrap();
        b.send(2, Action::Triage { blocker: None }).unwrap();
        b.send(2, Action::Claim).unwrap();
        assert!(b.send(1, Action::Apply { digest }).is_err());
    }
}

#[test]
fn confirmed_expiry_before_or_after_intent_permits_a_fresh_attempt() {
    for late in [false, true] {
        let dir = tempdir().unwrap();
        let mut b = Board::open(&dir.path().join("board")).unwrap();
        let digest = b.prepare();
        b.send(
            1,
            Action::Decide {
                digest: digest.clone(),
                allow: true,
            },
        )
        .unwrap();
        b.patches.get_mut(&1).unwrap().expire_during_execute(late);
        b.send(1, Action::Apply { digest }).unwrap();
        assert_eq!(b.task(1).unwrap().phase, Interrupted);
        assert!(!b.root.join("run-1-1/sandbox/notes.md").exists());
        b.send(1, Action::Claim).unwrap();
        assert_eq!(b.task(1).unwrap().attempt, 2);
    }
}

#[test]
fn offline_drift_withholds_evidence_and_blocks_dependents() {
    for submit in [false, true] {
        let dir = tempdir().unwrap();
        let root = dir.path().join("board");
        let mut b = Board::open(&root).unwrap();
        let digest = b.prepare();
        b.send(
            1,
            Action::Decide {
                digest: digest.clone(),
                allow: true,
            },
        )
        .unwrap();
        b.send(1, Action::Apply { digest }).unwrap();
        if submit {
            b.send(1, Action::Submit).unwrap()
        }
        b.capture("Other".into(), Agent::Planner, None).unwrap();
        b.send(2, Action::Triage { blocker: Some(1) }).unwrap();
        drop(b);
        let target = root.join("run-1-1/sandbox/notes.md");
        if submit {
            std::fs::rename(&target, target.with_extension("offline")).unwrap()
        } else {
            std::fs::write(target, "Edited").unwrap()
        }
        let mut b = Board::open(&root).unwrap();
        assert_eq!(b.task(1).unwrap().phase, Uncertain);
        assert!(b.send(2, Action::Claim).is_err());
    }
}

#[test]
fn approval_cannot_survive_restart_or_change_digest() {
    let dir = tempdir().unwrap();
    let path = dir.path().join("board");
    let mut b = Board::open(&path).unwrap();
    let digest = b.prepare();
    assert!(
        b.send(
            1,
            Action::Decide {
                digest: "forged".into(),
                allow: true
            }
        )
        .is_err()
    );
    b.send(
        1,
        Action::Decide {
            digest: digest.clone(),
            allow: true,
        },
    )
    .unwrap();
    assert!(
        b.send(
            1,
            Action::Apply {
                digest: "forged".into()
            }
        )
        .is_err()
    );
    drop(b);
    let mut b = Board::open(&path).unwrap();
    assert_eq!(b.task(1).unwrap().phase, Interrupted);
    assert!(b.send(1, Action::Apply { digest }).is_err());
    assert!(!path.join("run-1-1/sandbox/notes.md").exists());
}
