use keyring::Entry;
use serde::Serialize;

const SERVICE: &str = "com.tablex.desktop";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SecretStatus {
    pub has_key: bool,
    pub hint: Option<String>,
}

fn validate(provider: &str) -> Result<(), String> {
    let seeded = matches!(provider, "claude" | "gpt" | "gemini");
    let custom = provider.starts_with("m-")
        && provider.len() >= 4
        && provider.len() <= 64
        && provider[2..]
            .chars()
            .all(|value| value.is_ascii_alphanumeric() || value == '-');
    if seeded || custom {
        Ok(())
    } else {
        Err(format!("未知的模型提供商：{provider}"))
    }
}

fn entry(provider: &str) -> Result<Entry, String> {
    validate(provider)?;
    Entry::new(SERVICE, &format!("provider:{provider}"))
        .map_err(|error| format!("无法访问 Windows 凭据管理器：{error}"))
}

fn hint_of(key: &str) -> Option<String> {
    let tail: String = key.chars().rev().take(4).collect::<Vec<_>>().into_iter().rev().collect();
    if tail.is_empty() {
        None
    } else {
        Some(tail)
    }
}

pub fn get(provider: &str) -> Result<Option<String>, String> {
    match entry(provider)?.get_password() {
        Ok(key) => Ok(Some(key)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(format!("读取密钥失败：{error}")),
    }
}

pub fn status(provider: &str) -> Result<SecretStatus, String> {
    let key = get(provider)?;
    Ok(match key {
        Some(key) if !key.trim().is_empty() => SecretStatus {
            has_key: true,
            hint: hint_of(key.trim()),
        },
        _ => SecretStatus {
            has_key: false,
            hint: None,
        },
    })
}

pub fn set(provider: &str, key: &str) -> Result<SecretStatus, String> {
    let trimmed = key.trim();
    if trimmed.is_empty() {
        return Err("请先填入 API Key".into());
    }
    entry(provider)?
        .set_password(trimmed)
        .map_err(|error| format!("保存密钥失败：{error}"))?;
    Ok(SecretStatus {
        has_key: true,
        hint: hint_of(trimmed),
    })
}

pub fn clear(provider: &str) -> Result<(), String> {
    match entry(provider)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("移除密钥失败：{error}")),
    }
}
