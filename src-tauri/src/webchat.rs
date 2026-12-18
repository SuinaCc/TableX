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

/// Web chat UIs clip or reflow very long prompts. Once the prompt bubble is
/// clipped, the adapter's line-based anchor (which matches the prompt's tail
/// lines) can no longer locate the turn, and the reply is silently lost.
///
/// Cap the injected prompt by keeping the head (goal + constraints) and the
/// tail (the current-round instruction that the anchor matches), replacing the
/// dropped middle with a short marker. This keeps one prompt = one reply, which
/// splitting the prompt into several messages would break.
const WEB_PROMPT_LIMIT: usize = 8000;

fn boundary_head(chars: &[char], max: usize) -> String {
    if chars.len() <= max {
        return chars.iter().collect();
    }
    let window = &chars[..max];
    let cut = window
        .windows(2)
        .rposition(|w| w[0] == '\n' && w[1] == '\n')
        .map(|i| i + 2)
        .unwrap_or(max);
    window[..cut].iter().collect()
}

fn boundary_tail(chars: &[char], max: usize) -> String {
    if chars.len() <= max {
        return chars.iter().collect();
    }
    let window = &chars[chars.len() - max..];
    let cut = window
        .windows(2)
        .position(|w| w[0] == '\n' && w[1] == '\n')
        .unwrap_or(0);
    window[cut..].iter().collect()
}

fn fit_web_prompt(prompt: &str) -> String {
    let chars: Vec<char> = prompt.chars().collect();
    if chars.len() <= WEB_PROMPT_LIMIT {
        return prompt.to_string();
    }
    // Reserve at least 1200 chars at the tail so the anchor's last lines stay
    // present in the rendered prompt bubble.
    let tail_budget = (WEB_PROMPT_LIMIT / 3).max(1200);
    let head_budget = WEB_PROMPT_LIMIT.saturating_sub(tail_budget);
    let head = boundary_head(&chars, head_budget);
    let tail = boundary_tail(&chars, tail_budget);
    let omitted = chars
        .len()
        .saturating_sub(head.chars().count() + tail.chars().count());
    format!(
        "{}\n\n［中间约 {} 字已省略以适配网页输入框］\n\n{}",
        head, omitted, tail
    )
}

fn safe_label(provider: &str) -> String {
    let mut label: String = provider
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
        .take(64)
        .collect();
    if label.is_empty() {
        label.push_str("member");
    }
    label
}

fn label_for(provider: &str) -> String {
    format!("webchat-{}", safe_label(provider))
}

fn seeded_url(provider: &str) -> Option<&'static str> {
    match provider {
        "claude" => Some("https://claude.ai/new"),
        "gpt" => Some("https://chatgpt.com/"),
        "gemini" => Some("https://gemini.google.com/app"),
        _ => None,
    }
}

fn window_title(provider: &str, title: Option<&str>) -> String {
    if let Some(name) = title.map(str::trim).filter(|name| !name.is_empty()) {
        return format!("{name} 网页版");
    }
    match provider {
        "claude" => "Claude 网页版".into(),
        "gpt" => "ChatGPT 网页版".into(),
        "gemini" => "Gemini 网页版".into(),
        _ => "网页版聊天".into(),
    }
}

/// Configured URL wins over the seeded default; only http(s) is allowed.
fn web_url(provider: &str, provided: Option<&str>) -> Result<tauri::Url, String> {
    let key = format!(
        "TABLEX_WEBCHAT_{}_URL",
        provider.to_ascii_uppercase().replace('-', "_")
    );
    let raw = match std::env::var(&key) {
        Ok(value) if !value.trim().is_empty() => value,
        _ => provided
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_string)
            .or_else(|| seeded_url(provider).map(str::to_string))
            .ok_or_else(|| "请先填写网页版地址".to_string())?,
    };
    let url = raw
        .parse::<tauri::Url>()
        .map_err(|error| format!("网页版地址无效：{error}"))?;
    if !matches!(url.scheme(), "http" | "https") {
        return Err("网页版地址只支持 http(s)".into());
    }
    Ok(url)
}

fn ensure_window(
    app: &AppHandle,
    provider: &str,
    url: Option<&str>,
    title: Option<&str>,
) -> Result<(WebviewWindow, bool), String> {
    let label = label_for(provider);
    if let Some(window) = app.get_webview_window(&label) {
        return Ok((window, false));
    }

    let url = web_url(provider, url)?;
    // Conversations run against this window in the background; only the
    // explicit "登录" action shows it.
    let mut builder = WebviewWindowBuilder::new(app, &label, WebviewUrl::External(url))
        .title(window_title(provider, title))
        .inner_size(1180.0, 820.0)
        .min_inner_size(760.0, 560.0)
        .center()
        .decorations(true)
        .resizable(true)
        .closable(true)
        .visible(false)
        .initialization_script(ADAPTER);
    if let Some(icon) = app.default_window_icon() {
        builder = builder
            .icon(icon.clone())
            .map_err(|error| format!("无法设置窗口图标：{error}"))?;
    }
    let window = builder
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
    Err("没有找到网页版的输入框。请先在设置中打开网页版窗口完成登录。".into())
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

    let fitted = fit_web_prompt(prompt);
    let prompt_json = serde_json::to_string(&fitted)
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

        if started.elapsed() > Duration::from_secs(420) {
            // Some sites keep a "stop" control in the DOM after generation
            // ends, so `generating` never clears. If we already streamed a
            // reply, deliver it instead of failing the whole roundtable.
            if saw_new && !last_text.trim().is_empty() {
                return Ok(());
            }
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
                    let pending =
                        value.get("pending").and_then(Value::as_bool) == Some(true);

                    if (count > baseline_count || text != baseline_text)
                        && !text.trim().is_empty()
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
                        // Normal case: the site dropped its stop control.
                        // Fallback: some sites leave the control in the DOM so
                        // `generating` stays true forever — a settled transcript
                        // for a while is enough to treat the reply as complete.
                        let settled = last_change.elapsed() >= Duration::from_millis(2200);
                        let settled_fallback =
                            last_change.elapsed() >= Duration::from_secs(12);
                        if !last_text.trim().is_empty()
                            && ((!generating && settled) || settled_fallback)
                        {
                            return Ok(());
                        }
                    }

                    // The composer still holds our prompt well after send():
                    // the site never submitted it (disabled send button, stale
                    // login, editor not accepting input). Fail fast with a
                    // message the user can act on instead of waiting minutes.
                    if !saw_new && pending && started.elapsed() > Duration::from_secs(20) {
                        return Err(
                            "网页版消息没有发出（输入框仍有内容）。请打开网页版窗口确认已登录且输入框可正常发送后重试。"
                                .into(),
                        );
                    }

                    if !saw_new && started.elapsed() > Duration::from_secs(150) {
                        let message = if pending {
                            "网页版没有产生新回复：消息似乎没有发出（输入框仍有内容）。请打开网页版窗口确认已登录且可发送。"
                        } else {
                            "网页版没有产生新回复。请确认已登录且输入框可用。"
                        };
                        return Err(message.into());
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
pub async fn open_web_chat(
    app: AppHandle,
    provider: String,
    url: Option<String>,
    title: Option<String>,
) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(&label_for(&provider)) {
        let target = web_url(&provider, url.as_deref())?;
        // Only a different host means the login page moved; reloading for a
        // path change would discard the page's current conversation.
        let other_host = window
            .url()
            .ok()
            .map(|current| current.host_str() != target.host_str())
            .unwrap_or(false);
        if other_host {
            window
                .navigate(target)
                .map_err(|error| format!("无法打开网页版地址：{error}"))?;
        }
        let _ = window.set_title(&window_title(&provider, title.as_deref()));
        let _ = window.show();
        let _ = window.set_focus();
        return Ok(());
    }

    let (window, _) = ensure_window(
        &app,
        &provider,
        url.as_deref(),
        title.as_deref(),
    )?;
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
            hint: "网页版窗口未打开。先在设置中完成登录。".into(),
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
                "没有找到输入框：请先在设置中登录。"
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
    url: Option<String>,
    title: Option<String>,
    request_id: String,
    prompt: String,
    on_event: Channel<WebChatEvent>,
    registry: State<'_, WebChatRegistry>,
) -> Result<(), String> {
    // Never reveal the window for a conversation: replies stream into the
    // main window. Users who are not logged in open it from settings.
    let (window, _) = ensure_window(
        &app,
        &provider,
        url.as_deref(),
        title.as_deref(),
    )?;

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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn web_url_accepts_http_and_rejects_other_schemes() {
        let url = web_url("test-https", Some("https://example.com/chat")).unwrap();
        assert_eq!(url.scheme(), "https");
        let url = web_url("test-http", Some("http://localhost:3000")).unwrap();
        assert_eq!(url.scheme(), "http");

        assert!(web_url("test-js", Some("javascript:alert(1)")).is_err());
        assert!(web_url("test-file", Some("file:///C:/secret.txt")).is_err());
        assert!(web_url("test-empty", Some("  ")).is_err());
    }

    #[test]
    fn window_labels_are_safe() {
        assert_eq!(label_for("gpt"), "webchat-gpt");
        assert_eq!(label_for("member 1/../x"), "webchat-member1x");
        assert_eq!(label_for("成员"), "webchat-member");
    }

    #[test]
    fn titles_follow_the_configured_name() {
        assert_eq!(window_title("gpt", None), "ChatGPT 网页版");
        assert_eq!(window_title("gpt", Some("阿严")), "阿严 网页版");
        assert_eq!(window_title("deepseek", Some("")), "网页版聊天");
    }

    #[test]
    fn fit_web_prompt_keeps_short_prompts_untouched() {
        let short = "目标：做个方案\n\n请开始第 3 轮：交叉评审。";
        assert_eq!(fit_web_prompt(short), short);
    }

    #[test]
    fn fit_web_prompt_caps_long_prompts_and_keeps_head_and_tail() {
        let head = "目标：完成一份可交付方案";
        let filler = "中间initially初稿内容".repeat(2000);
        let tail = "请开始第 4 轮：收敛并交付最终 Markdown。";
        let long = format!("{head}\n\n{filler}\n\n{tail}");
        assert!(long.chars().count() > WEB_PROMPT_LIMIT);

        let fitted = fit_web_prompt(&long);
        assert!(fitted.chars().count() < long.chars().count());
        assert!(fitted.contains(head));
        assert!(fitted.contains(tail));
        assert!(fitted.contains("已省略"));
    }
}
