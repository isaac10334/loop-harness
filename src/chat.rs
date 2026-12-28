//! The service owns the turn. Views only read pages and submit versioned intents.
use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};
use std::{path::Path, time::Duration};

mod diagnostics;
const APPLICATION: i64 = 0x4c484331; // LHC1
const PAGE: usize = 8;

pub struct Chat(Connection);

#[derive(Debug)]
pub enum Error {
    Conflict,
    Invalid,
    Storage,
}

impl From<rusqlite::Error> for Error {
    fn from(_: rusqlite::Error) -> Self {
        Self::Storage
    }
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase", deny_unknown_fields)]
pub enum Command {
    Draft { revision: i64, text: String },
    Send { revision: i64, text: String },
    Stop { revision: i64, turn: i64 },
}

#[derive(Serialize, Debug)]
pub struct Page {
    revision: i64,
    draft: String,
    pub active: Option<i64>,
    pub model: Option<String>,
    pub root: Option<String>,
    turns: Vec<Turn>,
    older: bool,
}

#[derive(Serialize, Debug)]
struct Turn {
    id: i64,
    prompt: String,
    reply: String,
    status: String,
}

impl Chat {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        let mut db = Connection::open(path)?;
        db.busy_timeout(Duration::ZERO)?;
        // Keep exclusive ownership even between commits: a second process must
        // never declare a live turn interrupted. No background lease to renew.
        db.execute_batch("PRAGMA locking_mode=EXCLUSIVE; PRAGMA trusted_schema=OFF;")?;
        let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Exclusive)?;
        let application: i64 = tx.query_row("PRAGMA application_id", [], |r| r.get(0))?;
        let version: i64 = tx.query_row("PRAGMA user_version", [], |r| r.get(0))?;
        match (application, version) {
            (0, 0) if !tx.prepare("SELECT 1 FROM sqlite_schema")?.exists([])? => {
                tx.pragma_update(None, "application_id", APPLICATION)?;
                tx.execute_batch(
                    "CREATE TABLE conversation (
                        singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
                        revision INTEGER NOT NULL, draft TEXT NOT NULL);
                     INSERT INTO conversation VALUES (1, 0, '');
                     CREATE TABLE turn (
                        id INTEGER PRIMARY KEY, prompt TEXT NOT NULL,
                        reply TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN
                            ('streaming','complete','cancelled','interrupted')));
                     CREATE UNIQUE INDEX one_active ON turn(status) WHERE status='streaming';
                     PRAGMA user_version=1;",
                )?;
            }
            (APPLICATION, 1 | 2) => (),
            _ => return Err(rusqlite::Error::InvalidQuery),
        }
        diagnostics::migrate(&tx, version)?;
        tx.execute(
            "UPDATE turn SET status='interrupted' WHERE status='streaming'",
            [],
        )?;
        tx.commit()?;
        Ok(Self(db))
    }

    pub fn page(&self, before: Option<i64>) -> Result<Page, Error> {
        let (revision, draft) =
            self.0
                .query_row("SELECT revision,draft FROM conversation", [], |r| {
                    Ok((r.get(0)?, r.get(1)?))
                })?;
        let active = self
            .0
            .query_row("SELECT id FROM turn WHERE status='streaming'", [], |r| {
                r.get(0)
            })
            .optional()?;
        let mut query = self.0.prepare_cached(
            "SELECT id,prompt,reply,status FROM turn WHERE id < ? ORDER BY id DESC LIMIT ?",
        )?;
        let mut turns = query
            .query_map(
                params![before.unwrap_or(i64::MAX), (PAGE + 1) as i64],
                |r| {
                    Ok(Turn {
                        id: r.get(0)?,
                        prompt: r.get(1)?,
                        reply: r.get(2)?,
                        status: r.get(3)?,
                    })
                },
            )?
            .collect::<Result<Vec<_>, _>>()?;
        let older = turns.len() > PAGE;
        turns.truncate(PAGE);
        turns.reverse();
        Ok(Page {
            revision,
            draft,
            active,
            turns,
            older,
            model: None,
            root: None,
        })
    }

    pub fn append(&self, id: i64, text: String, status: &str) -> Result<(), Error> {
        if self.0.execute(
            "UPDATE turn SET reply=reply || ?, status=? WHERE id=? AND status='streaming'",
            params![text, status, id],
        )? != 1
        {
            return Err(Error::Conflict);
        }
        Ok(())
    }

    pub fn apply(&mut self, command: Command) -> Result<(), Error> {
        let tx = self.0.transaction()?;
        // Stream progress never invalidates an edit. All view mutations do.
        let revision = match &command {
            Command::Draft { revision, text } | Command::Send { revision, text } => {
                // Bound escaped JSON too, so even a full page fits one Loop UI frame.
                if text.encode_utf16().count() > 1024
                    || text
                        .chars()
                        .any(|c| c.is_control() && !matches!(c, '\n' | '\t'))
                {
                    return Err(Error::Invalid);
                }
                revision
            }
            Command::Stop { revision, .. } => revision,
        };
        if tx.execute(
            "UPDATE conversation SET revision=revision+1 WHERE revision=?",
            [revision],
        )? != 1
        {
            return Err(Error::Conflict);
        }
        match command {
            Command::Draft { text, .. } => {
                tx.execute("UPDATE conversation SET draft=?", [text])?;
            }
            Command::Send { text, .. } => {
                if text.trim().is_empty() {
                    return Err(Error::Invalid);
                }
                if tx
                    .prepare("SELECT 1 FROM turn WHERE status='streaming'")?
                    .exists([])?
                {
                    return Err(Error::Conflict);
                }
                tx.execute(
                    "INSERT INTO turn(prompt,reply,status) VALUES (?, '', 'streaming')",
                    [text],
                )?;
                tx.execute("UPDATE conversation SET draft=''", [])?;
            }
            Command::Stop { turn, .. } => {
                if tx.execute(
                    "UPDATE turn SET status='cancelled' WHERE id=? AND status='streaming'",
                    [turn],
                )? != 1
                {
                    return Err(Error::Conflict);
                }
            }
        }
        tx.commit()?;
        Ok(())
    }

    // No detached producer, unbounded queue or pending callback: each tick
    // advances only the still-active turn, under the same lock as cancellation.
    pub fn tick(&self) -> Result<(), Error> {
        let active = self
            .0
            .query_row(
                "SELECT id,prompt,reply FROM turn WHERE status='streaming'",
                [],
                |r| {
                    Ok((
                        r.get::<_, i64>(0)?,
                        r.get::<_, String>(1)?,
                        r.get::<_, String>(2)?,
                    ))
                },
            )
            .optional()?;
        if let Some((id, prompt, reply)) = active {
            let answer = fixture(&prompt);
            let rest = answer.strip_prefix(&reply).ok_or(Error::Storage)?;
            let chunk = rest.split_inclusive(' ').next().unwrap_or_default();
            let status = if chunk == rest {
                "complete"
            } else {
                "streaming"
            };
            self.0.execute(
                "UPDATE turn SET reply=reply || ?,status=? WHERE id=? AND status='streaming'",
                params![chunk, status, id],
            )?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests;

fn fixture(prompt: &str) -> String {
    match prompt.trim() {
        "/help" => "Try /count followed by a sentence to count words, or send a note to get a local summary of its length. Stop keeps the partial answer. Your next draft is saved separately.".into(),
        text if text.starts_with("/count ") => format!("I counted {} words after /count, splitting at whitespace. This result was computed locally. I did not read any files or contact a provider.", text[7..].split_whitespace().count()),
        text => format!("Your note has {} words and {} characters. This is a deterministic local reply, not a model. I can count text but cannot run tools or edit files. Send /help for examples.", text.split_whitespace().count(), text.chars().count()),
    }
}
