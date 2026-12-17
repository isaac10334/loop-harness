//! Each event carries its immutable after-image. The latest event per task
//! restores the projection; stream cursor and business revision are distinct.
use super::*;
use rusqlite::params;

const APPLICATION: i64 = 0x4c484231;
#[derive(Deserialize, Default)]
pub(super) struct Window {
    pub task: Option<i64>,
    pub before: Option<i64>,
}
#[derive(Serialize)]
pub(super) struct Page {
    pub tasks: Vec<Task>,
    pub cursor: i64,
    pub events: Vec<Event>,
    pub older: bool,
    fenced: bool,
}
#[derive(Serialize)]
pub(super) struct Event {
    pub seq: i64,
    task: i64,
    attempt: u32,
    message: String,
}

impl Board {
    pub(super) fn open(root: &Path) -> Result<Self> {
        let fresh = match std::fs::create_dir(root) {
            Ok(()) => true,
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => false,
            _ => return Err(Error::Storage),
        };
        let path = root.join("board.sqlite");
        if !fresh && !path.is_file() {
            return Err(Error::Storage);
        }
        let mut db = Connection::open(path)?;
        db.busy_timeout(Duration::ZERO)?;
        db.execute_batch(
            "PRAGMA locking_mode=EXCLUSIVE; PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL;",
        )?;
        let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Exclusive)?;
        if fresh {
            tx.pragma_update(None, "application_id", APPLICATION)?;
            tx.execute_batch("CREATE TABLE event(seq INTEGER PRIMARY KEY, task INTEGER NOT NULL, attempt INTEGER NOT NULL, message TEXT NOT NULL, snapshot TEXT NOT NULL);
                CREATE INDEX history ON event(task,seq);
                PRAGMA user_version=1;")?;
        } else if tx.query_row("PRAGMA application_id", [], |r| r.get::<_, i64>(0))? != APPLICATION
            || !matches!(
                tx.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))?,
                1 | 2
            )
        {
            return Err(Error::Storage);
        }
        if tx.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? == 1 {
            tx.execute_batch("CREATE TABLE fact(wake TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(wake,body));
                CREATE TABLE outbox(wake TEXT PRIMARY KEY NOT NULL, task INTEGER NOT NULL UNIQUE, consumed INTEGER NOT NULL CHECK(consumed IN(0,1)));
                PRAGMA user_version=2;")?;
        }
        let tasks=tx.prepare("SELECT snapshot FROM event WHERE seq IN (SELECT max(seq) FROM event GROUP BY task) ORDER BY task")?
            .query_map([],|r|r.get::<_,String>(0))?.map(|row| serde_json::from_str(&row?).map_err(|_|Error::Storage)).collect::<Result<Vec<Task>>>()?;
        tx.commit()?;
        let mut board = Self {
            db,
            root: root.into(),
            tasks,
            patches: HashMap::new(),
            fenced: false,
        };
        for mut task in board.tasks.clone() {
            let msg = match task.phase {
                Parked | Queued | CheckPassed | InReview if task.dependency.is_some() => {
                    board.reconcile(task)?;
                    continue;
                }
                Checking => {
                    task.phase = CheckFailed;
                    "Interrupted after consuming continuation; no automatic rerun"
                }
                Writing if task.verified(root) => {
                    task.phase = Evidence;
                    "Recovered: exact bytes, link and base PASS; attribution unconfirmed, no retry"
                }
                Writing => {
                    task.phase = Uncertain;
                    "Interrupted: missing or different disk evidence; retry prohibited"
                }
                Evidence | InReview if task.agent == Agent::Coder && !task.verified(root) => {
                    task.phase = Uncertain;
                    "Interrupted: reviewed bytes changed offline; dependents blocked"
                }
                Running | AwaitingApproval | Approved => {
                    task.phase = Interrupted;
                    "Host interrupted; attempt and unused grants fenced"
                }
                _ => continue,
            };
            board.save(task, msg)?;
        }
        Ok(board)
    }

    pub(super) fn save(&mut self, mut task: Task, message: &str) -> Result<()> {
        self.fenced = true;
        if message != "Stream" {
            task.revision = self.tasks.get(task.id - 1).map_or(1, |t| t.revision + 1)
        }
        let snapshot = serde_json::to_string(&task).map_err(|_| Error::Storage)?;
        let tx = self.db.transaction()?;
        if let Some(request) = &task.dependency {
            let previous = self.tasks.get(task.id - 1).map(|t| t.phase);
            match (previous, task.phase) {
                (Some(Parked), Queued) => {
                    tx.execute(
                        "INSERT INTO outbox(wake,task,consumed) VALUES(?,?,0)",
                        params![request.wake, task.id as i64],
                    )?;
                }
                (Some(Queued), Checking) => {
                    let claimed = tx.execute(
                        "UPDATE outbox SET consumed=1 WHERE wake=? AND task=? AND consumed=0",
                        params![request.wake, task.id as i64],
                    )?;
                    if claimed != 1 {
                        return Err(Error::Storage);
                    }
                }
                _ => {}
            }
        }
        tx.execute(
            "INSERT INTO event(task,attempt,message,snapshot) VALUES(?,?,?,?)",
            params![task.id as i64, task.attempt, message, snapshot],
        )?;
        tx.commit()?;
        if let Some(slot) = self.tasks.get_mut(task.id - 1) {
            *slot = task
        } else {
            self.tasks.push(task)
        }
        self.fenced = false;
        Ok(())
    }

    pub(super) fn page(&self, w: Window) -> Result<Page> {
        let cursor = self
            .db
            .query_row("SELECT coalesce(max(seq),0) FROM event", [], |r| r.get(0))?;
        let mut events=self.db.prepare_cached("SELECT seq,task,attempt,message FROM event WHERE (?1 IS NULL OR task=?1) AND seq<?2 AND message!='Stream' ORDER BY seq DESC LIMIT 9")?
            .query_map(params![w.task,w.before.unwrap_or(i64::MAX)],|r| Ok(Event{seq:r.get(0)?,task:r.get(1)?,attempt:r.get(2)?,message:r.get(3)?}))?.collect::<rusqlite::Result<Vec<_>>>()?;
        let older = events.len() > 8;
        events.truncate(8);
        Ok(Page {
            tasks: self.tasks.clone(),
            cursor,
            events,
            older,
            fenced: self.fenced,
        })
    }
}
