//! Local inventory. One operator session owns one private workspace. The
//! portable model contains data and inert connector names, never grants.
mod store;
#[cfg(test)]
mod tests;
use axum::{Json, Router, extract::State, http::StatusCode, routing::get};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeSet,
    path::Path,
    sync::{Arc, Mutex},
};

type Result<T> = std::result::Result<T, StatusCode>;
const INVALID: StatusCode = StatusCode::UNPROCESSABLE_ENTITY;
const DENIED: StatusCode = StatusCode::FORBIDDEN;
const STALE: StatusCode = StatusCode::CONFLICT;
const STORAGE: StatusCode = StatusCode::INTERNAL_SERVER_ERROR;
const CAPACITY: usize = 24;
fn id() -> Result<String> {
    let mut bytes = [0; 16];
    getrandom::fill(&mut bytes).map_err(|_| STORAGE)?;
    Ok(format!("{:032x}", u128::from_be_bytes(bytes)))
}
fn digest(value: &impl Serialize) -> Result<String> {
    Ok(
        Sha256::digest(serde_json::to_vec(value).map_err(|_| INVALID)?)
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect(),
    )
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Adapter {
    Notes,
    Catalog,
}

// The adapter receives no workspace, filesystem, network or service token.
trait Source {
    fn read(&self) -> Body;
}
struct Notes;
impl Source for Notes {
    fn read(&self) -> Body {
        Body::Document {
            text: "Release checklist: inspect the change, verify locally, keep rollback available."
                .into(),
        }
    }
}
struct Catalog;
impl Source for Catalog {
    fn read(&self) -> Body {
        Body::Repository {
            label: "Example project · offline repository descriptor".into(),
        }
    }
}
impl Adapter {
    fn source(self) -> &'static dyn Source {
        match self {
            Self::Notes => &Notes,
            Self::Catalog => &Catalog,
        }
    }
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
enum Body {
    Capture { text: String },
    Document { text: String },
    Repository { label: String },
    Artifact { of: String, sha256: String },
    Panel { refs: Vec<String> },
    Binding { adapter: Adapter },
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
enum Owner {
    Workspace,
    Connector,
    Archive,
}
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[serde(deny_unknown_fields)]
struct Asset {
    id: String,
    revision: u64,
    owner: Owner,
    origin: Option<String>,
    body: Body,
}
impl Asset {
    fn writer(&self) -> &'static str {
        match self.owner {
            Owner::Workspace => "local operator",
            Owner::Connector => "bound source only",
            Owner::Archive => "none · read only",
        }
    }
    fn transfer(&self) -> Option<Owner> {
        match (&self.body, self.owner) {
            (Body::Capture { .. } | Body::Document { .. }, Owner::Workspace) => {
                Some(Owner::Archive)
            }
            (Body::Document { .. }, Owner::Connector) => Some(Owner::Workspace),
            _ => None,
        }
    }
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[serde(deny_unknown_fields)]
struct Inventory {
    format: u32,
    workspace: String,
    revision: u64,
    assets: Vec<Asset>,
}
impl Inventory {
    fn new() -> Result<Self> {
        let mut data = Self {
            format: 1,
            workspace: id()?,
            revision: 1,
            assets: vec![],
        };
        data.add(Body::Panel { refs: vec![] }, Owner::Workspace, None)?;
        for adapter in [Adapter::Notes, Adapter::Catalog] {
            data.add(Body::Binding { adapter }, Owner::Workspace, None)?;
        }
        Ok(data)
    }
    fn add(&mut self, body: Body, owner: Owner, origin: Option<String>) -> Result<String> {
        if self.assets.len() >= CAPACITY {
            return Err(STALE);
        }
        let key = id()?;
        self.assets.push(Asset {
            id: key.clone(),
            revision: 1,
            body,
            owner,
            origin,
        });
        Ok(key)
    }
    fn get(&self, key: &str) -> Result<&Asset> {
        self.assets.iter().find(|a| a.id == key).ok_or(DENIED)
    }
    fn edit(&mut self, key: &str) -> Result<&mut Asset> {
        let asset = self.assets.iter_mut().find(|a| a.id == key).ok_or(DENIED)?;
        asset.revision += 1;
        Ok(asset)
    }
    fn adapter(&self, binding: &str) -> Result<Adapter> {
        match self.get(binding)?.body {
            Body::Binding { adapter } => Ok(adapter),
            _ => Err(DENIED),
        }
    }
    fn import(&mut self, binding: String) -> Result<()> {
        let adapter = self.adapter(&binding)?;
        let previous = self
            .assets
            .iter()
            .find(|a| a.origin.as_ref() == Some(&binding))
            .map(|a| a.id.clone());
        if let Some(key) = previous {
            let current = self.edit(&key)?;
            if current.owner != Owner::Connector {
                return Err(STALE);
            }
            current.body = adapter.source().read();
        } else {
            let body = adapter.source().read();
            let sha256 = digest(&body)?;
            let key = self.add(body, Owner::Connector, Some(binding))?;
            self.add(
                Body::Artifact {
                    of: key.clone(),
                    sha256,
                },
                Owner::Archive,
                Some(key),
            )?;
        }
        Ok(())
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Command {
    workspace: String,
    revision: u64,
    action: Action,
}
#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
enum Action {
    Capture { text: String },
    Replace { asset: String, text: String },
    Pin { asset: String, present: bool },
    Grant { binding: String },
    Revoke { binding: String },
    Import { binding: String },
    Accept { asset: String, preview: String },
}
#[derive(Serialize)]
struct Projection {
    id: String,
    writer: &'static str,
    next: Option<Owner>,
    preview: Option<String>,
}
#[derive(Serialize)]
struct View {
    inventory: Inventory,
    grants: BTreeSet<String>,
    controls: Vec<Projection>,
}
struct Workspace {
    db: Connection,
    inventory: Inventory,
    grants: BTreeSet<String>,
}
impl Workspace {
    fn view(&self) -> Result<View> {
        let mut controls = vec![];
        for a in &self.inventory.assets {
            let next = a.transfer();
            let preview = next
                .map(|owner| {
                    digest(&(&self.inventory.workspace, self.inventory.revision, a, owner))
                })
                .transpose()?;
            controls.push(Projection {
                id: a.id.clone(),
                writer: a.writer(),
                next,
                preview,
            });
        }
        Ok(View {
            inventory: self.inventory.clone(),
            grants: self.grants.clone(),
            controls,
        })
    }
    fn change(&mut self, c: Command) -> Result<()> {
        if c.workspace != self.inventory.workspace {
            return Err(DENIED);
        }
        if c.revision != self.inventory.revision {
            return Err(STALE);
        }
        let mut next = self.inventory.clone();
        let mut grants = self.grants.clone();
        match c.action {
            Action::Capture { text } => {
                next.add(Body::Capture { text }, Owner::Workspace, None)?;
            }
            Action::Grant { binding } => {
                next.adapter(&binding)?;
                if !grants.insert(binding) {
                    return Err(STALE);
                }
            }
            Action::Revoke { binding } => {
                next.adapter(&binding)?;
                if !grants.remove(&binding) {
                    return Err(STALE);
                }
            }
            Action::Import { binding } => {
                if !grants.contains(&binding) {
                    return Err(DENIED);
                }
                next.import(binding)?;
            }
            Action::Replace { asset, text } => {
                let a = next.edit(&asset)?;
                if a.owner != Owner::Workspace {
                    return Err(STALE);
                }
                match &mut a.body {
                    Body::Capture { text: value } | Body::Document { text: value } => *value = text,
                    _ => return Err(DENIED),
                }
            }
            Action::Accept { asset, preview } => {
                let plan = self
                    .view()?
                    .controls
                    .into_iter()
                    .find(|p| p.id == asset)
                    .ok_or(DENIED)?;
                if plan.preview.as_ref() != Some(&preview) {
                    return Err(STALE);
                }
                next.edit(&asset)?.owner = plan.next.ok_or(DENIED)?;
            }
            Action::Pin { asset, present } => {
                if matches!(next.get(&asset)?.body, Body::Panel { .. }) {
                    return Err(DENIED);
                }
                let panel = next
                    .assets
                    .iter_mut()
                    .find(|a| matches!(a.body, Body::Panel { .. }))
                    .ok_or(INVALID)?;
                let Body::Panel { refs } = &mut panel.body else {
                    return Err(INVALID);
                };
                if refs.contains(&asset) == present {
                    return Err(STALE);
                }
                if present {
                    refs.push(asset)
                } else {
                    refs.retain(|r| r != &asset)
                }
                panel.revision += 1;
            }
        }
        next.revision += 1;
        self.persist(&next)?;
        self.inventory = next;
        self.grants = grants;
        Ok(())
    }
}

type Shared = Arc<Mutex<Workspace>>;
async fn project(shared: Shared, command: Option<Command>) -> Result<Json<View>> {
    tokio::task::spawn_blocking(move || {
        let mut ws = shared.lock().map_err(|_| STORAGE)?;
        if let Some(c) = command {
            ws.change(c)?
        }
        ws.view().map(Json)
    })
    .await
    .map_err(|_| STORAGE)?
}
async fn read(State(shared): State<Shared>) -> Result<Json<View>> {
    project(shared, None).await
}
async fn change(State(shared): State<Shared>, Json(command): Json<Command>) -> Result<Json<View>> {
    project(shared, Some(command)).await
}

pub fn routes(root: &Path) -> Result<Router> {
    let ws = Workspace::open(root, None)?;
    Ok(Router::new()
        .route("/assets", get(read).post(change))
        .with_state(Arc::new(Mutex::new(ws))))
}
pub use store::{export, restore};
