#![forbid(unsafe_code)]
mod backend;
mod chat;
use backend::{Backend, Work};

mod observer;

use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, Query, Request, State},
    http::{HeaderValue, StatusCode, header},
    middleware::{self, Next},
    response::{Html, IntoResponse, Response},
    routing::get,
};
use chat::{Chat, Command, Error, Page};
use serde::Deserialize;
use std::{
    net::Ipv4Addr,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{net::TcpListener, time};

#[derive(Clone)]
struct Database(Arc<Mutex<Chat>>);

impl Database {
    async fn run<T: Send + 'static>(
        &self,
        work: impl FnOnce(&mut Chat) -> Result<T, Error> + Send + 'static,
    ) -> Result<T, Error> {
        let db = self.0.clone();
        tokio::task::spawn_blocking(move || {
            let mut chat = db.lock().map_err(|_| Error::Storage)?;
            work(&mut chat)
        })
        .await
        .map_err(|_| Error::Storage)?
    }
}

impl IntoResponse for Error {
    fn into_response(self) -> Response {
        match self {
            Self::Conflict => StatusCode::CONFLICT,
            Self::Invalid => StatusCode::UNPROCESSABLE_ENTITY,
            Self::Storage => StatusCode::INTERNAL_SERVER_ERROR,
        }
        .into_response()
    }
}

#[derive(Deserialize)]
struct Cursor {
    before: Option<i64>,
    room: Option<u8>,
}

struct Room {
    db: Database,
    worker: Mutex<Option<tokio::task::AbortHandle>>,
}
struct Desk {
    rooms: Vec<Room>,
    backend: Option<Backend>,
}
impl Desk {
    fn room(&self, c: &Cursor) -> Result<&Room, Error> {
        self.rooms
            .get(usize::from(c.room.unwrap_or(1)).wrapping_sub(1))
            .ok_or(Error::Invalid)
    }
    fn present(&self, mut page: Page) -> Json<Page> {
        if let Some(b) = &self.backend {
            page.model = Some(b.label());
            page.root = b.tool.as_ref().map(|t| t.root.clone());
        }
        Json(page)
    }
}
async fn read(State(desk): State<Arc<Desk>>, Query(c): Query<Cursor>) -> Result<Json<Page>, Error> {
    desk.room(&c)?
        .db
        .run(move |chat| chat.page(c.before))
        .await
        .map(|p| desk.present(p))
}
#[derive(Deserialize)]
#[serde(untagged)]
enum Intent {
    Chat(Command),
    Tool(Approval),
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Approval {
    revision: i64,
    approve_task_list: String,
}
async fn change(
    State(desk): State<Arc<Desk>>,
    Query(c): Query<Cursor>,
    Json(intent): Json<Intent>,
) -> Result<Json<Page>, Error> {
    let db = desk.room(&c)?.db.clone();
    db.run(move |chat| {
        let room = desk.room(&c)?;
        let (command, inspect) = match intent {
            Intent::Chat(Command::Brief { .. }) if desk.backend.is_none() => {
                return Err(Error::Invalid);
            }
            Intent::Chat(cmd) => (cmd, false),
            Intent::Tool(a) => {
                let tool = desk
                    .backend
                    .as_ref()
                    .and_then(|b| b.tool.as_ref())
                    .ok_or(Error::Invalid)?;
                if a.approve_task_list != tool.root {
                    return Err(Error::Invalid);
                }
                (
                    Command::Send {
                        revision: a.revision,
                        text: format!("Approved: loop task list --root {:?} --json", tool.root),
                    },
                    true,
                )
            }
        };
        let stop = matches!(command, Command::Stop { .. });
        let mut worker = room.worker.lock().map_err(|_| Error::Storage)?;
        let prompt = chat.commit(command, !inspect && desk.backend.is_some())?;
        let work = if inspect {
            Some(Work::Inspect)
        } else {
            prompt.map(Work::Prompt)
        };
        let page = chat.page(None)?;
        if stop && let Some(handle) = worker.take() {
            handle.abort()
        }
        if let Some(work) = work {
            let id = page.active.ok_or(Error::Storage)?;
            let db = room.db.clone();
            let owner = desk.clone();
            *worker = Some(
                tokio::spawn(async move {
                    let backend = owner.backend.as_ref().expect("configured");
                    if !matches!(
                        time::timeout(Duration::from_secs(125), backend.run(work, &db, id)).await,
                        Ok(Ok(()))
                    ) {
                        let _ = db
                            .run(move |chat| chat.append(id, String::new(), "interrupted"))
                            .await;
                    }
                })
                .abort_handle(),
            );
        }
        Ok(desk.present(page))
    })
    .await
}

#[derive(Clone)]
struct Access {
    authority: String,
    bearer: String,
}

async fn protect(State(access): State<Access>, request: Request, next: Next) -> Response {
    let headers = request.headers();
    if headers
        .get(header::HOST)
        .is_none_or(|host| host != &access.authority)
        || headers
            .get(header::ORIGIN)
            .is_some_and(|v| v != &format!("http://{}", access.authority))
        || (request.uri().path() == "/chat"
            && headers
                .get(header::AUTHORIZATION)
                .is_none_or(|v| v != &access.bearer))
    {
        return StatusCode::FORBIDDEN.into_response();
    }
    let mut response = next.run(request).await;
    let headers = response.headers_mut();
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    headers.insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("no-referrer"),
    );
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    headers.insert(header::CONTENT_SECURITY_POLICY, HeaderValue::from_static(
        "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    ));
    response
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    #[cfg(not(feature = "packaged"))]
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let path = match std::env::args_os().skip(1).collect::<Vec<_>>().as_slice() {
        #[cfg(feature = "packaged")]
        [] => return Err("Choose a private database: loop-harness --db PATH".into()),
        #[cfg(not(feature = "packaged"))]
        [] => {
            std::fs::create_dir_all(root.join("local"))?;
            root.join("local/chat.sqlite")
        }
        [flag, path] if flag == "--db" => PathBuf::from(path),
        _ => return Err("usage: loop-harness [--db PATH]".into()),
    };
    #[cfg(feature = "packaged")]
    let script = include_str!("../ui/dist/chat.js");
    #[cfg(not(feature = "packaged"))]
    let script = std::fs::read_to_string(root.join("ui/dist/chat.js"))
        .map_err(|_| "Build the trusted browser adapter first: npm --prefix ui run build")?;
    let chat = Chat::open(&path).map_err(
        |_| "Cannot open this chat database. Check its format and stop any other owner first.",
    )?;
    let db = Database(Arc::new(Mutex::new(chat)));
    let backend = Backend::configure()?;
    let offline = backend.is_none();
    let mut rooms = vec![Room {
        db: db.clone(),
        worker: Mutex::new(None),
    }];
    if !offline {
        let mut other = path.into_os_string();
        other.push(".second");
        let second = Chat::open(std::path::Path::new(&other))?;
        rooms.push(Room {
            db: Database(Arc::new(Mutex::new(second))),
            worker: Mutex::new(None),
        });
    }
    let desk = Arc::new(Desk { rooms, backend });
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await?;
    let authority = listener.local_addr()?.to_string();
    let mut random = [0; 32];
    getrandom::fill(&mut random).map_err(|_| "Cannot create a session secret")?;
    let token = random
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();
    let access = Access {
        authority: authority.clone(),
        bearer: format!("Bearer {token}"),
    };
    let app = Router::new()
        .route(
            "/",
            get(|| async { Html(include_str!("../ui/index.html")) }),
        )
        .route(
            "/chat.js",
            get(move || async move { ([(header::CONTENT_TYPE, "text/javascript")], script) }),
        )
        .route(
            "/chat.css",
            get(|| async {
                (
                    [(header::CONTENT_TYPE, "text/css")],
                    include_str!("../ui/chat.css"),
                )
            }),
        )
        .route("/chat", get(read).post(change))
        .merge(observer::routes(access.clone()))
        .layer(DefaultBodyLimit::max(16 * 1024))
        .layer(middleware::from_fn_with_state(access, protect))
        .with_state(desk);
    // The fragment is never part of an HTTP request. Keep this terminal private.
    println!("Open privately: http://{authority}/#{token}");
    let mut ticks = time::interval(Duration::from_millis(160));
    ticks.set_missed_tick_behavior(time::MissedTickBehavior::Skip);
    let server = axum::serve(listener, app).with_graceful_shutdown(async {
        let _ = tokio::signal::ctrl_c().await;
    });
    tokio::select! {
        result = server => result?,
        _ = async {
            loop {
                ticks.tick().await;
                if db.run(|chat| chat.tick()).await.is_err() { break; }
            }
        }, if offline => return Err("Stream storage failure; restart to recover the last committed state".into()),
    }
    Ok(())
}
