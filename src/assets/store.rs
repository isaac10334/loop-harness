//! One bounded, atomic inventory per SQLite file. Import is data only: neither
//! connector credentials nor pending decisions have a portable representation.
use super::*;
use std::{
    fs,
    io::{Read, Write},
    time::Duration,
};
const APPLICATION: i64 = 0x4c484131;
const MAX: u64 = 128 * 1024;

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Backup {
    inventory: Inventory,
    sha256: String,
}

fn valid_id(s: &str) -> bool {
    s.len() == 32
        && s.bytes()
            .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}
fn valid_text(s: &str) -> bool {
    !s.trim().is_empty() && s.len() <= 512 && !s.chars().any(|c| c.is_control() && c != '\n')
}
impl Inventory {
    pub(super) fn validate(&self) -> Result<()> {
        if self.format != 1
            || !valid_id(&self.workspace)
            || !(1..=9_007_199_254_740_991).contains(&self.revision)
            || self.assets.len() > CAPACITY
        {
            return Err(INVALID);
        }
        let mut keys = BTreeSet::new();
        let mut sources = BTreeSet::new();
        let mut adapters = BTreeSet::new();
        let mut panels = 0;
        let mut receipts = BTreeSet::new();
        for a in &self.assets {
            if !(1..=self.revision).contains(&a.revision) || !valid_id(&a.id) || !keys.insert(&a.id)
            {
                return Err(INVALID);
            }
            match (&a.body, &a.origin, a.owner) {
                (Body::Capture { text }, None, Owner::Workspace | Owner::Archive)
                    if valid_text(text) => {}
                (Body::Panel { refs }, None, Owner::Workspace) => {
                    panels += 1;
                    let mut seen = BTreeSet::new();
                    for r in refs {
                        if !seen.insert(r) || r == &a.id || self.get(r).is_err() {
                            return Err(INVALID);
                        }
                    }
                }
                (Body::Binding { adapter }, None, Owner::Workspace)
                    if adapters.insert(*adapter) => {}
                (Body::Artifact { of, sha256 }, Some(origin), Owner::Archive)
                    if of == origin && receipts.insert(of) =>
                {
                    let original = self.get(of)?;
                    if !matches!(
                        original.body,
                        Body::Document { .. } | Body::Repository { .. }
                    ) || sha256.len() != 64
                        || !sha256.bytes().all(|b| b.is_ascii_hexdigit())
                        || (original.owner == Owner::Connector
                            && &digest(&original.body)? != sha256)
                    {
                        return Err(INVALID);
                    }
                }
                (Body::Document { text }, Some(origin), _)
                    if valid_text(text)
                        && self.adapter(origin)? == Adapter::Notes
                        && sources.insert(origin) => {}
                (Body::Repository { label }, Some(origin), Owner::Connector)
                    if self.adapter(origin)? == Adapter::Catalog
                        && valid_text(label)
                        && sources.insert(origin) => {}
                _ => return Err(INVALID),
            }
        }
        if panels != 1 || adapters.len() != 2 || receipts.len() != sources.len() {
            return Err(INVALID);
        }
        Ok(())
    }
}

impl Workspace {
    pub(super) fn open(root: &Path, restore: Option<Inventory>) -> Result<Self> {
        let file = root.join("inventory.sqlite");
        let fresh = match fs::create_dir(root) {
            Ok(()) => true,
            Err(e)
                if e.kind() == std::io::ErrorKind::AlreadyExists
                    && restore.is_none()
                    && file.is_file() =>
            {
                false
            }
            _ => return Err(STORAGE),
        };
        let mut db = Connection::open(file).map_err(|_| STORAGE)?;
        db.busy_timeout(Duration::ZERO).map_err(|_| STORAGE)?;
        db.execute_batch(
            "PRAGMA locking_mode=EXCLUSIVE; PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL;",
        )
        .map_err(|_| STORAGE)?;
        let tx = db
            .transaction_with_behavior(rusqlite::TransactionBehavior::Exclusive)
            .map_err(|_| STORAGE)?;
        let inventory = if fresh {
            let initial = match restore {
                Some(data) => data,
                None => Inventory::new()?,
            };
            tx.pragma_update(None, "application_id", APPLICATION)
                .map_err(|_| STORAGE)?;
            tx.execute_batch("PRAGMA user_version=1; CREATE TABLE inventory(id INTEGER PRIMARY KEY CHECK(id=1), state TEXT NOT NULL);").map_err(|_|STORAGE)?;
            tx.execute(
                "INSERT INTO inventory VALUES(1,?)",
                [serde_json::to_string(&initial).map_err(|_| INVALID)?],
            )
            .map_err(|_| STORAGE)?;
            initial
        } else {
            if tx
                .query_row("PRAGMA application_id", [], |r| r.get::<_, i64>(0))
                .map_err(|_| STORAGE)?
                != APPLICATION
                || tx
                    .query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
                    .map_err(|_| STORAGE)?
                    != 1
            {
                return Err(INVALID);
            }
            let state: String = tx
                .query_row(
                    "SELECT state FROM inventory WHERE id=1 AND length(state) <= ?",
                    [MAX as i64],
                    |r| r.get(0),
                )
                .map_err(|_| STORAGE)?;
            serde_json::from_str(&state).map_err(|_| INVALID)?
        };
        inventory.validate()?;
        tx.commit().map_err(|_| STORAGE)?;
        Ok(Self {
            db,
            inventory,
            grants: BTreeSet::new(),
        })
    }
    pub(super) fn persist(&self, next: &Inventory) -> Result<()> {
        next.validate()?;
        let state = serde_json::to_string(next).map_err(|_| INVALID)?;
        if self
            .db
            .execute("UPDATE inventory SET state=? WHERE id=1", [state])
            .map_err(|_| STORAGE)?
            != 1
        {
            return Err(STORAGE);
        }
        Ok(())
    }
}

pub fn export(root: &Path, file: &Path) -> Result<()> {
    if !root.join("inventory.sqlite").is_file() {
        return Err(INVALID);
    }
    let inventory = Workspace::open(root, None)?.inventory;
    let bytes = serde_json::to_vec(&Backup {
        sha256: digest(&inventory)?,
        inventory,
    })
    .map_err(|_| INVALID)?;
    let mut out = fs::File::create_new(file).map_err(|_| STORAGE)?;
    out.write_all(&bytes)
        .and_then(|_| out.sync_all())
        .map_err(|_| STORAGE)
}

pub fn restore(file: &Path, root: &Path) -> Result<()> {
    if !fs::symlink_metadata(file).is_ok_and(|m| m.is_file() && m.len() <= MAX) {
        return Err(INVALID);
    }
    let mut bytes = Vec::new();
    fs::File::open(file)
        .map_err(|_| STORAGE)?
        .take(MAX + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| STORAGE)?;
    let backup: Backup = serde_json::from_slice(&bytes).map_err(|_| INVALID)?;
    if bytes.len() > MAX as usize || digest(&backup.inventory)? != backup.sha256 {
        return Err(INVALID);
    }
    backup.inventory.validate()?;
    Workspace::open(root, Some(backup.inventory))?;
    Ok(())
}
