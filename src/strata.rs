//! Supervise only the local child launched by this harness.
use std::{env, path::PathBuf, process::Stdio, time::Duration};
use tokio::{
    net::TcpListener,
    process::{Child, Command},
    time,
};

pub struct Server {
    pub port: u16,
    pub token: String,
    pub model: String,
    pub child: Child,
}

fn installed() -> Result<(PathBuf, PathBuf), &'static str> {
    let local = env::var_os("LOCALAPPDATA").map(PathBuf::from);
    let bin = env::var_os("LH_STRATA_BIN")
        .map(PathBuf::from)
        .or_else(|| {
            local
                .as_ref()
                .map(|p| p.join("Programs/RustingStrata/rustingstrata.exe"))
        })
        .ok_or("Set LH_STRATA_BIN")?;
    if !bin.is_absolute()
        || !bin.is_file()
        || (cfg!(windows) && bin.extension() != Some("exe".as_ref()))
    {
        return Err("Set LH_STRATA_BIN to an installed executable or LH_BACKEND=fixture");
    }
    let model = if let Some(path) = env::var_os("LH_STRATA_MODEL") {
        PathBuf::from(path)
    } else {
        let dir = local
            .ok_or("Set LH_STRATA_MODEL")?
            .join("rusting_strata/models");
        let mut choices = std::fs::read_dir(dir)
            .map_err(|_| "No model directory; set LH_STRATA_MODEL")?
            .flatten()
            .map(|e| e.path())
            .filter(|p| {
                p.file_name()
                    .is_some_and(|s| s.to_string_lossy().to_lowercase().starts_with("qwen"))
                    && p.extension() == Some("gguf".as_ref())
            });
        let first = choices
            .next()
            .ok_or("No installed Qwen; set LH_STRATA_MODEL")?;
        if choices.next().is_some() {
            return Err("Multiple Qwen files: select one with LH_STRATA_MODEL");
        }
        first
    };
    if !model.is_absolute() || !model.is_file() || model.extension() != Some("gguf".as_ref()) {
        return Err("Select an absolute GGUF file");
    }
    Ok((bin, model))
}

pub async fn launch() -> Result<Server, &'static str> {
    let (bin, path) = installed()?;
    let model = path
        .file_stem()
        .and_then(|s| s.to_str())
        .ok_or("Invalid model name")?
        .to_owned();
    let listener = TcpListener::bind((std::net::Ipv4Addr::LOCALHOST, 0))
        .await
        .map_err(|_| "No loopback port")?;
    let addr = listener.local_addr().map_err(|_| "No loopback address")?;
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(|_| "No entropy")?;
    let token = bytes.iter().map(|b| format!("{b:02x}")).collect::<String>();
    let mut cmd = Command::new(bin);
    cmd.env_clear();
    for name in [
        "SystemRoot",
        "LOCALAPPDATA",
        "USERPROFILE",
        "TEMP",
        "TMP",
        "HOME",
    ] {
        if let Some(v) = env::var_os(name) {
            cmd.env(name, v);
        }
    }
    cmd.env("STRATA_API_KEY", &token)
        .args([
            "serve",
            "--addr",
            &addr.to_string(),
            "--alias",
            &model,
            "--gpu",
            "--parallel",
            "2",
            "--ctx",
            "4096",
            "--auto-unload",
            "300",
            "--model",
        ])
        .arg(path)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .kill_on_drop(true);
    eprintln!("Starting local RustingStrata…");
    drop(listener);
    let mut child = cmd.spawn().map_err(|_| "RustingStrata launch failed")?;
    let client = reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(2))
        .build()
        .map_err(|_| "Invalid client")?;
    let url = format!("http://{addr}/v1/models");
    let ready = async {
        loop {
            if child
                .try_wait()
                .map_err(|_| "Child status unavailable")?
                .is_some()
            {
                return Err("RustingStrata exited during startup");
            }
            if let Ok(reply) = client.get(&url).bearer_auth(&token).send().await
                && reply.status().is_success()
                && let Ok(body) = reply.json::<serde_json::Value>().await
                && body["data"][0]["id"] == model
            {
                return Ok(());
            }
            time::sleep(Duration::from_millis(350)).await;
        }
    };
    time::timeout(Duration::from_secs(180), ready)
        .await
        .map_err(|_| "Model startup timed out")??;
    Ok(Server {
        port: addr.port(),
        token,
        model,
        child,
    })
}
