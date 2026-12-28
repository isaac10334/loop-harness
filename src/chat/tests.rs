use super::{Chat, Command::*, Error, PAGE, fixture};
use rusqlite::Connection;
use tempfile::tempdir;

#[test]
fn failed_projection_rolls_back_before_worker_dispatch() {
    let dir = tempdir().unwrap();
    let mut chat = Chat::open(&dir.path().join("projection.sqlite")).unwrap();
    chat.0.execute_batch("CREATE TRIGGER invalid_reply AFTER INSERT ON turn BEGIN UPDATE turn SET reply=x'ff'; END;").unwrap();
    assert!(matches!(
        chat.commit(
            Send {
                revision: 0,
                text: "test".into()
            },
            true
        ),
        Err(Error::Storage)
    ));
    let page = chat.page(None).unwrap();
    assert_eq!(page.revision, 0);
    assert!(page.turns.is_empty());
}

#[test]
fn correction_is_revision_checked_and_never_rewrites_a_sent_prompt() {
    let dir = tempdir().unwrap();
    let file = dir.path().join("brief.sqlite");
    let mut chat = Chat::open(&file).unwrap();
    let edit = |revision, context: &str| Brief {
        revision,
        brief: super::Brief {
            intent: "Review".into(),
            context: context.into(),
        },
    };
    chat.apply(edit(0, "first")).unwrap();
    assert!(matches!(
        chat.apply(edit(1, &"x".repeat(1025))),
        Err(Error::Invalid)
    ));
    chat.apply(edit(1, "revised")).unwrap();
    let send = |revision| Send {
        revision,
        text: "go".into(),
    };
    assert!(matches!(chat.commit(send(1), true), Err(Error::Conflict)));
    let sent = chat.commit(send(2), true).unwrap().1.unwrap();
    assert_eq!(
        sent,
        "Task intent:\nReview\n\nReviewed context:\nrevised\n\nMessage:\ngo"
    );
    chat.apply(edit(3, "next")).unwrap();
    chat.apply(Stop {
        revision: 4,
        turn: 1,
    })
    .unwrap();
    assert!(chat.commit(send(5), false).unwrap().1.is_none());
    drop(chat);
    let page = Chat::open(&file).unwrap().page(None).unwrap();
    assert_eq!(page.brief.context, "next");
    assert_eq!(page.turns[0].prompt, sent);
    assert_eq!(page.turns[1].prompt, "go");
}

#[test]
fn stop_preserves_partial_output_and_rejects_late_or_duplicate_commands() {
    let dir = tempdir().unwrap();
    let file = dir.path().join("test.sqlite");
    let mut chat = Chat::open(&file).unwrap();
    let send = |revision| Send {
        revision,
        text: "/help".into(),
    };
    chat.apply(send(0)).unwrap();
    chat.tick().unwrap();
    assert!(matches!(chat.apply(send(0)), Err(Error::Conflict)));
    assert!(matches!(chat.apply(send(1)), Err(Error::Conflict)));
    let stop = |revision| Stop { revision, turn: 1 };
    chat.apply(stop(1)).unwrap();
    let partial = chat.page(None).unwrap().turns.remove(0).reply;
    assert!(!partial.is_empty());
    for _ in 0..4 {
        chat.tick().unwrap();
    }
    chat.apply(send(2)).unwrap();
    assert!(matches!(chat.apply(stop(3)), Err(Error::Conflict)));
    for _ in 0..80 {
        chat.tick().unwrap();
    }
    let page = chat.page(None).unwrap();
    assert_eq!(page.revision, 3);
    assert_eq!(page.turns[0].reply, partial);
    assert_eq!(page.turns[0].status, "cancelled");
    assert_eq!(page.turns[1].reply, fixture("/help"));
    assert_eq!(page.turns[1].status, "complete");
    assert_eq!(page.active, None);
}

#[test]
fn restart_interrupts_only_after_owner_has_gone_and_retains_draft() {
    let dir = tempdir().unwrap();
    let file = dir.path().join("test.sqlite");
    let mut chat = Chat::open(&file).unwrap();
    chat.apply(Send {
        revision: 0,
        text: "Note".into(),
    })
    .unwrap();
    chat.tick().unwrap();
    chat.apply(Draft {
        revision: 1,
        text: "日本語".into(),
    })
    .unwrap();
    assert!(Chat::open(&file).is_err());
    let previous = chat.page(None).unwrap();
    assert_eq!(previous.active, Some(1));
    drop(chat);
    let recovered = Chat::open(&file).unwrap();
    recovered.tick().unwrap();
    let page = recovered.page(None).unwrap();
    assert_eq!(page.draft, "日本語");
    assert_eq!(page.revision, 2);
    assert_eq!(page.active, None);
    assert_eq!(page.turns[0].reply, previous.turns[0].reply);
    assert_eq!(page.turns[0].status, "interrupted");
}

#[test]
fn rejects_foreign_and_newer_databases_without_modifying_them() {
    let dir = tempdir().unwrap();
    let file = dir.path().join("other.sqlite");
    Connection::open(&file)
        .unwrap()
        .execute_batch("CREATE TABLE other(x);")
        .unwrap();
    let bytes = std::fs::read(&file).unwrap();
    assert!(Chat::open(&file).is_err());
    assert_eq!(std::fs::read(&file).unwrap(), bytes);
    let file = dir.path().join("future.sqlite");
    Chat::open(&file)
        .unwrap()
        .0
        .execute_batch("PRAGMA user_version=4;")
        .unwrap();
    assert!(Chat::open(&file).is_err());
}

#[test]
fn old_cursor_is_stable_when_the_tail_advances() {
    let mut chat = Chat::open(":memory:".as_ref()).unwrap();
    for revision in (0..20).step_by(2) {
        chat.apply(Send {
            revision,
            text: "hello".into(),
        })
        .unwrap();
        chat.apply(Stop {
            revision: revision + 1,
            turn: revision / 2 + 1,
        })
        .unwrap();
    }
    let latest = chat.page(None).unwrap();
    assert_eq!(latest.turns.len(), PAGE);
    assert!(latest.older);
    chat.apply(Send {
        revision: 20,
        text: "another".into(),
    })
    .unwrap();
    let older = chat.page(Some(latest.turns[0].id)).unwrap();
    assert_eq!(older.active, Some(11));
    assert_eq!(
        older.turns.iter().map(|t| t.id).collect::<Vec<_>>(),
        vec![1, 2]
    );
    assert!(!older.older);
}
