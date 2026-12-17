use super::{Command::*, Review, Stage};
use axum::http::StatusCode;
use std::{fs, time::Instant};

#[test]
fn reviewed_patch_is_bound_to_one_project_one_attempt_and_exact_bytes() {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().join("fixture");
    let mut host = Review::create(&root).unwrap();
    let original = host.items[0].clone();
    let digest = original.digest.clone();
    let request = original.request.clone();
    let target = root.join("sandbox/guide.md");
    assert!(Review::create(&root).is_err());
    assert_eq!(
        host.apply(Execute {
            request: request.clone()
        }),
        Err(StatusCode::FORBIDDEN)
    );
    for field in [
        "project",
        "actor",
        "target",
        "contents",
        "base",
        "attempt",
        "policy",
        "merge",
        "release",
        "deploy",
        "trusted-code",
        "expiry",
        "revocation",
        "freeze",
    ] {
        host.items[0] = original.clone(); // independent test cases against the same empty checkout
        host.apply(Approve {
            digest: digest.clone(),
        })
        .unwrap();
        let mut changed = request.clone();
        match field {
            "project" => changed.project = "notes".into(),
            "actor" => changed.actor = "untrusted".into(),
            "target" => changed.target = "../outside.md".into(),
            "contents" => changed.contents = "must-not-appear-in-receipts".into(),
            "base" => changed.base = "different".into(),
            "attempt" => changed.attempt += 1,
            "policy" => changed.policy += 1,
            "expiry" => host.items[0].deadline = Some(Instant::now()),
            "revocation" => host
                .apply(Revoke {
                    digest: digest.clone(),
                })
                .unwrap(),
            "freeze" => host
                .apply(Freeze {
                    digest: digest.clone(),
                })
                .unwrap(),
            tool => changed.tool = tool.into(),
        }
        assert_eq!(
            host.apply(Execute { request: changed }),
            Err(StatusCode::FORBIDDEN),
            "{field}"
        );
        assert_eq!(host.items[0].stage, Stage::Rejected);
        assert!(
            host.apply(Execute {
                request: request.clone()
            })
            .is_err()
        );
        assert!(!target.exists());
    }
    assert!(!root.join("outside.md").exists());
    let log = fs::read_to_string(root.join("receipts.jsonl")).unwrap();
    assert!(!log.contains("must-not-appear"));
    assert!(!log.contains("Draft guide"));
    assert!(!log.contains("effect:"));
}

#[test]
fn checkout_revalidation_never_overwrites_local_edits_or_a_moved_base() {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().join("fixture");
    let mut host = Review::create(&root).unwrap();
    let first = &host.items[0];
    let request = first.request.clone();
    host.apply(Approve {
        digest: first.digest.clone(),
    })
    .unwrap();
    let target = root.join("sandbox/guide.md");
    fs::write(&target, "local edit").unwrap();
    assert!(host.apply(Execute { request }).is_err());
    assert_eq!(fs::read_to_string(&target).unwrap(), "local edit");
    let second = &host.items[1];
    let request = second.request.clone();
    host.apply(Approve {
        digest: second.digest.clone(),
    })
    .unwrap();
    fs::write(
        root.join("source/.git/worktrees/sandbox/HEAD"),
        "ref: refs/heads/main\n",
    )
    .unwrap();
    assert!(host.apply(Execute { request }).is_err());
    assert!(!root.join("sandbox/notes.md").exists());
}

#[test]
fn preview_is_read_only_and_denial_does_not_block_an_independent_effect() {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().join("fixture");
    let mut host = Review::create(&root).unwrap();
    let page = host.snapshot();
    assert_eq!(host.trace.len(), 2);
    for proposal in &page.items {
        assert!(proposal.inspection.starts_with("allow"));
        assert!(proposal.rule.starts_with("ask"));
        assert!(proposal.preview.starts_with("deny"));
        assert!(
            proposal
                .restricted
                .iter()
                .all(|(_, rule)| rule.starts_with("ask"))
        );
        assert!(proposal.item.rule("unknown", false).starts_with("deny"));
    }
    let guide = &page.items[0].item;
    host.apply(Deny {
        digest: guide.digest.clone(),
    })
    .unwrap();
    assert!(
        host.apply(Approve {
            digest: guide.digest.clone()
        })
        .is_err()
    );
    assert!(
        host.apply(Execute {
            request: guide.request.clone()
        })
        .is_err()
    );
    let notes = &page.items[1].item;
    host.apply(Approve {
        digest: notes.digest.clone(),
    })
    .unwrap();
    assert!(!root.join("sandbox/notes.md").exists());
    host.apply(Execute {
        request: notes.request.clone(),
    })
    .unwrap();
    assert!(
        host.apply(Execute {
            request: notes.request.clone()
        })
        .is_err()
    );
    assert_eq!(
        fs::read_to_string(root.join("sandbox/notes.md")).unwrap(),
        notes.request.contents
    );
    assert!(!root.join("source/notes.md").exists());
    drop(host);
    let log = fs::read_to_string(root.join("receipts.jsonl")).unwrap();
    assert_eq!(log.matches("effect:").count(), 1);
    assert!(log.contains("readback verified"));
    assert!(Review::create(&root).is_err());
}
