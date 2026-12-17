use super::*;
use std::fs;
use tempfile::tempdir;

impl Workspace {
    fn issue(&mut self, action: Action) -> Result<()> {
        self.change(Command {
            workspace: self.inventory.workspace.clone(),
            revision: self.inventory.revision,
            action,
        })
    }
    fn notes(&self) -> String {
        self.inventory.assets[1].id.clone()
    }
}

#[test]
fn cross_workspace_revocation_and_writer_conflict_never_mutate_inventory() {
    let dir = tempdir().unwrap();
    let mut a = Workspace::open(&dir.path().join("first"), None).unwrap();
    let b = Workspace::open(&dir.path().join("other"), None).unwrap();
    let binding = a.notes();
    let import = || Action::Import {
        binding: binding.clone(),
    };
    assert_eq!(a.issue(import()), Err(DENIED));
    assert_eq!(a.issue(Action::Grant { binding: b.notes() }), Err(DENIED));
    assert_eq!(
        a.change(Command {
            workspace: b.inventory.workspace.clone(),
            revision: 1,
            action: Action::Grant {
                binding: binding.clone()
            }
        }),
        Err(DENIED)
    );
    a.issue(Action::Grant {
        binding: binding.clone(),
    })
    .unwrap();
    assert_eq!(
        a.issue(Action::Import {
            binding: a.inventory.assets[2].id.clone()
        }),
        Err(DENIED)
    );
    a.issue(import()).unwrap();
    let asset = a.inventory.assets[3].id.clone();
    let replace = || Action::Replace {
        asset: asset.clone(),
        text: "local draft".into(),
    };
    assert_eq!(a.issue(replace()), Err(STALE));
    let saved = a.inventory.clone();
    let previous = a.view().unwrap().controls[3].preview.clone().unwrap();
    assert_eq!(saved, a.inventory);
    a.issue(import()).unwrap();
    assert_eq!(
        a.issue(Action::Accept {
            asset: asset.clone(),
            preview: previous
        }),
        Err(STALE)
    );
    let preview = a.view().unwrap().controls[3].preview.clone().unwrap();
    a.issue(Action::Accept {
        asset: asset.clone(),
        preview,
    })
    .unwrap();
    a.issue(replace()).unwrap();
    let local = a.inventory.clone();
    assert_eq!(a.issue(import()), Err(STALE));
    assert_eq!(a.inventory, local);
    a.issue(Action::Revoke {
        binding: binding.clone(),
    })
    .unwrap();
    assert_eq!(a.issue(import()), Err(DENIED));
}

#[test]
fn archive_is_portable_data_without_grants_and_desk_removal_is_not_asset_deletion() {
    let dir = tempdir().unwrap();
    let root = dir.path().join("first");
    let file = dir.path().join("backup.json");
    let mut a = Workspace::open(&root, None).unwrap();
    assert!(Workspace::open(&root, None).is_err());
    let binding = a.notes();
    a.issue(Action::Grant {
        binding: binding.clone(),
    })
    .unwrap();
    a.issue(Action::Import {
        binding: binding.clone(),
    })
    .unwrap();
    a.issue(Action::Capture {
        text: "Shared note".into(),
    })
    .unwrap();
    let asset = a.inventory.assets.last().unwrap().id.clone();
    a.issue(Action::Pin {
        asset: asset.clone(),
        present: true,
    })
    .unwrap();
    let data = a.inventory.clone();
    drop(a);
    export(&root, &file).unwrap();
    assert!(export(&root, &file).is_err());
    assert!(restore(&file, &root).is_err());
    let other = dir.path().join("restored");
    restore(&file, &other).unwrap();
    for path in [&root, &other] {
        let mut ws = Workspace::open(path, None).unwrap();
        assert_eq!(ws.inventory, data);
        assert!(ws.grants.is_empty());
        assert_eq!(
            ws.issue(Action::Import {
                binding: binding.clone()
            }),
            Err(DENIED)
        );
        ws.issue(Action::Pin {
            asset: asset.clone(),
            present: false,
        })
        .unwrap();
        assert_eq!(
            ws.inventory.get(&asset).unwrap().body,
            Body::Capture {
                text: "Shared note".into()
            }
        );
    }
    let original = fs::read_to_string(&file).unwrap();
    assert!(!original.contains("grants"));
    let bad = dir.path().join("rejected");
    for tampered in [
        original.replace("Shared note", "different"),
        original.replacen('{', "{\"grants\":[],", 1),
    ] {
        fs::write(&file, tampered).unwrap();
        assert!(restore(&file, &bad).is_err());
        assert!(!bad.exists());
    }
}

#[test]
fn structural_validation_and_disk_failures_are_fail_closed() {
    let dir = tempdir().unwrap();
    let mut w = Workspace::open(&dir.path().join("new"), None).unwrap();
    let mut forged = w.inventory.clone();
    forged.assets.push(forged.assets[0].clone());
    assert!(forged.validate().is_err());
    let mut forged = w.inventory.clone();
    forged.assets[0].body = Body::Panel {
        refs: vec![id().unwrap()],
    };
    assert!(forged.validate().is_err());
    assert!(
        w.issue(Action::Capture {
            text: "x".repeat(513)
        })
        .is_err()
    );
    w.db.execute_batch("CREATE TEMP TRIGGER fail BEFORE UPDATE ON inventory BEGIN SELECT raise(ABORT,'fault'); END;").unwrap();
    assert_eq!(w.issue(Action::Grant { binding: w.notes() }), Err(STORAGE));
    assert!(w.grants.is_empty());
    assert_eq!(w.inventory.revision, 1);
}
