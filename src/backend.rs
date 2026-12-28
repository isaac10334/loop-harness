//! Opt-in loopback LocalModel transport. No transcript, tool results or ambient provider credentials.
use super::{Database, Error, chat::Usage};
use serde::Deserialize;
use std::{env, path::PathBuf, time::Duration};
use tokio::process::Command;

pub struct LocalModel {
    endpoint: reqwest::Url,
    model: String,
    bearer: Option<String>,
}

pub struct Inspection {
    executable: PathBuf,
    pub root: String,
}

pub struct Backend {
    model: LocalModel,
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

#[derive(Default)]
struct Stream {
    stopped: bool,
    usage: Option<Usage>,
}

fn count(value: &serde_json::Value) -> Option<u32> {
    value.as_u64()?.try_into().ok()
}

fn decode(line: &[u8], stream: &mut Stream) -> Result<Option<Frame>, Error> {
    let line = std::str::from_utf8(line)
        .map_err(|_| Error::Invalid)?
        .trim();
    if line.is_empty() || line.starts_with(':') {
        return Ok(None);
    }
    let data = line.strip_prefix("data:").ok_or(Error::Invalid)?.trim();
    if data == "[DONE]" {
        if !stream.stopped {
            return Err(Error::Invalid);
        }
        return Ok(Some(Frame {
            response: String::new(),
            done: true,
        }));
    }
    let event: serde_json::Value = serde_json::from_str(data).map_err(|_| Error::Invalid)?;
    if event.get("error").is_some() {
        return Err(Error::Invalid);
    }
    let usage = &event["usage"];
    if let (Some(input), Some(output)) = (
        count(&usage["prompt_tokens"]),
        count(&usage["completion_tokens"]),
    ) {
        let cached =
            count(&usage["prompt_tokens_details"]["cached_tokens"]).filter(|n| *n <= input);
        // Providers send snapshots, not deltas. Publish only with a completed reply.
        stream.usage = Some(Usage {
            input,
            output,
            cached,
        });
    }
    let choices = event["choices"].as_array().ok_or(Error::Invalid)?;
    if choices.is_empty() && event["usage"].is_object() {
        return Ok(None);
    }
    let [choice] = choices.as_slice() else {
        return Err(Error::Invalid);
    };
    let delta = &choice["delta"];
    if stream.stopped
        || !delta.is_object()
        || !delta["tool_calls"].is_null()
        || !delta["function_call"].is_null()
        || !(delta["content"].is_null() || delta["content"].is_string())
    {
        return Err(Error::Invalid);
    }
    stream.stopped = match &choice["finish_reason"] {
        serde_json::Value::Null => false,
        reason if reason == "stop" => true,
        _ => return Err(Error::Invalid),
    };
    Ok(delta["content"]
        .as_str()
        .filter(|v| !v.is_empty())
        .map(|s| Frame {
            response: s.to_owned(),
            done: false,
        }))
}

impl Backend {
    pub fn configure() -> Result<Option<Self>, &'static str> {
        let choice = env::var_os("LH_BACKEND");
        let (port_key, path) = match choice.as_ref().map(|s| s.to_str()) {
            Some(Some("fixture")) => return Ok(None),
            None if env::var_os("LH_OLLAMA_PORT").is_none() => return Ok(None),
            None | Some(Some("ollama")) => ("LH_OLLAMA_PORT", "/api/generate"),
            Some(Some("rustingstrata")) => ("LH_STRATA_PORT", "/v1/chat/completions"),
            _ => return Err("Choose rustingstrata, fixture or ollama"),
        };
        let port = env::var(port_key)
            .ok()
            .and_then(|s| s.parse::<u16>().ok())
            .filter(|p| *p != 0)
            .ok_or("Set a valid local model port")?;
        let endpoint = format!("http://127.0.0.1:{port}{path}")
            .parse()
            .map_err(|_| "Bad endpoint")?;
        let model = env::var("LH_MODEL")
            .ok()
            .filter(|s| !s.trim().is_empty() && s.len() <= 128)
            .ok_or("Set LH_MODEL")?;
        let bearer = env::var_os("LH_BEARER")
            .map(|v| v.into_string().map_err(|_| "Invalid credential"))
            .transpose()?;
        if port_key == "LH_STRATA_PORT" && bearer.as_deref().is_none_or(|v| v.trim().is_empty()) {
            return Err("Configure an authenticated RustingStrata endpoint and LH_BEARER");
        }
        let local = LocalModel {
            endpoint,
            model,
            bearer,
        };
        let tool = match (env::var_os("LH_LOOP"), env::var_os("LH_WORKSPACE")) {
            (None, None) => None,
            (Some(bin), Some(path)) => {
                let executable = PathBuf::from(bin);
                if !executable.is_absolute()
                    || !executable.is_file()
                    || (cfg!(windows)
                        && !executable
                            .extension()
                            .is_some_and(|e| e.eq_ignore_ascii_case("exe")))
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
        Ok(Some(Self { model: local, tool }))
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

impl LocalModel {
    async fn stream(&self, prompt: String, db: &Database, id: i64) -> Result<(), Error> {
        let client = reqwest::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(120))
            .build()
            .map_err(|_| Error::Invalid)?;
        let sse = self.endpoint.path() == "/v1/chat/completions";
        let payload = if sse {
            serde_json::json!({"model":self.model,"messages":[{"role":"user","content":prompt}],"stream":true,"stream_options":{"include_usage":true},"max_tokens":512,"chat_template_kwargs":{"enable_thinking":false}})
        } else {
            serde_json::json!({"model":self.model,"prompt":prompt,"stream":true,"options":{"num_predict":512}})
        };
        let mut request = client.post(self.endpoint.clone()).json(&payload);
        if let Some(token) = &self.bearer {
            request = request.bearer_auth(token)
        }
        let mut response = request.send().await.map_err(|_| Error::Invalid)?;
        if !response.status().is_success() {
            return Err(Error::Invalid);
        }
        let mut line = Vec::new();
        let mut total = 0;
        let mut stream = Stream::default();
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
                let frame = if sse {
                    decode(&line, &mut stream)?
                } else {
                    Some(serde_json::from_slice(&line).map_err(|_| Error::Invalid)?)
                };
                line.clear();
                let Some(frame): Option<Frame> = frame else {
                    continue;
                };
                total += frame.response.len();
                if total > 4096 || (frame.done && total == 0) {
                    return Err(Error::Invalid);
                }
                let status = if frame.done { "complete" } else { "streaming" };
                let usage = if frame.done { stream.usage } else { None };
                db.run(move |chat| chat.append_with_usage(id, frame.response, status, usage))
                    .await?;
                if frame.done {
                    return Ok(());
                }
            }
        }
        Err(Error::Invalid)
    }
}

#[test]
fn strata_frames() {
    let mut stream = Stream::default();
    assert!(
        decode(
            br#"data: {"choices":[{"delta":{"reasoning_content":"private"}}]}"#,
            &mut stream
        )
        .unwrap()
        .is_none()
    );
    assert!(decode(b"data: [DONE]", &mut stream).is_err());
    for bad in [
        r#"{"choices":[{"delta":{"content":42}}]}"#,
        r#"{"choices":[{"delta":{},"finish_reason":"length"}]}"#,
        "broken",
    ] {
        assert!(decode(format!("data: {bad}").as_bytes(), &mut stream).is_err());
    }
    assert!(
        decode(
            br#"data: {"choices":[{"delta":{},"finish_reason":"stop"}]}"#,
            &mut stream
        )
        .unwrap()
        .is_none()
    );
    assert!(
        decode(b"data: [DONE]\r", &mut stream)
            .unwrap()
            .unwrap()
            .done
    );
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
