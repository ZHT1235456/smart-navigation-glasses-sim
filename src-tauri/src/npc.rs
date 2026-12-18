//! Each generation uses a short-lived local CPU process. No listening
//! port, server credentials, microphone, image or player profile is required.
use std::{
    path::PathBuf,
    process::{Command, Stdio},
    sync::atomic::{AtomicU64, Ordering},
    time::{Duration, Instant},
};

static EPOCH: AtomicU64 = AtomicU64::new(0);

#[tauri::command]
pub fn cancel_npc() {
    EPOCH.fetch_add(1, Ordering::SeqCst);
}

fn runtime() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let bundled = exe.parent()?.join("local-ai");
    if bundled.is_dir() {
        return Some(bundled);
    }
    #[cfg(debug_assertions)]
    {
        return Some(
            PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .parent()?
                .join("local-ai"),
        );
    }
    #[cfg(not(debug_assertions))]
    None
}

fn generate(prompt: &str, ticket: u64) -> Result<String, String> {
    let dir = runtime().ok_or("找不到本地模型")?;
    let binary = dir.join("llama-completion.exe");
    let model = dir.join("actor-q4.gguf");
    if !binary.is_file() || model.metadata().map_or(true, |m| m.len() != 1_107_409_472) {
        return Err("本地模型不完整".into());
    }
    let mut cmd = Command::new(binary);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    // Never pass through a shell. Only the last argument can contain text.
    // Keep relative DLL and weight resolution inside the packaged directory.
    let mut child = cmd
        .current_dir(dir)
        .args(include_str!("npc-args.txt").lines())
        .arg(prompt)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "无法启动本地对话")?;
    let start = Instant::now();
    loop {
        if EPOCH.load(Ordering::SeqCst) != ticket || start.elapsed() > Duration::from_secs(32) {
            let _ = child.kill();
            let _ = child.wait();
            return Err("本轮对话已结束".into());
        }
        if child.try_wait().map_err(|_| "读取本地对话失败")?.is_some() {
            break;
        }
        std::thread::sleep(Duration::from_millis(24));
    }
    let out = child.wait_with_output().map_err(|_| "本地对话失败")?;
    if !out.status.success() || out.stdout.is_empty() {
        return Err("未收到本地对话".into());
    }
    String::from_utf8(out.stdout).map_err(|_| "无法解码本地对话".into())
}

#[tauri::command]
pub async fn npc_reply(prompt: String) -> Result<String, String> {
    if !prompt.starts_with("<|im_start|>system\n") || prompt.len() > 5400 || prompt.contains('\0') {
        return Err("无效的对话".into());
    }
    let ticket = EPOCH.fetch_add(1, Ordering::SeqCst) + 1;
    tauri::async_runtime::spawn_blocking(move || generate(&prompt, ticket))
        .await
        .map_err(|_| "对话中断".to_owned())?
}
