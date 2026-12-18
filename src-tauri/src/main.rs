#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
    fs::OpenOptions,
    io::Write,
    sync::atomic::{AtomicU64, Ordering},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::Manager;
mod npc;
#[cfg(windows)]
mod speech;

// The webview can only export numeric telemetry. It never chooses a filesystem path.
#[tauri::command]
fn export_trace(app: tauri::AppHandle, rows: Vec<[f64; 14]>) -> Result<String, String> {
    if rows.is_empty() || rows.len() > 30000 || rows.iter().flatten().any(|v| !v.is_finite()) {
        return Err("定位样本无效".to_string());
    }
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_millis();
    let path = dir.join(format!("定位实验-{stamp}.csv"));
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&path)
        .map_err(|e| e.to_string())?;
    let mut csv = String::from("t_s,floor,true_x,true_z,pdr_x,pdr_z,est_x,est_z,pdr_error_m,est_error_m,fixes,synthetic_fixes,visual_fixes,rejected\r\n");
    for row in rows {
        csv.push_str(
            &row.iter()
                .map(|v| v.to_string())
                .collect::<Vec<_>>()
                .join(","),
        );
        csv.push_str("\r\n");
    }
    file.write_all(csv.as_bytes()).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command]
fn export_feedback(app: tauri::AppHandle, rows: Vec<[f64; 22]>) -> Result<String, String> {
    if rows.is_empty()
        || rows.len() > 240
        || rows.iter().flatten().any(|v| !v.is_finite() || *v < 0.0)
    {
        return Err("反馈记录无效".to_string());
    }
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_millis();
    let path = dir.join(format!("场馆体验对照-{stamp}.csv"));
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&path)
        .map_err(|e| e.to_string())?;
    let mut csv = String::from("time_ms,sea,task,status,cross_floor,guide,manual,planned_m,walked_m,active_s,replans,visual_fixes,in_memory,rating,turn,sign,memory,names,language,guide_gap,crowd,motion\r\n");
    for row in rows {
        csv.push_str(
            &row.iter()
                .map(|v| v.to_string())
                .collect::<Vec<_>>()
                .join(","),
        );
        csv.push_str("\r\n");
    }
    file.write_all(csv.as_bytes()).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().into_owned())
}

// Only one request can own the microphone. Closing the prompt invalidates
// the request even if Windows is still initialising its speech engine.
static VOICE_EPOCH: AtomicU64 = AtomicU64::new(0);

#[tauri::command]
fn cancel_listening() {
    VOICE_EPOCH.fetch_add(1, Ordering::SeqCst);
}

// One user-initiated local dictation. No shell interpolation or audio files.
#[tauri::command]
async fn listen_once(names: Vec<String>, ready: tauri::ipc::Channel<()>) -> Result<String, String> {
    if names.len() > 256
        || names
            .iter()
            .any(|s| s.len() > 96 || s.contains(['|', '\0', '\r', '\n']))
    {
        return Err("地点词表无效".to_string());
    }
    #[cfg(windows)]
    {
        use std::io::{BufRead, BufReader};
        use std::os::windows::process::CommandExt;
        use std::process::{Command, Stdio};
        use std::time::{Duration, Instant};
        let ticket = VOICE_EPOCH.fetch_add(1, Ordering::SeqCst) + 1;
        tauri::async_runtime::spawn_blocking(move || {
            let root = std::env::var_os("SystemRoot").ok_or("无法找到系统语音组件")?;
            let ps = std::path::PathBuf::from(root)
                .join(r"System32\WindowsPowerShell\v1.0\powershell.exe");
            let mut child = Command::new(ps)
                .creation_flags(0x08000000)
                .env("IMN_LEXICON", names.join("|"))
                .env("IMN_READY", "1")
                .args([
                    "-NoProfile",
                    "-NonInteractive",
                    "-Command",
                    include_str!("dictate.ps1"),
                ])
                .stdin(Stdio::null())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped())
                .spawn()
                .map_err(|e| e.to_string())?;
            // The fallback may take a few seconds to initialise. Report the
            // microphone opening separately from the final UTF-8 transcript.
            if let Some(events) = child.stderr.take() {
                std::thread::spawn(move || {
                    for line in BufReader::new(events).lines().map_while(Result::ok) {
                        if line == "mic-ready" && VOICE_EPOCH.load(Ordering::SeqCst) == ticket {
                            let _ = ready.send(());
                        }
                    }
                });
            }
            let started = Instant::now();
            loop {
                let cancelled = VOICE_EPOCH.load(Ordering::SeqCst) != ticket;
                if cancelled || started.elapsed() > Duration::from_secs(16) {
                    let _ = child.kill();
                    let _ = child.wait();
                    return Err(if cancelled {
                        "听写已取消"
                    } else {
                        "听写超时，请重试"
                    }
                    .to_string());
                }
                if child.try_wait().map_err(|e| e.to_string())?.is_some() {
                    break;
                }
                std::thread::sleep(Duration::from_millis(50));
            }
            let output = child.wait_with_output().map_err(|e| e.to_string())?;
            let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !output.status.success() {
                Err("中文听写不可用，请检查本机语音包和麦克风权限，或使用键盘输入".to_string())
            } else if text.is_empty() {
                Err("没有听清，请再试一次或打字输入".to_string())
            } else {
                Ok(text)
            }
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(windows))]
    Err("此平台请使用键盘输入".to_string())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            // Prepare packaged weights concurrently with the WebView and the
            // scene. This code has no access to audio devices.
            #[cfg(windows)]
            speech::preload(app.handle().clone());
            #[cfg(not(windows))]
            let _ = app;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            export_trace,
            export_feedback,
            listen_once,
            cancel_listening,
            #[cfg(windows)]
            speech::offline_prepare,
            #[cfg(windows)]
            speech::offline_frame,
            npc::npc_reply,
            npc::cancel_npc
        ])
        .on_window_event(|_, event| {
            if matches!(event, tauri::WindowEvent::Destroyed) {
                cancel_listening();
                npc::cancel_npc();
            }
        })
        .run(tauri::generate_context!())
        .expect("启动仿真系统失败");
}
