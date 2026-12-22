//! Opt-in loopback Ollama transport. No transcript, tool results or ambient provider credentials.
use super::{Database, Error};
use serde::Deserialize;
use std::{env, path::PathBuf, time::Duration};
use tokio::process::Command;

pub struct Ollama {
    endpoint: reqwest::Url,
    model: String,
    bearer: Option<String>,
}

pub struct Inspection {
    executable: PathBuf,
    pub root: String,
}

pub struct Backend {
    model: Ollama,
    pub tool: Option<Inspection>,
}

pub enum Work {
    Prompt(String),
    Inspect,
}

#[derive(Deserialize)]
struct Frame {
    response: String,
    done: bool,
}

impl Backend {
    pub fn configure() -> Result<Option<Self>, &'static str> {
        let Some(port) = env::var_os("LH_OLLAMA_PORT") else {
            return Ok(None);
        };
        let port = port
            .to_str()
            .and_then(|s| s.parse::<u16>().ok())
            .filter(|p| *p != 0)
            .ok_or("Invalid LH_OLLAMA_PORT")?;
        let endpoint = format!("http://127.0.0.1:{port}/api/generate")
            .parse()
            .map_err(|_| "Bad endpoint")?;
        let model = env::var("LH_MODEL")
            .ok()
            .filter(|s| !s.trim().is_empty() && s.len() <= 128)
            .ok_or("Set LH_MODEL")?;
        let bearer = env::var_os("LH_BEARER")
            .map(|v| v.into_string().map_err(|_| "Invalid credential"))
            .transpose()?;
        let tool = match (env::var_os("LH_LOOP"), env::var_os("LH_WORKSPACE")) {
            (None, None) => None,
            (Some(bin), Some(path)) => {
                let executable = PathBuf::from(bin);
                if !executable.is_absolute()
                    || !executable.is_file()
                    || (cfg!(windows) && executable.extension() != Some("exe".as_ref()))
                {
                    return Err("Select an absolute native Loop executable");
                }
                let root = std::fs::canonicalize(path).map_err(|_| "Invalid workspace")?;
                if !root.is_dir() {
                    return Err("Select a directory");
                }
                Some(Inspection {
                    executable,
                    root: root
                        .into_os_string()
                        .into_string()
                        .map_err(|_| "Workspace must be UTF-8")?,
                })
            }
            _ => return Err("Set both LH_LOOP and LH_WORKSPACE"),
        };
        Ok(Some(Self {
            model: Ollama {
                endpoint,
                model,
                bearer,
            },
            tool,
        }))
    }
    pub fn label(&self) -> String {
        format!("{} · {}", self.model.model, self.model.endpoint)
    }
    pub async fn run(&self, work: Work, db: &Database, id: i64) -> Result<(), Error> {
        match work {
            Work::Prompt(prompt) => self.model.stream(prompt, db, id).await,
            Work::Inspect => {
                let text = self.tool.as_ref().ok_or(Error::Invalid)?.inspect().await?;
                db.run(move |chat| chat.append(id, text, "complete")).await
            }
        }
    }
}

impl Ollama {
    async fn stream(&self, prompt: String, db: &Database, id: i64) -> Result<(), Error> {
        let client = reqwest::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(120))
            .build()
            .map_err(|_| Error::Invalid)?;
        let mut request=client.post(self.endpoint.clone()).json(&serde_json::json!({"model":self.model,"prompt":prompt,"stream":true,"options":{"num_predict":512}}));
        if let Some(token) = &self.bearer {
            request = request.bearer_auth(token)
        }
        let mut response = request.send().await.map_err(|_| Error::Invalid)?;
        if !response.status().is_success() {
            return Err(Error::Invalid);
        }
        let mut line = Vec::new();
        let mut total = 0;
        while let Some(chunk) = response.chunk().await.map_err(|_| Error::Invalid)? {
            for byte in chunk {
                if byte != b'\n' {
                    if line.len() >= 65536 {
                        return Err(Error::Invalid);
                    }
                    line.push(byte);
                    continue;
                }
                if line.is_empty() {
                    continue;
                }
                let frame: Frame = serde_json::from_slice(&line).map_err(|_| Error::Invalid)?;
                line.clear();
                total += frame.response.len();
                if total > 4096 || (frame.done && total == 0) {
                    return Err(Error::Invalid);
                }
                let status = if frame.done { "complete" } else { "streaming" };
                db.run(move |chat| chat.append(id, frame.response, status))
                    .await?;
                if frame.done {
                    return Ok(());
                }
            }
        }
        Err(Error::Invalid)
    }
}

impl Inspection {
    fn command(&self) -> Command {
        let mut cmd = Command::new(&self.executable);
        cmd.env_clear().kill_on_drop(true);
        #[cfg(windows)]
        if let Some(system) = env::var_os("SystemRoot") {
            cmd.env("SystemRoot", system);
        }
        cmd
    }
    async fn capture(&self, args: &[&str]) -> Result<String, Error> {
        use std::process::Stdio;
        use tokio::io::AsyncReadExt;
        let mut child = self
            .command()
            .args(args)
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .stdout(Stdio::piped())
            .spawn()
            .map_err(|_| Error::Invalid)?;
        let mut text = String::new();
        child
            .stdout
            .take()
            .ok_or(Error::Invalid)?
            .take(4097)
            .read_to_string(&mut text)
            .await
            .map_err(|_| Error::Invalid)?;
        if text.len() > 4096 || !child.wait().await.map_err(|_| Error::Invalid)?.success() {
            return Err(Error::Invalid);
        }
        Ok(text)
    }
    async fn inspect(&self) -> Result<String, Error> {
        if self.capture(&["--version"]).await?.trim() != "loop 0.3.0"
            || std::fs::canonicalize(&self.root).ok() != Some(PathBuf::from(&self.root))
        {
            return Err(Error::Invalid);
        }
        let text = self
            .capture(&["task", "list", "--root", &self.root, "--json"])
            .await?;
        if !serde_json::from_str::<serde_json::Value>(&text).is_ok_and(|v| v["tasks"].is_array()) {
            return Err(Error::Invalid);
        }
        Ok(text)
    }
}
