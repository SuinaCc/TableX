use serde::Serialize;
use std::process::{Command, Output};

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const RUN_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
const RUN_VALUE: &str = "TableX";

fn reg(args: &[&str]) -> Result<Output, String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        Command::new("reg.exe")
            .args(args)
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|error| format!("无法运行注册表命令：{error}"))
    }
    #[cfg(not(windows))]
    {
        let _ = args;
        Err("仅支持 Windows".into())
    }
}

#[tauri::command]
pub fn autostart_status() -> bool {
    reg(&["query", RUN_KEY, "/v", RUN_VALUE])
        .map(|output| output.status.success())
        .unwrap_or(false)
}

#[tauri::command]
pub fn set_autostart(enabled: bool) -> Result<bool, String> {
    if enabled {
        let exe = std::env::current_exe().map_err(|error| format!("无法定位程序：{error}"))?;
        let value = format!("\"{}\"", exe.display());
        let output = reg(&[
            "add",
            RUN_KEY,
            "/v",
            RUN_VALUE,
            "/t",
            "REG_SZ",
            "/d",
            &value,
            "/f",
        ])?;
        if !output.status.success() {
            return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
        }
        return Ok(true);
    }

    let output = reg(&["delete", RUN_KEY, "/v", RUN_VALUE, "/f"])?;
    if output.status.success() || !autostart_status() {
        Ok(false)
    } else {
        Err(String::from_utf8_lossy(&output.stderr).trim().to_string())
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    current: String,
    latest: String,
    tag: String,
    url: String,
    name: String,
    published_at: Option<String>,
    has_update: bool,
}

fn valid_repo(repo: &str) -> bool {
    let parts: Vec<&str> = repo.split('/').collect();
    parts.len() == 2
        && parts.iter().all(|part| {
            !part.is_empty()
                && part.len() <= 100
                && part
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        })
}

fn parse_version(raw: &str) -> Vec<u64> {
    raw.trim()
        .trim_start_matches(|c| c == 'v' || c == 'V')
        .split(|c: char| c == '.' || c == '-' || c == '+')
        .filter_map(|part| part.parse::<u64>().ok())
        .collect()
}

fn is_newer(latest: &str, current: &str) -> bool {
    let left = parse_version(latest);
    let right = parse_version(current);
    let length = left.len().max(right.len());
    for index in 0..length {
        let x = left.get(index).copied().unwrap_or(0);
        let y = right.get(index).copied().unwrap_or(0);
        if x != y {
            return x > y;
        }
    }
    false
}

#[tauri::command]
pub async fn check_update(repo: String) -> Result<UpdateInfo, String> {
    let repo = repo.trim().to_string();
    if !valid_repo(&repo) {
        return Err("仓库格式应为 owner/repo".into());
    }

    let client = reqwest::Client::builder()
        .user_agent("TableX-Updater")
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|error| format!("网络客户端初始化失败：{error}"))?;
    let response = client
        .get(format!("https://api.github.com/repos/{repo}/releases/latest"))
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|error| format!("无法连接 GitHub：{error}"))?;

    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Err("没有找到 Release".into());
    }
    if !response.status().is_success() {
        return Err(format!(
            "GitHub 请求失败（{}）",
            response.status().as_u16()
        ));
    }

    let release: serde_json::Value = response
        .json()
        .await
        .map_err(|error| format!("Release 数据无效：{error}"))?;
    let tag = release
        .get("tag_name")
        .and_then(|value| value.as_str())
        .unwrap_or("")
        .to_string();
    if tag.is_empty() {
        return Err("Release 缺少版本号".into());
    }

    let latest = tag
        .trim()
        .trim_start_matches(|c| c == 'v' || c == 'V')
        .to_string();
    let current = env!("CARGO_PKG_VERSION").to_string();
    Ok(UpdateInfo {
        has_update: is_newer(&latest, &current),
        current,
        latest,
        tag,
        url: release
            .get("html_url")
            .and_then(|value| value.as_str())
            .unwrap_or("")
            .to_string(),
        name: release
            .get("name")
            .and_then(|value| value.as_str())
            .unwrap_or("")
            .to_string(),
        published_at: release
            .get("published_at")
            .and_then(|value| value.as_str())
            .map(str::to_string),
    })
}

#[tauri::command]
pub fn open_external(url: String) -> Result<(), String> {
    let target = url.trim();
    let valid = target.starts_with("https://github.com/")
        && !target
            .chars()
            .any(|c| c.is_whitespace() || c == '"' || c.is_control());
    if !valid {
        return Err("链接无效".into());
    }

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        Command::new("cmd")
            .args(["/C", "start", "", target])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map(|_| ())
            .map_err(|error| format!("无法打开链接：{error}"))
    }
    #[cfg(not(windows))]
    {
        Err("仅支持 Windows".into())
    }
}
