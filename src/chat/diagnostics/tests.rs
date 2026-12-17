use super::*;
use crate::chat::Command;
use tempfile::tempdir;

#[test]
fn independent_context_and_usage_survive_duplicate_replay() {
    let dir = tempdir().unwrap();
    let path = dir.path().join("chat");
    let mut chat = Chat::open(&path).unwrap();
    assert_eq!(chat.report().unwrap().sample.through, 0);
    chat.replay(3).unwrap();
    let sample = chat.report().unwrap().sample;
    assert_eq!(
        sample.known,
        Usage {
            cached: 950_000,
            uncached: 120_000,
            output: 25_000
        }
    );
    assert_eq!(sample.missing, 1);
    assert!(sample.lanes[&Scout].usage.is_none());
    assert!(sample.timeline.is_empty());
    assert_eq!(sample.lanes[&Lead].window, Some((112_000, 128_000)));
    assert!(sample.tasks["Review"].estimate_micros.is_none());
    chat.replay(4).unwrap();
    let sample = chat.report().unwrap().sample;
    assert_eq!(sample.lanes[&Lead].window, Some((18_000, 128_000)));
    assert_eq!(sample.timeline[0].checkpoint, Some(41));
    chat.replay(9).unwrap();
    let sample = chat.report().unwrap().sample;
    assert_eq!(
        sample.known,
        Usage {
            cached: 1_045_000,
            uncached: 125_000,
            output: 27_000
        }
    );
    assert_eq!(sample.lanes[&Lead].window, Some((24_000, 128_000)));
    assert_eq!(sample.timeline.len(), 2);
    assert!(sample.timeline[1].checkpoint.is_none());
    assert_eq!(sample.tasks["Review"].estimate_micros, Some(1_430_000));
    assert!(sample.tasks["Inventory"].complete);
    assert!(sample.tasks["Inventory"].estimate_micros.is_none());
    drop(chat);
    let mut recovered = Chat::open(&path).unwrap();
    for n in [9, 3, 4, 9] {
        recovered.replay(n).unwrap();
    }
    assert_eq!(
        serde_json::to_value(recovered.report().unwrap().sample).unwrap(),
        serde_json::to_value(sample).unwrap()
    );
}

#[test]
fn observer_loss_does_not_stop_work_or_expose_text_and_restart_never_resends() {
    let dir = tempdir().unwrap();
    let path = dir.path().join("chat");
    let mut chat = Chat::open(&path).unwrap();
    let id = chat.connected().unwrap();
    chat.apply(Command::Send {
        revision: 0,
        text: "sensitive example".into(),
    })
    .unwrap();
    chat.disconnected(id).unwrap();
    chat.tick().unwrap();
    assert!(chat.report().unwrap().progress.unwrap().observed.is_some());
    // An old progress receipt must not acquire the time of restart detection.
    chat.0
        .execute("UPDATE progress SET observed=42", [])
        .unwrap();
    let report = chat.report().unwrap();
    assert!(
        !serde_json::to_string(&report)
            .unwrap()
            .contains("sensitive")
    );
    let progress = report.progress.unwrap();
    assert_eq!(progress.status, "streaming");
    assert!(progress.characters > 0);
    assert_eq!(
        report.connections[0].reason.as_deref(),
        Some("disconnected")
    );
    chat.connected().unwrap();
    drop(chat);
    let recovered = Chat::open(&path).unwrap();
    let report = recovered.report().unwrap();
    assert_eq!(
        report.connections[0].reason.as_deref(),
        Some("restart detected")
    );
    let last = report.progress.unwrap();
    assert_eq!(last.status, "interrupted");
    assert_eq!(last.turn, progress.turn);
    assert_eq!(last.characters, progress.characters);
    assert_eq!(last.observed, Some(42));
}

#[test]
fn upgrading_v1_preserves_text_without_fabricating_timestamps_or_token_counts() {
    let dir = tempdir().unwrap();
    let file = dir.path().join("legacy");
    let legacy = rusqlite::Connection::open(&file).unwrap();
    legacy
        .pragma_update(None, "application_id", super::super::APPLICATION)
        .unwrap();
    legacy
        .execute_batch(
            "PRAGMA user_version=1;
        CREATE TABLE conversation(singleton INTEGER PRIMARY KEY, revision INTEGER, draft TEXT);
        INSERT INTO conversation VALUES(1,9,'draft');
        CREATE TABLE turn(id INTEGER PRIMARY KEY,prompt TEXT,reply TEXT,status TEXT);
        INSERT INTO turn VALUES(8,'local','example','streaming');",
        )
        .unwrap();
    drop(legacy);
    let upgraded = Chat::open(&file).unwrap();
    let page = upgraded.page(None).unwrap();
    assert_eq!(page.revision, 9);
    assert_eq!(page.draft, "draft");
    assert_eq!(page.turns[0].reply, "example");
    assert_eq!(page.turns[0].status, "interrupted");
    let report = upgraded.report().unwrap();
    assert_eq!(report.sample.through, 0);
    assert!(report.connections.is_empty());
    assert!(report.progress.unwrap().observed.is_none());
}

#[test]
fn failed_batch_is_atomic_and_conflicting_receipts_are_rejected() {
    let mut chat = Chat::open(":memory:".as_ref()).unwrap();
    chat.replay(3).unwrap();
    chat.0.execute_batch("CREATE TEMP TRIGGER fail BEFORE INSERT ON sample WHEN NEW.seq=7 BEGIN SELECT raise(ABORT,'fail'); END;").unwrap();
    assert!(chat.replay(9).is_err());
    assert_eq!(chat.report().unwrap().sample.through, 3);
    chat.0
        .execute("UPDATE sample SET payload='{}' WHERE seq=1", [])
        .unwrap();
    assert!(matches!(chat.replay(3), Err(Error::Conflict)));
    assert!(chat.report().is_err());
}
