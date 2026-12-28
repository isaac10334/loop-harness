//! A bounded, manually connected observer. This socket never accepts chat
//! commands, arbitrary receipts or a workspace identifier.
use crate::{Access, Cursor, Database, Desk, Error};
use axum::extract::Query;
use axum::{
    Router,
    extract::{
        State, WebSocketUpgrade,
        ws::{Message, WebSocket},
    },
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response},
    routing::get,
};
use std::sync::Arc;
use std::time::Duration;
use tokio::time::{self, timeout};

pub fn routes(access: Access) -> Router<Arc<Desk>> {
    Router::new().route(
        "/observe",
        get(move |desk, cursor, headers, ws| upgrade(access, desk, cursor, headers, ws)),
    )
}
async fn upgrade(
    access: Access,
    State(desk): State<Arc<Desk>>,
    Query(cursor): Query<Cursor>,
    headers: HeaderMap,
    ws: WebSocketUpgrade,
) -> Response {
    let Ok(room) = desk.room(&cursor) else {
        return Error::Invalid.into_response();
    };
    let db = room.db.clone();
    if headers
        .get(header::ORIGIN)
        .is_none_or(|v| v != &format!("http://{}", access.authority))
    {
        return StatusCode::FORBIDDEN.into_response();
    }
    ws.max_frame_size(128)
        .max_message_size(128)
        .on_upgrade(move |mut socket| async move {
            // The private bearer is not part of a URL, negotiated protocol or log.
            let Ok(Some(Ok(Message::Text(secret)))) =
                timeout(Duration::from_secs(4), socket.recv()).await
            else {
                return;
            };
            if secret.as_str() != access.bearer {
                return;
            }
            let Ok(id) = db.run(|chat| chat.connected()).await else {
                return;
            };
            let _ = observe(&db, &mut socket, id).await;
            let _ = db.run(move |chat| chat.disconnected(id)).await;
        })
}

async fn observe(db: &Database, socket: &mut WebSocket, id: i64) -> Result<(), Error> {
    let mut pulse = time::interval(Duration::from_millis(750));
    pulse.set_missed_tick_behavior(time::MissedTickBehavior::Skip);
    loop {
        let through = tokio::select! {
            _=pulse.tick()=>None,
            request=socket.recv()=>match request {
                Some(Ok(Message::Text(text)))=>match text.as_str(){
                    "sample:3"=>Some(3),"sample:4"=>Some(4),"sample:9"=>Some(9),_=>break,
                },
                Some(Ok(Message::Pong(_)|Message::Ping(_)))=>continue,
                _=>break,
            }
        };
        let frame = db
            .run(move |chat| {
                if let Some(through) = through {
                    chat.replay(through)?;
                }
                let report = chat.report()?;
                serde_json::to_string(&(id, through, report)).map_err(|_| Error::Storage)
            })
            .await?;
        if !matches!(
            timeout(
                Duration::from_secs(3),
                socket.send(Message::Text(frame.into()))
            )
            .await,
            Ok(Ok(()))
        ) {
            break;
        }
    }
    Ok(())
}
