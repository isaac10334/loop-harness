use super::*;
use Signal::*;
use tempfile::tempdir;

impl Board {
    fn parked(root: &Path) -> Self {
        let mut b = Board::open(root).unwrap();
        b.capture("Check ink".into(), Agent::Planner, None).unwrap();
        b.issue(Action::Triage { blocker: None }).unwrap();
        b.issue(Action::Claim).unwrap();
        for _ in 0..40 {
            b.tick().unwrap()
        }
        b.issue(Action::Park).unwrap();
        let parked: String =
            b.db.query_row(
                "SELECT snapshot FROM event WHERE message LIKE 'FAIL %'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        let t: Task = serde_json::from_str(&parked).unwrap();
        assert!(t.dependency.unwrap().source.is_none());
        assert!(!b.task(1).unwrap().claimed());
        b
    }
    fn issue(&mut self, action: Action) -> Result<()> {
        let t = self.task(1)?;
        self.change(Command {
            id: 1,
            revision: t.revision,
            attempt: t.attempt,
            action,
        })
    }
    fn simulate(&mut self, fact: Signal) {
        self.issue(Action::Simulate { fact }).unwrap()
    }
    fn dep(&self) -> &Request {
        self.task(1).unwrap().dependency.as_ref().unwrap()
    }
    fn grant(&self) -> Action {
        Action::Rerun {
            wake: self.dep().wake.clone(),
            digest: self.dep().source.as_ref().unwrap().digest.clone(),
        }
    }
    fn count_wakes(&self) -> (i64, i64) {
        self.db
            .query_row(
                "SELECT count(*),coalesce(sum(consumed),0) FROM outbox",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap()
    }
}

#[test]
fn review_merge_and_preview_are_insufficient_without_matching_release() {
    let dir = tempdir().unwrap();
    let root = dir.path().join("board");
    let mut b = Board::parked(&root);
    assert_eq!(b.dep().missing.len(), 3);
    assert!(
        b.issue(Action::Preview {
            wake: "other".into()
        })
        .is_err()
    );
    b.issue(Action::Preview {
        wake: b.dep().wake.clone(),
    })
    .unwrap();
    assert!(b.dep().preview.is_some());
    b.simulate(Review);
    assert_eq!(b.dep().missing.len(), 2);
    b.simulate(Merge);
    b.simulate(WrongSource);
    b.simulate(WrongVersion);
    assert_eq!(b.dep().missing.len(), 1);
    assert_eq!(b.count_wakes(), (0, 0));
    assert!(b.issue(b.grant()).is_err());
    // A verified notification was lost after the receipt was committed.
    b.record(b.dep(), Release).unwrap();
    drop(b);
    let mut b = Board::open(&root).unwrap();
    assert_eq!(b.count_wakes(), (1, 0));
    b.simulate(Release);
    b.simulate(Merge);
    b.simulate(Review);
    assert!(
        b.issue(Action::Rerun {
            wake: b.dep().wake.clone(),
            digest: "stale".into()
        })
        .is_err()
    );
    assert_eq!(b.count_wakes(), (1, 0));
    b.issue(b.grant()).unwrap();
    assert_eq!(b.task(1).unwrap().phase, CheckPassed);
    assert_eq!(b.count_wakes(), (1, 1));
    drop(b);
    let mut b = Board::open(&root).unwrap();
    assert!(b.issue(b.grant()).is_err());
    assert_eq!(b.count_wakes(), (1, 1));
}

#[test]
fn planner_pins_checkout_before_park_and_detects_link_and_head_drift() {
    let dir = tempdir().unwrap();
    let root = dir.path().join("board");
    let mut b = Board::open(&root).unwrap();
    b.capture("Check ink".into(), Agent::Planner, None).unwrap();
    b.issue(Action::Triage { blocker: None }).unwrap();
    b.issue(Action::Claim).unwrap();
    for _ in 0..40 {
        b.tick().unwrap()
    }
    let link = root.join("run-1-1/sandbox/.git");
    let original = fs::read(&link).unwrap();
    fs::write(&link, "replaced").unwrap();
    assert!(matches!(b.issue(Action::Park), Err(Error::Conflict)));
    assert!(b.task(1).unwrap().dependency.is_none());
    fs::write(&link, &original).unwrap();
    b.issue(Action::Park).unwrap();
    for fact in [Review, Merge, Release] {
        b.simulate(fact)
    }
    fs::write(&link, "other").unwrap();
    b.issue(Action::Reconcile).unwrap();
    assert_eq!(
        b.dep().missing,
        ["original consumer checkout link and HEAD"]
    );
    assert!(b.issue(b.grant()).is_err());
    fs::write(&link, &original).unwrap();
    b.issue(Action::Reconcile).unwrap();
    assert!(b.dep().missing.is_empty());
    drop(b);
    let head = root.join("run-1-1/source/.git/worktrees/sandbox/HEAD");
    let saved = fs::read(&head).unwrap();
    fs::write(&head, "0".repeat(40)).unwrap();
    let mut b = Board::open(&root).unwrap();
    assert_eq!(
        b.dep().missing,
        ["original consumer checkout link and HEAD"]
    );
    assert_eq!(b.count_wakes(), (1, 0));
    fs::write(head, saved).unwrap();
    b.issue(Action::Reconcile).unwrap();
    b.issue(b.grant()).unwrap();
    b.issue(Action::Submit).unwrap();
    assert!(b.issue(b.grant()).is_err());
    assert_eq!(b.count_wakes(), (1, 1));
    b.capture("Follow up".into(), Agent::Planner, None).unwrap();
    b.change(Command {
        id: 2,
        revision: 1,
        attempt: 0,
        action: Action::Triage { blocker: Some(1) },
    })
    .unwrap();
    let claim = || Command {
        id: 2,
        revision: 2,
        attempt: 0,
        action: Action::Claim,
    };
    fs::write(&link, "other").unwrap();
    assert!(b.change(claim()).is_err());
    assert!(b.issue(Action::Submit).is_err());
    fs::write(&link, original).unwrap();
    b.issue(Action::Submit).unwrap();
    b.change(claim()).unwrap();
    assert_eq!(b.task(2).unwrap().phase, Running);
    assert_eq!(b.count_wakes(), (1, 1));
}

#[test]
fn out_of_order_proofs_and_missing_bytes_never_grant_authority() {
    let dir = tempdir().unwrap();
    let root = dir.path().join("board");
    let mut b = Board::parked(&root);
    b.simulate(Release);
    b.simulate(Release);
    b.simulate(Merge);
    assert_eq!(b.dep().missing.len(), 1);
    assert_eq!(b.count_wakes(), (0, 0));
    b.simulate(Review);
    let package = root.join("run-1-1/upstream/sandbox/palette.json");
    fs::write(&package, SUBSTITUTE).unwrap();
    assert!(matches!(b.issue(b.grant()), Err(Error::Conflict)));
    assert_eq!(b.dep().missing.len(), 1);
    assert_eq!(b.count_wakes(), (1, 0));
    fs::write(package, PACKAGE).unwrap();
    b.issue(Action::Reconcile).unwrap();
    assert_eq!(b.count_wakes(), (1, 0));
    b.issue(b.grant()).unwrap();
    assert_eq!(b.count_wakes(), (1, 1));
}

#[test]
fn consumer_failure_is_distinct_from_successful_fetch() {
    let dir = tempdir().unwrap();
    let root = dir.path().join("board");
    let mut b = Board::parked(&root);
    let low = br##"{"name":"@example/palette","version":"2.0.0","ink":"#ffffff"}"##;
    fs::write(root.join("run-1-1/upstream/sandbox/palette.json"), low).unwrap();
    b.tasks[0]
        .dependency
        .as_mut()
        .unwrap()
        .source
        .as_mut()
        .unwrap()
        .digest = digest(low);
    for fact in [Review, Merge, Release] {
        b.simulate(fact)
    }
    b.issue(b.grant()).unwrap();
    assert_eq!(b.task(1).unwrap().phase, CheckFailed);
    assert!(b.dep().result.as_ref().unwrap().contains("contrast below"));
}

#[test]
fn v1_snapshot_migrates_without_restarting_or_enqueuing_work() {
    let dir = tempdir().unwrap();
    let db = Connection::open(dir.path().join("board.sqlite")).unwrap();
    db.pragma_update(None, "application_id", 0x4c484231_i64)
        .unwrap();
    db.execute_batch(r#"PRAGMA user_version=1;
        CREATE TABLE event(seq INTEGER PRIMARY KEY, task INTEGER, attempt INTEGER, message TEXT, snapshot TEXT);
        INSERT INTO event VALUES(1,1,0,'Captured','{"id":1,"title":"Existing plan","agent":"planner","phase":"inbox","revision":1,"attempt":0,"base":"","reply":""}');"#).unwrap();
    drop(db);
    let b = Board::open(dir.path()).unwrap();
    assert_eq!(b.task(1).unwrap().title, "Existing plan");
    assert_eq!(b.page(Window::default()).unwrap().cursor, 1);
    assert_eq!(b.count_wakes(), (0, 0));
}

#[test]
fn atomic_queue_rolls_back_and_consumed_attempt_does_not_replay() {
    let dir = tempdir().unwrap();
    let root = dir.path().join("board");
    let mut b = Board::parked(&root);
    b.simulate(Merge);
    b.simulate(Release);
    b.db.execute_batch("CREATE TEMP TRIGGER fault BEFORE INSERT ON event BEGIN SELECT raise(ABORT,'fail enqueue'); END;").unwrap();
    assert!(b.issue(Action::Simulate { fact: Review }).is_err());
    assert_eq!(b.count_wakes(), (0, 0));
    drop(b);
    let mut b = Board::open(&root).unwrap();
    assert_eq!(b.count_wakes(), (1, 0));
    let mut task = b.task(1).unwrap().clone();
    task.phase = Checking;
    b.save(task, "Interrupted during continuation").unwrap();
    drop(b);
    let mut b = Board::open(&root).unwrap();
    assert_eq!(b.task(1).unwrap().phase, CheckFailed);
    assert!(b.issue(b.grant()).is_err());
    assert_eq!(b.count_wakes(), (1, 1));
}
