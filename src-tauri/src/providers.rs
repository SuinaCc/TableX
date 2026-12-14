use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::time::Duration;
use tauri::ipc::Channel;
use tokio_util::sync::CancellationToken;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderFailure {
    pub message: String,
    pub status: Option<u16>,
}

impl ProviderFailure {
    pub fn new(message: impl Into<String>, status: Option<u16>) -> Self {
        Self {
            message: message.into(),
            status,
        }
    }
}

impl std::fmt::Display for ProviderFailure {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str(&self.message)
    }
}

impl std::error::Error for ProviderFailure {}

#[derive(Debug, Clone, Serialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum StreamEvent {
    Delta { text: String },
    Usage {
        input_tokens: Option<u32>,
        output_tokens: Option<u32>,
    },
}

fn default_protocol() -> String {
    "openai".into()
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamRequest {
    pub model: String,
    pub base_url: String,
    #[serde(default = "default_protocol")]
    pub protocol: String,
    pub system: String,
    pub messages: Vec<ChatTurn>,
    pub max_tokens: Option<u32>,
}

#[derive(Debug, Deserialize)]
pub struct ChatTurn {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionTest {
    pub ok: bool,
    pub message: String,
}

fn validate_protocol(protocol: &str) -> Result<(), ProviderFailure> {
    if matches!(protocol, "anthropic" | "openai" | "gemini") {
        Ok(())
    } else {
        Err(ProviderFailure::new(
            format!("未知的接口协议：{protocol}"),
            None,
        ))
    }
}

fn trim_base(value: &str, fallback: &str) -> String {
    let trimmed = value.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.to_string()
    }
}

fn streaming_client() -> Result<reqwest::Client, ProviderFailure> {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(20))
        .read_timeout(Duration::from_secs(120))
        .build()
        .map_err(|error| {
            ProviderFailure::new(format!("无法初始化网络客户端：{error}"), None)
        })
}

fn test_client() -> Result<reqwest::Client, ProviderFailure> {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|error| {
            ProviderFailure::new(format!("无法初始化网络客户端：{error}"), None)
        })
}

fn api_error_message(raw: &str) -> Option<String> {
    let parsed: serde_json::Value = serde_json::from_str(raw).ok()?;
    let message = parsed
        .get("error")
        .and_then(|error| error.get("message"))
        .and_then(|message| message.as_str())
        .or_else(|| parsed.get("message").and_then(|message| message.as_str()))?;
    Some(message.chars().take(300).collect())
}

async fn ensure_success(
    response: reqwest::Response,
) -> Result<reqwest::Response, ProviderFailure> {
    if response.status().is_success() {
        return Ok(response);
    }
    let status = response.status().as_u16();
    let raw = response.text().await.unwrap_or_default();
    let message = api_error_message(&raw)
        .unwrap_or_else(|| format!("模型服务返回错误（{status}）"));
    Err(ProviderFailure::new(message, Some(status)))
}

fn network_failure(error: reqwest::Error) -> ProviderFailure {
    if error.is_timeout() {
        ProviderFailure::new("连接超时，检查网络、Base URL 或代理设置", None)
    } else if error.is_connect() {
        ProviderFailure::new("无法连接模型服务，检查网络或 Base URL", None)
    } else {
        ProviderFailure::new(format!("网络请求失败：{error}"), None)
    }
}

async fn read_sse<F>(
    response: reqwest::Response,
    token: &CancellationToken,
    mut on_data: F,
) -> Result<bool, ProviderFailure>
where
    F: FnMut(&str) -> Result<(), ProviderFailure>,
{
    let mut stream = response.bytes_stream();
    let mut buffer: Vec<u8> = Vec::new();

    loop {
        tokio::select! {
            _ = token.cancelled() => return Ok(false),
            chunk = stream.next() => {
                let Some(chunk) = chunk else { break };
                let chunk = chunk.map_err(network_failure)?;
                buffer.extend_from_slice(&chunk);

                while let Some(position) = buffer.iter().position(|byte| *byte == b'\n') {
                    let line_bytes: Vec<u8> = buffer.drain(..=position).collect();
                    let line = String::from_utf8_lossy(&line_bytes);
                    let line = line.trim_end_matches(&['\r', '\n'][..]);
                    if let Some(data) = line.strip_prefix("data:") {
                        let data = data.trim_start();
                        if data == "[DONE]" {
                            return Ok(true);
                        }
                        if !data.is_empty() {
                            on_data(data)?;
                        }
                    }
                }

                if buffer.len() > 2 * 1024 * 1024 {
                    return Err(ProviderFailure::new(
                        "模型返回的数据过大，已中止本次请求",
                        None,
                    ));
                }
            }
        }
    }

    let tail = String::from_utf8_lossy(&buffer);
    if let Some(data) = tail.trim().strip_prefix("data:") {
        let data = data.trim_start();
        if !data.is_empty() && data != "[DONE]" {
            on_data(data)?;
        }
    }

    Ok(!token.is_cancelled())
}

pub async fn stream(
    protocol: &str,
    request: &StreamRequest,
    api_key: &str,
    token: &CancellationToken,
    on_event: &Channel<StreamEvent>,
) -> Result<(), ProviderFailure> {
    validate_protocol(protocol)?;
    match protocol {
        "anthropic" => stream_claude(request, api_key, token, on_event).await,
        "gemini" => stream_gemini(request, api_key, token, on_event).await,
        _ => stream_openai(request, api_key, token, on_event).await,
    }
}

async fn stream_claude(
    request: &StreamRequest,
    api_key: &str,
    token: &CancellationToken,
    on_event: &Channel<StreamEvent>,
) -> Result<(), ProviderFailure> {
    if request.model.trim().is_empty() {
        return Err(ProviderFailure::new("请先填入模型名", None));
    }
    let root = trim_base(&request.base_url, "https://api.anthropic.com");
    let base = if root.ends_with("/v1") {
        root
    } else {
        format!("{root}/v1")
    };
    let url = format!("{base}/messages");
    let body = serde_json::json!({
        "model": request.model.trim(),
        "max_tokens": request.max_tokens.unwrap_or(1600),
        "system": request.system,
        "messages": request.messages.iter().map(|turn| {
            serde_json::json!({ "role": turn.role, "content": turn.content })
        }).collect::<Vec<_>>(),
        "stream": true
    });

    let mut builder = streaming_client()?
        .post(url)
        .header("anthropic-version", "2023-06-01")
        .header("content-type", "application/json");
    if !api_key.trim().is_empty() {
        builder = builder.header("x-api-key", api_key);
    }
    let response = builder
        .json(&body)
        .send()
        .await
        .map_err(network_failure)?;
    let response = ensure_success(response).await?;

    let mut input_tokens: Option<u32> = None;
    let mut output_tokens: Option<u32> = None;

    let completed = read_sse(response, token, |data| {
        let value: serde_json::Value = serde_json::from_str(data).map_err(|_| {
            ProviderFailure::new("模型返回了无法解析的数据", None)
        })?;
        match value.get("type").and_then(|kind| kind.as_str()) {
            Some("message_start") => {
                input_tokens = value
                    .pointer("/message/usage/input_tokens")
                    .and_then(|value| value.as_u64())
                    .map(|value| value as u32);
            }
            Some("content_block_delta") => {
                if let Some(text) = value
                    .pointer("/delta/text")
                    .and_then(|value| value.as_str())
                {
                    if !text.is_empty() {
                        on_event
                            .send(StreamEvent::Delta {
                                text: text.to_string(),
                            })
                            .map_err(|error| {
                                ProviderFailure::new(
                                    format!("无法把回复送到界面：{error}"),
                                    None,
                                )
                            })?;
                    }
                }
            }
            Some("message_delta") => {
                if let Some(tokens) = value
                    .pointer("/usage/output_tokens")
                    .and_then(|value| value.as_u64())
                {
                    output_tokens = Some(tokens as u32);
                }
            }
            Some("error") => {
                let message = value
                    .pointer("/error/message")
                    .and_then(|value| value.as_str())
                    .unwrap_or("模型服务返回错误");
                return Err(ProviderFailure::new(message, None));
            }
            _ => {}
        }
        Ok(())
    })
    .await?;

    if completed && (input_tokens.is_some() || output_tokens.is_some()) {
        on_event
            .send(StreamEvent::Usage {
                input_tokens,
                output_tokens,
            })
            .map_err(|error| {
                ProviderFailure::new(format!("无法把用量送到界面：{error}"), None)
            })?;
    }
    Ok(())
}

async fn stream_openai(
    request: &StreamRequest,
    api_key: &str,
    token: &CancellationToken,
    on_event: &Channel<StreamEvent>,
) -> Result<(), ProviderFailure> {
    if request.model.trim().is_empty() {
        return Err(ProviderFailure::new("请先填入模型名", None));
    }
    let base = trim_base(&request.base_url, "https://api.openai.com/v1");
    let url = format!("{base}/chat/completions");

    let mut messages = Vec::with_capacity(request.messages.len() + 1);
    messages.push(serde_json::json!({
        "role": "system",
        "content": request.system
    }));
    messages.extend(request.messages.iter().map(|turn| {
        serde_json::json!({ "role": turn.role, "content": turn.content })
    }));

    let mut body = serde_json::json!({
        "model": request.model.trim(),
        "messages": messages,
        "stream": true,
        "stream_options": { "include_usage": true }
    });
    if let Some(max_tokens) = request.max_tokens {
        body["max_completion_tokens"] = serde_json::json!(max_tokens);
    }

    let mut builder = streaming_client()?
        .post(url)
        .header("content-type", "application/json");
    if !api_key.trim().is_empty() {
        builder = builder.header("authorization", format!("Bearer {api_key}"));
    }
    let response = builder
        .json(&body)
        .send()
        .await
        .map_err(network_failure)?;
    let response = ensure_success(response).await?;

    let mut input_tokens: Option<u32> = None;
    let mut output_tokens: Option<u32> = None;

    let completed = read_sse(response, token, |data| {
        let value: serde_json::Value = serde_json::from_str(data).map_err(|_| {
            ProviderFailure::new("模型返回了无法解析的数据", None)
        })?;

        if let Some(message) = value
            .pointer("/error/message")
            .and_then(|value| value.as_str())
        {
            return Err(ProviderFailure::new(message, None));
        }

        if let Some(text) = value
            .pointer("/choices/0/delta/content")
            .and_then(|value| value.as_str())
        {
            if !text.is_empty() {
                on_event
                    .send(StreamEvent::Delta {
                        text: text.to_string(),
                    })
                    .map_err(|error| {
                        ProviderFailure::new(
                            format!("无法把回复送到界面：{error}"),
                            None,
                        )
                    })?;
            }
        }

        if value.get("usage").is_some_and(|usage| !usage.is_null()) {
            input_tokens = value
                .pointer("/usage/prompt_tokens")
                .and_then(|value| value.as_u64())
                .map(|value| value as u32);
            output_tokens = value
                .pointer("/usage/completion_tokens")
                .and_then(|value| value.as_u64())
                .map(|value| value as u32);
        }
        Ok(())
    })
    .await?;

    if completed && (input_tokens.is_some() || output_tokens.is_some()) {
        on_event
            .send(StreamEvent::Usage {
                input_tokens,
                output_tokens,
            })
            .map_err(|error| {
                ProviderFailure::new(format!("无法把用量送到界面：{error}"), None)
            })?;
    }
    Ok(())
}

async fn stream_gemini(
    request: &StreamRequest,
    api_key: &str,
    token: &CancellationToken,
    on_event: &Channel<StreamEvent>,
) -> Result<(), ProviderFailure> {
    if request.model.trim().is_empty() {
        return Err(ProviderFailure::new("请先填入模型名", None));
    }
    let base = trim_base(
        &request.base_url,
        "https://generativelanguage.googleapis.com/v1beta",
    );
    let url = format!(
        "{base}/models/{}:streamGenerateContent?alt=sse",
        request.model.trim()
    );

    let mut contents = Vec::with_capacity(request.messages.len());
    for turn in &request.messages {
        let role = if turn.role == "assistant" {
            "model"
        } else {
            "user"
        };
        contents.push(serde_json::json!({
            "role": role,
            "parts": [{ "text": turn.content }]
        }));
    }

    let mut body = serde_json::json!({
        "systemInstruction": { "parts": [{ "text": request.system }] },
        "contents": contents
    });
    if let Some(max_tokens) = request.max_tokens {
        body["generationConfig"] = serde_json::json!({
            "maxOutputTokens": max_tokens
        });
    }

    let mut builder = streaming_client()?
        .post(url)
        .header("content-type", "application/json");
    if !api_key.trim().is_empty() {
        builder = builder.header("x-goog-api-key", api_key);
    }
    let response = builder
        .json(&body)
        .send()
        .await
        .map_err(network_failure)?;
    let response = ensure_success(response).await?;

    let mut input_tokens: Option<u32> = None;
    let mut output_tokens: Option<u32> = None;

    let completed = read_sse(response, token, |data| {
        let value: serde_json::Value = serde_json::from_str(data).map_err(|_| {
            ProviderFailure::new("模型返回了无法解析的数据", None)
        })?;

        if let Some(message) = value
            .pointer("/error/message")
            .and_then(|value| value.as_str())
        {
            return Err(ProviderFailure::new(message, None));
        }

        if let Some(candidates) = value.get("candidates").and_then(|value| value.as_array()) {
            for candidate in candidates {
                if let Some(parts) = candidate
                    .pointer("/content/parts")
                    .and_then(|value| value.as_array())
                {
                    for part in parts {
                        if let Some(text) = part.get("text").and_then(|value| value.as_str()) {
                            if !text.is_empty() {
                                on_event
                                    .send(StreamEvent::Delta {
                                        text: text.to_string(),
                                    })
                                    .map_err(|error| {
                                        ProviderFailure::new(
                                            format!("无法把回复送到界面：{error}"),
                                            None,
                                        )
                                    })?;
                            }
                        }
                    }
                }
            }
        }

        if let Some(usage) = value.get("usageMetadata") {
            input_tokens = usage
                .get("promptTokenCount")
                .and_then(|value| value.as_u64())
                .map(|value| value as u32);
            output_tokens = usage
                .get("candidatesTokenCount")
                .and_then(|value| value.as_u64())
                .map(|value| value as u32);
        }
        Ok(())
    })
    .await?;

    if completed && (input_tokens.is_some() || output_tokens.is_some()) {
        on_event
            .send(StreamEvent::Usage {
                input_tokens,
                output_tokens,
            })
            .map_err(|error| {
                ProviderFailure::new(format!("无法把用量送到界面：{error}"), None)
            })?;
    }
    Ok(())
}

pub async fn test(
    protocol: &str,
    base_url: &str,
    model: &str,
    api_key: &str,
) -> Result<ConnectionTest, ProviderFailure> {
    validate_protocol(protocol)?;
    if model.trim().is_empty() {
        return Ok(ConnectionTest {
            ok: false,
            message: "请先填入模型名".into(),
        });
    }

    let client = test_client()?;
    let has_key = !api_key.trim().is_empty();
    let request = if protocol == "anthropic" {
        let root = trim_base(base_url, "https://api.anthropic.com");
        let base = if root.ends_with("/v1") {
            root
        } else {
            format!("{root}/v1")
        };
        let request = client
            .get(format!("{base}/models?limit=1"))
            .header("anthropic-version", "2023-06-01");
        if has_key {
            request.header("x-api-key", api_key)
        } else {
            request
        }
    } else if protocol == "gemini" {
        let base = trim_base(
            base_url,
            "https://generativelanguage.googleapis.com/v1beta",
        );
        let request = client.get(format!("{base}/models"));
        if has_key {
            request.header("x-goog-api-key", api_key)
        } else {
            request
        }
    } else {
        let base = trim_base(base_url, "https://api.openai.com/v1");
        let request = client.get(format!("{base}/models"));
        if has_key {
            request.header("authorization", format!("Bearer {api_key}"))
        } else {
            request
        }
    };

    match request.send().await {
        Ok(response) if response.status().is_success() => Ok(ConnectionTest {
            ok: true,
            message: "连接成功，模型可用".into(),
        }),
        Ok(response) => {
            let status = response.status().as_u16();
            let raw = response.text().await.unwrap_or_default();
            let message = match status {
                401 | 403 => format!("密钥无效或没有权限（{status}）"),
                404 => "模型或接口地址不存在（404），检查模型名与 Base URL".into(),
                _ => api_error_message(&raw)
                    .unwrap_or_else(|| format!("请求失败（{status}）")),
            };
            Ok(ConnectionTest { ok: false, message })
        }
        Err(error) => Err(network_failure(error)),
    }
}
