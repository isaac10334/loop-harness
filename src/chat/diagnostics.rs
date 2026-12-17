//! Only whitelisted operational metadata crosses the diagnostics socket. The
//! local worker has no tokenizer; synthetic usage is a separate opt-in ledger.
use super::{Chat, Error};
use rusqlite::{OptionalExtension, Transaction, params};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub(super) fn migrate(tx: &Transaction<'_>, version: i64) -> rusqlite::Result<()> {
    if version < 2 {
        tx.execute_batch(
            "CREATE TABLE sample (seq INTEGER PRIMARY KEY, payload TEXT NOT NULL);
            CREATE TABLE observation (id INTEGER PRIMARY KEY, opened INTEGER NOT NULL,
                closed INTEGER, reason TEXT);
            CREATE TABLE progress (id INTEGER PRIMARY KEY CHECK(id=1), observed INTEGER);
            INSERT INTO progress VALUES (1,NULL);
            CREATE TRIGGER start_progress AFTER INSERT ON turn BEGIN
              UPDATE progress SET observed=unixepoch(); END;
            CREATE TRIGGER update_progress AFTER UPDATE OF reply ON turn
              WHEN OLD.reply <> NEW.reply BEGIN
              UPDATE progress SET observed=unixepoch(); END;
            PRAGMA user_version=2;",
        )?;
    }
    // Exclusive ownership was acquired first. A dead process cannot attest to
    // the time of a disconnect: record when the loss was detected instead.
    tx.execute(
        "UPDATE observation SET closed=unixepoch(), reason='restart detected' WHERE closed IS NULL",
        [],
    )?;
    Ok(())
}

#[derive(Debug, Serialize, Deserialize, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "snake_case")]
enum Lane {
    Lead,
    Checker,
    Scout,
}
impl Lane {
    fn identity(self) -> (&'static str, &'static str, &'static str) {
        match self {
            Self::Lead => ("Amber", "Lead", "Review"),
            Self::Checker => ("Blue", "Lead / Checker", "Review"),
            Self::Scout => ("Slate", "Scout", "Inventory"),
        }
    }
}
#[derive(Debug, Serialize, Deserialize, Default, PartialEq, Clone, Copy)]
struct Usage {
    cached: u64,
    uncached: u64,
    output: u64,
}
impl Usage {
    fn add(&mut self, delta: Self) {
        self.cached += delta.cached;
        self.uncached += delta.uncached;
        self.output += delta.output;
    }
    // Sample prices in millionths of a USD per token, not billing data.
    fn estimate(self) -> u64 {
        self.cached + 2 * self.uncached + 5 * self.output
    }
}
#[derive(Debug, Serialize, Deserialize, PartialEq, Clone, Copy)]
enum Event {
    Usage {
        lane: Lane,
        delta: Option<Usage>,
        window: Option<(u32, u32)>,
    },
    Compaction {
        lane: Lane,
        before: u32,
        after: u32,
        checkpoint: Option<u32>,
    },
    Finished {
        lane: Lane,
    },
}
use Event::{Compaction, Finished, Usage as Count};
use Lane::{Checker, Lead, Scout};
// Interleaved explicit deltas, never a parent subtotal plus child work.
const FIXTURE: [Event; 9] = [
    Count {
        lane: Lead,
        delta: Some(Usage {
            cached: 890_000,
            uncached: 110_000,
            output: 22_000,
        }),
        window: Some((112_000, 128_000)),
    },
    Count {
        lane: Checker,
        delta: Some(Usage {
            cached: 60_000,
            uncached: 10_000,
            output: 3_000,
        }),
        window: Some((30_000, 64_000)),
    },
    Count {
        lane: Scout,
        delta: None,
        window: None,
    },
    Compaction {
        lane: Lead,
        before: 112_000,
        after: 18_000,
        checkpoint: Some(41),
    },
    Count {
        lane: Lead,
        delta: Some(Usage {
            cached: 95_000,
            uncached: 5_000,
            output: 2_000,
        }),
        window: Some((120_000, 128_000)),
    },
    Finished { lane: Checker },
    Compaction {
        lane: Lead,
        before: 120_000,
        after: 24_000,
        checkpoint: None,
    },
    Finished { lane: Scout },
    Finished { lane: Lead },
];

#[derive(Debug, Serialize, Default)]
struct Row {
    provider: &'static str,
    agent: &'static str,
    task: &'static str,
    usage: Option<Usage>,
    window: Option<(u32, u32)>,
    finished: bool,
}
#[derive(Debug, Serialize)]
struct Receipt {
    seq: usize,
    agent: &'static str,
    before: u32,
    after: u32,
    checkpoint: Option<u32>,
}
#[derive(Debug, Serialize, Default)]
struct Task {
    complete: bool,
    estimate_micros: Option<u64>,
}
#[derive(Debug, Serialize, Default)]
struct Sample {
    through: usize,
    known: Usage,
    missing: usize,
    lanes: BTreeMap<Lane, Row>,
    tasks: BTreeMap<&'static str, Task>,
    timeline: Vec<Receipt>,
}
impl Sample {
    fn project(events: &[Event]) -> Result<Self, Error> {
        let mut sample = Self {
            through: events.len(),
            ..Self::default()
        };
        for (i, event) in events.iter().enumerate() {
            match *event {
                Count {
                    lane,
                    delta,
                    window,
                } => {
                    let (provider, agent, task) = lane.identity();
                    let row = sample.lanes.entry(lane).or_insert(Row {
                        provider,
                        agent,
                        task,
                        ..Row::default()
                    });
                    row.window = window;
                    if let Some(delta) = delta {
                        sample.known.add(delta);
                        row.usage.get_or_insert_default().add(delta);
                    } else {
                        sample.missing += 1;
                    }
                }
                Compaction {
                    lane,
                    before,
                    after,
                    checkpoint,
                } => {
                    let row = sample.lanes.get_mut(&lane).ok_or(Error::Storage)?;
                    let (used, cap) = row.window.ok_or(Error::Storage)?;
                    if used != before || after >= before {
                        return Err(Error::Storage);
                    }
                    row.window = Some((after, cap));
                    sample.timeline.push(Receipt {
                        seq: i + 1,
                        agent: row.agent,
                        before,
                        after,
                        checkpoint,
                    });
                }
                Finished { lane } => {
                    sample.lanes.get_mut(&lane).ok_or(Error::Storage)?.finished = true
                }
            }
        }
        for row in sample.lanes.values() {
            let task = sample.tasks.entry(row.task).or_insert(Task {
                complete: true,
                estimate_micros: Some(0),
            });
            task.complete &= row.finished;
            task.estimate_micros = task
                .estimate_micros
                .zip(row.usage)
                .map(|(sum, u)| sum + u.estimate());
        }
        for task in sample.tasks.values_mut() {
            if !task.complete {
                task.estimate_micros = None
            }
        }
        Ok(sample)
    }
}

#[derive(Debug, Serialize)]
struct Progress {
    turn: i64,
    status: String,
    characters: i64,
    observed: Option<i64>,
}
#[derive(Debug, Serialize)]
struct SocketRecord {
    id: i64,
    opened: i64,
    closed: Option<i64>,
    reason: Option<String>,
}
#[derive(Debug, Serialize)]
pub(crate) struct Report {
    captured_ms: u128,
    progress: Option<Progress>,
    connections: Vec<SocketRecord>,
    sample: Sample,
}

impl Chat {
    pub(crate) fn connected(&self) -> Result<i64, Error> {
        self.0
            .execute("INSERT INTO observation(opened) VALUES(unixepoch())", [])?;
        Ok(self.0.last_insert_rowid())
    }
    pub(crate) fn disconnected(&self, id: i64) -> Result<(), Error> {
        self.0.execute("UPDATE observation SET closed=unixepoch(),reason='disconnected' WHERE id=? AND closed IS NULL",[id])?;
        Ok(())
    }
    // The socket can request only a fixed prefix of the public example. An
    // overlapping replay after an ambiguous disconnect cannot add work twice.
    pub(crate) fn replay(&mut self, through: usize) -> Result<(), Error> {
        if !matches!(through, 3 | 4 | 9) {
            return Err(Error::Invalid);
        }
        let tx = self.0.transaction()?;
        for (i, event) in FIXTURE[..through].iter().enumerate() {
            let payload = serde_json::to_string(event).map_err(|_| Error::Storage)?;
            let seq = i as i64 + 1;
            if tx.execute(
                "INSERT INTO sample(seq,payload) VALUES(?,?) ON CONFLICT(seq) DO NOTHING",
                params![seq, payload],
            )? == 0
                && !tx
                    .prepare("SELECT 1 FROM sample WHERE seq=? AND payload=?")?
                    .exists(params![seq, payload])?
            {
                return Err(Error::Conflict);
            }
        }
        tx.commit()?;
        Ok(())
    }
    pub(crate) fn report(&self) -> Result<Report, Error> {
        let captured_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(|_| Error::Storage)?
            .as_millis();
        let progress = self
            .0
            .query_row(
                "SELECT turn.id,status,length(reply),observed
             FROM turn CROSS JOIN progress ORDER BY turn.id DESC LIMIT 1",
                [],
                |row| {
                    Ok(Progress {
                        turn: row.get(0)?,
                        status: row.get(1)?,
                        characters: row.get(2)?,
                        observed: row.get(3)?,
                    })
                },
            )
            .optional()?;
        let connections = self
            .0
            .prepare_cached(
                "SELECT id,opened,closed,reason FROM observation ORDER BY id DESC LIMIT 6",
            )?
            .query_map([], |r| {
                Ok(SocketRecord {
                    id: r.get(0)?,
                    opened: r.get(1)?,
                    closed: r.get(2)?,
                    reason: r.get(3)?,
                })
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        let mut query = self
            .0
            .prepare_cached("SELECT seq,payload FROM sample ORDER BY seq LIMIT 10")?;
        let mut events = vec![];
        for row in query.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))? {
            let (seq, payload) = row?;
            let event: Event = serde_json::from_str(&payload).map_err(|_| Error::Storage)?;
            if seq != events.len() as i64 + 1 || Some(&event) != FIXTURE.get(events.len()) {
                return Err(Error::Storage);
            }
            events.push(event);
        }
        Ok(Report {
            captured_ms,
            progress,
            connections,
            sample: Sample::project(&events)?,
        })
    }
}

#[cfg(test)]
mod tests;
