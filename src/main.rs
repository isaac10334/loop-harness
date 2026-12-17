#![forbid(unsafe_code)]
mod chat;
mod review;

// Library mode has its own storage and never mounts conversation or tool routes.
mod assets;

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
}

async fn read(
    State(db): State<Database>,
    Query(cursor): Query<Cursor>,
) -> Result<Json<Page>, Error> {
    db.run(move |chat| chat.page(cursor.before).map(Json)).await
}

async fn change(
    State(db): State<Database>,
    Json(command): Json<Command>,
) -> Result<Json<Page>, Error> {
    db.run(move |chat| {
        chat.apply(command)?;
        chat.page(None).map(Json)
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
        || (!matches!(request.uri().path(), "/" | "/chat.js" | "/chat.css")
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
    use std::path::Path;
    match std::env::args_os().skip(1).collect::<Vec<_>>().as_slice() {
        [flag, path] if flag == "--assets" => {
            let script = std::fs::read_to_string(
                Path::new(env!("CARGO_MANIFEST_DIR")).join("ui/dist/assets.js"),
            )
            .map_err(|_| "Build the asset view: npm --prefix ui run build")?;
            let api = assets::routes(Path::new(path))
                .map_err(|_| "Use a new private directory or an offline asset workspace")?;
            return serve(api, include_str!("../ui/assets.html"), script, None).await;
        }
        [flag, path, file] if flag == "--export-assets" => {
            assets::export(Path::new(path), Path::new(file))
                .map_err(|_| "Export denied: stop the service and select a new file")?;
            return Ok(());
        }
        [flag, file, path] if flag == "--restore-assets" => {
            assets::restore(Path::new(file), Path::new(path))
                .map_err(|_| "Restore denied: verify the backup and select a new directory")?;
            return Ok(());
        }
        _ => {}
    }
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let (path, review_mode) = match std::env::args_os().skip(1).collect::<Vec<_>>().as_slice() {
        [] => {
            std::fs::create_dir_all(root.join("local"))?;
            (root.join("local/chat.sqlite"), false)
        }
        [flag, path] if flag == "--db" => (PathBuf::from(path), false),
        [flag, path] if flag == "--review" => (PathBuf::from(path), true),
        _ => return Err("usage: loop-harness [--db PATH | --review NEW_DIRECTORY]".into()),
    };
    let bundle = if review_mode {
        "ui/dist/review.js"
    } else {
        "ui/dist/chat.js"
    };
    let script = std::fs::read_to_string(root.join(bundle))
        .map_err(|_| "Build the trusted browser adapter first: npm --prefix ui run build")?;
    // Mutually exclusive routes and per-launch secrets. A chat session has
    // neither access to a worktree nor any authority to propose or run a tool.
    let (api, html, db) = if review_mode {
        (
            review::routes(&path)?,
            include_str!("../ui/review.html"),
            None,
        )
    } else {
        let chat = Chat::open(&path).map_err(
            |_| "Cannot open this chat database. Check its format and stop any other owner first.",
        )?;
        let db = Database(Arc::new(Mutex::new(chat)));
        (
            Router::new()
                .route("/chat", get(read).post(change))
                .with_state(db.clone()),
            include_str!("../ui/index.html"),
            Some(db),
        )
    };
    serve(api, html, script, db).await
}

async fn serve(
    api: Router,
    html: &'static str,
    script: String,
    db: Option<Database>,
) -> Result<(), Box<dyn std::error::Error>> {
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
    let app = api
        .route("/", get(move || async move { Html(html) }))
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
        .layer(DefaultBodyLimit::max(16 * 1024))
        .layer(middleware::from_fn_with_state(access, protect));
    // The fragment is never part of an HTTP request. Keep this terminal private.
    println!("Open privately: http://{authority}/#{token}");
    let mut ticks = time::interval(Duration::from_millis(160));
    ticks.set_missed_tick_behavior(time::MissedTickBehavior::Skip);
    let server = axum::serve(listener, app).with_graceful_shutdown(async {
        let _ = tokio::signal::ctrl_c().await;
    });
    let Some(db) = db else {
        return Ok(server.await?);
    };
    tokio::select! {
        result = server => result?,
        _ = async {
            loop {
                ticks.tick().await;
                if db.run(|chat| chat.tick()).await.is_err() { break; }
            }
        } => return Err("Stream storage failure; restart to recover the last committed state".into()),
    }
    Ok(())
}
