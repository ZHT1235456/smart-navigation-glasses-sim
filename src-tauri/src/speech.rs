//! Local speech engine. The desktop renderer sends short-lived mono PCM
//! frames only after an explicit microphone action. There is no audio file,
//! network call or ambient listener. Web builds use the same ONNX weights.
use sha2::{Digest, Sha256};
use sherpa_onnx::{OfflineRecognizer, OfflineRecognizerConfig};
use std::{
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU8, Ordering},
        Mutex,
    },
};
use tauri::{
    ipc::{Channel, InvokeBody, Request},
    Manager,
};

const WEIGHTS: [(&str, &str); 2] = [
    (
        "tokens.txt",
        "59aba8873a2ed1e122c25fee421e25f283b63290efbde85c1f01a853d83cb6e6",
    ),
    (
        "model.int8.onnx",
        "f36a0433bcf096bd6d6f11b80a3ac8bed110bdca632fe0d731df8d1a84475945",
    ),
];
const STORAGE: &str = "无法准备本机语音模型";
const INVALID: &str = "语音数据无效";
const MODEL_ERROR: &str = "离线识别引擎未能启动";

fn matches(bytes: &[u8], digest: &str) -> bool {
    bytes.len() * 2 == digest.len()
        && bytes
            .iter()
            .enumerate()
            .all(|(i, &b)| u8::from_str_radix(&digest[2 * i..2 * i + 2], 16) == Ok(b))
}
fn valid(path: &Path, digest: &str) -> bool {
    let Ok(mut input) = fs::File::open(path) else {
        return false;
    };
    let mut hash = Sha256::new();
    let mut block = [0u8; 65536];
    loop {
        match input.read(&mut block) {
            Ok(0) => return matches(&hash.finalize(), digest),
            Ok(n) => hash.update(&block[..n]),
            Err(_) => return false,
        }
    }
}

// The native loader needs filenames. Materialise verified *weights only*
// in the application's cache. No paths or model content come from IPC.
fn prepare_files(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|_| STORAGE)?
        .join("speech-paraformer-zh-20230914");
    fs::create_dir_all(&dir).map_err(|_| STORAGE)?;
    for (i, (name, digest)) in WEIGHTS.iter().enumerate() {
        let path = dir.join(name);
        if !valid(&path, digest) {
            let asset = app
                .asset_resolver()
                .get(format!("speech/{name}"))
                .ok_or(STORAGE)?;
            if !matches(&Sha256::digest(asset.bytes()), digest) {
                return Err(STORAGE.into());
            }
            let tmp = dir.join(format!(".{name}.{}.tmp", std::process::id()));
            let mut out = fs::File::create(&tmp).map_err(|_| STORAGE)?;
            out.write_all(asset.bytes()).map_err(|_| STORAGE)?;
            drop(out);
            if fs::rename(&tmp, &path).is_err() {
                let _ = fs::remove_file(&tmp);
                if !valid(&path, digest) {
                    return Err(STORAGE.into());
                }
            }
        }
        show_progress([8, 89][i]);
    }
    Ok(dir)
}

struct Model {
    engine: OfflineRecognizer,
}

impl Model {
    fn open(dir: &Path) -> Result<Self, String> {
        let path = |n: &str| Some(dir.join(n).to_string_lossy().into_owned());
        let mut cfg = OfflineRecognizerConfig::default();
        cfg.model_config.paraformer.model = path("model.int8.onnx");
        cfg.model_config.tokens = path("tokens.txt");
        cfg.model_config.num_threads = 1;
        cfg.model_config.model_type = Some("paraformer".to_string());
        cfg.model_config.provider = Some("cpu".to_string());
        Ok(Self {
            engine: OfflineRecognizer::create(&cfg).ok_or(MODEL_ERROR)?,
        })
    }
    // A snapshot of one utterance, never a shared audio stream. The
    // recognizer is reusable, but audio and text are dropped after each call.
    fn transcribe(&self, pcm: &[f32]) -> Result<String, String> {
        let stream = self.engine.create_stream();
        stream.accept_waveform(16000, pcm);
        self.engine.decode(&stream);
        Ok(stream.get_result().ok_or(MODEL_ERROR)?.text)
    }
}

static MODEL: Mutex<Option<Model>> = Mutex::new(None);
static PROGRESS: AtomicU8 = AtomicU8::new(0);
static VIEW: Mutex<Option<Channel<u8>>> = Mutex::new(None);

fn show_progress(value: u8) {
    PROGRESS.store(value, Ordering::Relaxed);
    if let Ok(channel) = VIEW.lock() {
        if let Some(port) = channel.as_ref() {
            let _ = port.send(value);
        }
    }
}

fn prepare(app: &tauri::AppHandle) -> Result<bool, String> {
    let mut slot = MODEL.lock().map_err(|_| MODEL_ERROR)?;
    if slot.is_none() {
        show_progress(3);
        *slot = Some(Model::open(&prepare_files(app)?)?);
    }
    Ok(true)
}

pub fn preload(app: tauri::AppHandle) {
    tauri::async_runtime::spawn_blocking(move || {
        // A failed pre-load is retried on demand. The browser engine is
        // available even if the native cache cannot be written.
        let _ = prepare(&app);
    });
}

#[tauri::command]
pub async fn offline_prepare(app: tauri::AppHandle, progress: Channel<u8>) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if let Ok(mut channel) = VIEW.lock() {
            let _ = progress.send(PROGRESS.load(Ordering::Relaxed));
            *channel = Some(progress);
        }
        let result = prepare(&app);
        if let Ok(mut channel) = VIEW.lock() {
            channel.take();
        }
        result
    })
    .await
    .map_err(|_| MODEL_ERROR)?
}

#[tauri::command]
pub async fn offline_frame(request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(INVALID.into());
    };
    if !(1600 * 4..=16 * 16000 * 4).contains(&bytes.len()) || bytes.len() % 4 != 0 {
        return Err(INVALID.into());
    }
    let pcm: Vec<f32> = bytes
        .chunks_exact(4)
        .map(|t| f32::from_le_bytes(t.try_into().unwrap()))
        .collect();
    if pcm.iter().any(|t| !t.is_finite() || t.abs() > 16.0) {
        return Err(INVALID.into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let slot = MODEL.lock().map_err(|_| MODEL_ERROR)?;
        slot.as_ref().ok_or(MODEL_ERROR)?.transcribe(&pcm)
    })
    .await
    .map_err(|_| MODEL_ERROR)?
}
