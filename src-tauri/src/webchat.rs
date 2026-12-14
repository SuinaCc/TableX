use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::Value;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tokio_util::sync::CancellationToken;

#[derive(Default)]
pub struct WebChatRegistry(pub Mutex<HashMap<String, CancellationToken>>);

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WebChatEvent {
    #[serde(rename = "type")]
    kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    message: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WebChatStatus {
    open: bool,
    url: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WebChatProbe {
    open: bool,
    ready: bool,
    composer: bool,
    generating: bool,
    url: Option<String>,
    title: Option<String>,
    hint: String,
}

const ADAPTER: &str = include_str!("../assets/webchat-adapter.js");

fn label_for(provider: &str) -> String {
    format!("webchat-{provider}")
}

fn default_url(provider: &str) -> Option<&'static str> {
    match provider {
        "claude" => Some("https://claude.ai/new"),
        "gpt" => Some("https://chatgpt.com/"),
        "gemini" => Some("https://gemini.google.com/app"),
        _ => None,
    }
}

fn title_for(provider: &str) -> &'static str {
    match provider {
        "claude" => "Claude 网页版",
        "gpt" => "ChatGPT 网页版",
        "gemini" => "Gemini 网页版",
        _ => "网页版聊天",
    }
}

fn web_url(provider: &str) -> Result<tauri::Url, String> {
    let fallback = default_url(provider).ok_or_else(|| "不支持的模型".to_string())?;
    let key = format!("TABLEX_WEBCHAT_{}_URL", provider.to_uppercase());
    let raw = std::env::var(&key).unwrap_or_else(|_| fallback.to_string());
    raw.parse::<tauri::Url>()
        .map_err(|error| format!("网页版地址无效：{error}"))
}

fn ensure_window(app: &AppHandle, provider: &str) -> Result<(WebviewWindow, bool), String> {
    let label = label_for(provider);
    if let Some(window) = app.get_webview_window(&label) {
        return Ok((window, false));
    }

    let url = web_url(provider)?;
    let window = WebviewWindowBuilder::new(app, &label, WebviewUrl::External(url))
        .title(title_for(provider))
        .inner_size(1180.0, 820.0)
        .min_inner_size(760.0, 560.0)
        .center()
        .decorations(true)
        .resizable(true)
        .closable(true)
        .initialization_script(ADAPTER)
        .build()
        .map_err(|error| format!("无法打开网页版窗口：{error}"))?;

    Ok((window, true))
}

async fn eval_json(window: &WebviewWindow, script: &str) -> Result<Value, String> {
    let (sender, receiver) = tokio::sync::oneshot::channel::<String>();
    let sender = std::sync::Mutex::new(Some(sender));
    window
        .eval_with_callback(script.to_string(), move |raw| {
            let sender = sender.lock().ok().and_then(|mut slot| slot.take());
            if let Some(sender) = sender {
                let _ = sender.send(raw);
            }
        })
        .map_err(|error| format!("无法执行网页脚本：{error}"))?;

    let raw = tokio::time::timeout(Duration::from_secs(8), receiver)
        .await
        .map_err(|_| "网页脚本超时".to_string())?
        .map_err(|_| "网页脚本无响应".to_string())?;

    if raw.trim().is_empty() || raw == "null" {
        return Ok(Value::Null);
    }
    serde_json::from_str(&raw).map_err(|error| format!("网页返回格式异常：{error}"))
}

fn read_script() -> &'static str {
    "window.__TABLEX_WEB__ ? window.__TABLEX_WEB__.read() : null"
}

async fn wait_for_composer(
    window: &WebviewWindow,
    token: &CancellationToken,
) -> Result<(u64, String), String> {
    let deadline = Instant::now() + Duration::from_secs(45);
    while Instant::now() < deadline {
        if token.is_cancelled() {
            return Err("已停止".to_string());
        }
        if let Ok(value) = eval_json(window, read_script()).await {
            if value.get("composer").and_then(Value::as_bool) == Some(true) {
                let count = value.get("count").and_then(Value::as_u64).unwrap_or(0);
                let text = value
                    .get("text")
                    .and_then(Value::as_str)
                    .unwrap_or_default()
                    .to_string();
                return Ok((count, text));
            }
        }
        tokio::time::sleep(Duration::from_millis(500)).await;
    }
    Err("没有找到网页版的输入框。请先在打开的窗口中登录并打开一个对话，然后重试。".into())
}

async fn run_ask(
    window: &WebviewWindow,
    prompt: &str,
    token: &CancellationToken,
    on_event: &Channel<WebChatEvent>,
) -> Result<(), String> {
    let (baseline_count, baseline_text) = wait_for_composer(window, token).await?;
    if token.is_cancelled() {
        return Ok(());
    }

    let prompt_json = serde_json::to_string(prompt)
        .map_err(|error| format!("无法编码消息：{error}"))?;
    let send_script = format!("window.__TABLEX_WEB__.send({prompt_json})");
    let sent = eval_json(window, &send_script).await?;
    if sent.get("ok").and_then(Value::as_bool) != Some(true) {
        return Err("无法写入网页版输入框，请确认窗口已加载完成。".into());
    }

    let started = Instant::now();
    let mut last_text = String::new();
    let mut last_change = Instant::now();
    let mut saw_new = false;
    let mut eval_failures = 0u8;

    loop {
        if token.is_cancelled() {
            let _ = eval_json(
                window,
                "window.__TABLEX_WEB__ ? window.__TABLEX_WEB__.stop() : null",
            )
            .await;
            return Ok(());
        }

        if started.elapsed() > Duration::from_secs(300) {
            return Err("网页版响应超时。请检查该窗口是否仍在生成或需要登录。".into());
        }

        match eval_json(window, read_script()).await {
            Ok(value) => {
                eval_failures = 0;
                if !value.is_null() {
                    let count = value.get("count").and_then(Value::as_u64).unwrap_or(0);
                    let text = value
                        .get("text")
                        .and_then(Value::as_str)
                        .unwrap_or_default()
                        .to_string();
                    let generating =
                        value.get("generating").and_then(Value::as_bool) == Some(true);

                    if (count > baseline_count || text != baseline_text)
                        && !text.is_empty()
                    {
                        saw_new = true;
                    }

                    if saw_new {
                        if text != last_text {
                            last_text = text.clone();
                            last_change = Instant::now();
                            let _ = on_event.send(WebChatEvent {
                                kind: "replace".into(),
                                text: Some(text),
                                message: None,
                            });
                        }
                        if !generating
                            && !last_text.trim().is_empty()
                            && last_change.elapsed() >= Duration::from_millis(2200)
                        {
                            return Ok(());
                        }
                    }

                    if !saw_new && started.elapsed() > Duration::from_secs(90) {
                        return Err("网页版没有产生新回复。请确认已登录、输入框可用，或手动在该窗口发送一次。".into());
                    }
                }
            }
            Err(_) => {
                eval_failures += 1;
                if eval_failures >= 4 {
                    return Err("网页版窗口已关闭或被刷新，请重新打开后重试。".into());
                }
            }
        }

        tokio::time::sleep(Duration::from_millis(700)).await;
    }
}

#[tauri::command]
pub async fn open_web_chat(app: AppHandle, provider: String) -> Result<(), String> {
    let (window, _) = ensure_window(&app, &provider)?;
    let _ = window.show();
    let _ = window.set_focus();
    Ok(())
}

#[tauri::command]
pub async fn close_web_chat(app: AppHandle, provider: String) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(&label_for(&provider)) {
        // `destroy` avoids pages with unload handlers keeping the window alive.
        window.destroy().map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn web_chat_status(app: AppHandle, provider: String) -> WebChatStatus {
    match app.get_webview_window(&label_for(&provider)) {
        Some(window) => WebChatStatus {
            open: true,
            url: window.url().ok().map(|url| url.to_string()),
        },
        None => WebChatStatus {
            open: false,
            url: None,
        },
    }
}

#[tauri::command]
pub async fn web_chat_probe(app: AppHandle, provider: String) -> WebChatProbe {
    let Some(window) = app.get_webview_window(&label_for(&provider)) else {
        return WebChatProbe {
            open: false,
            ready: false,
            composer: false,
            generating: false,
            url: None,
            title: None,
            hint: "窗口未打开，先点「打开」并登录。".into(),
        };
    };

    match eval_json(&window, read_script()).await {
        Ok(value) if !value.is_null() => {
            let composer = value
                .get("composer")
                .and_then(Value::as_bool)
                .unwrap_or(false);
            let generating = value
                .get("generating")
                .and_then(Value::as_bool)
                .unwrap_or(false);
            let url = value
                .get("url")
                .and_then(Value::as_str)
                .map(str::to_string)
                .or_else(|| window.url().ok().map(|url| url.to_string()));
            let title = value
                .get("title")
                .and_then(Value::as_str)
                .map(str::to_string);
            let hint = if composer {
                "输入框正常，可以发送。"
            } else {
                "没有找到输入框：请登录并打开一个对话。"
            };
            WebChatProbe {
                open: true,
                ready: composer,
                composer,
                generating,
                url,
                title,
                hint: hint.into(),
            }
        }
        _ => WebChatProbe {
            open: true,
            ready: false,
            composer: false,
            generating: false,
            url: window.url().ok().map(|url| url.to_string()),
            title: None,
            hint: "页面尚未加载完成或适配脚本未注入，刷新后再试。".into(),
        },
    }
}

#[tauri::command]
pub async fn web_chat_ask(
    app: AppHandle,
    provider: String,
    request_id: String,
    prompt: String,
    on_event: Channel<WebChatEvent>,
    registry: State<'_, WebChatRegistry>,
) -> Result<(), String> {
    let (window, created) = ensure_window(&app, &provider)?;
    if created {
        let _ = window.show();
        let _ = window.set_focus();
    }

    let token = CancellationToken::new();
    if let Ok(mut streams) = registry.0.lock() {
        streams.insert(request_id.clone(), token.clone());
    }

    let result = run_ask(&window, &prompt, &token, &on_event).await;

    if let Ok(mut streams) = registry.0.lock() {
        streams.remove(&request_id);
    }

    result
}

#[tauri::command]
pub fn stop_web_chat(request_id: String, registry: State<'_, WebChatRegistry>) {
    if let Ok(streams) = registry.0.lock() {
        if let Some(token) = streams.get(&request_id) {
            token.cancel();
        }
    }
}
