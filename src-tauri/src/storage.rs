use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;

pub struct Database(pub Mutex<Connection>);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredUsage {
    pub input_tokens: Option<u32>,
    pub output_tokens: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredMessage {
    pub id: String,
    pub author: String,
    pub text: String,
    pub time: String,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub usage: Option<StoredUsage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageEvent {
    pub agent: String,
    pub model: String,
    pub input_tokens: u32,
    pub output_tokens: u32,
    pub source: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageBucket {
    pub agent: String,
    pub model: String,
    pub input_tokens: u64,
    pub output_tokens: u64,
    pub requests: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageSummary {
    pub month: Vec<UsageBucket>,
    pub today: Vec<UsageBucket>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredRoomTask {
    pub room_id: String,
    pub task_json: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredRoomRun {
    pub room_id: String,
    pub run_id: String,
    pub status: String,
    pub task_json: String,
    pub events_json: String,
    pub whiteboard_json: String,
    pub deliverable_json: Option<String>,
    pub used_tokens: i64,
    pub cost_cny: f64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredArtifact {
    pub run_id: String,
    pub title: String,
    pub summary: String,
    pub sections_json: String,
    pub filename: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RoomRunSummary {
    pub run_id: String,
    pub status: String,
    pub used_tokens: i64,
    pub cost_cny: f64,
    pub updated_at: String,
    pub message_count: i64,
    pub deliverable_title: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoomRecord {
    pub room_id: String,
    pub title: String,
    pub template: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RoomListEntry {
    pub room_id: String,
    pub title: String,
    pub template: String,
    pub created_at: String,
    pub updated_at: String,
    pub task_json: Option<String>,
    pub run_status: Option<String>,
    pub run_updated_at: Option<String>,
}

fn valid_agent(provider: &str) -> Result<(), String> {
    // Built-ins use fixed ids; user-added members use an `m-` prefixed id.
    // Both must be accepted so custom members can persist chats and usage.
    if matches!(provider, "claude" | "gpt" | "gemini") || provider.starts_with("m-") {
        Ok(())
    } else {
        Err(format!("未知的模型提供商：{provider}"))
    }
}

pub fn open(path: &std::path::Path) -> Result<Connection, String> {
    let connection =
        Connection::open(path).map_err(|error| format!("无法打开本地数据库：{error}"))?;
    connection
        .execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA foreign_keys = ON;
             CREATE TABLE IF NOT EXISTS private_messages (
               agent TEXT NOT NULL,
               position INTEGER NOT NULL,
               id TEXT NOT NULL,
               author TEXT NOT NULL,
               text TEXT NOT NULL,
               time TEXT NOT NULL,
               status TEXT,
               input_tokens INTEGER,
               output_tokens INTEGER,
               PRIMARY KEY (agent, position)
             );
             CREATE TABLE IF NOT EXISTS usage_events (
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               agent TEXT NOT NULL,
               model TEXT NOT NULL,
               input_tokens INTEGER NOT NULL,
               output_tokens INTEGER NOT NULL,
               source TEXT NOT NULL,
               created_at TEXT NOT NULL
             );
             CREATE INDEX IF NOT EXISTS usage_events_created_at
               ON usage_events (created_at);
             CREATE TABLE IF NOT EXISTS rooms (
               room_id TEXT PRIMARY KEY,
               title TEXT NOT NULL,
               template TEXT NOT NULL,
               created_at TEXT NOT NULL,
               updated_at TEXT NOT NULL
             );
             CREATE TABLE IF NOT EXISTS room_tasks (
               room_id TEXT PRIMARY KEY,
               task_json TEXT NOT NULL,
               updated_at TEXT NOT NULL
             );
             CREATE TABLE IF NOT EXISTS room_runs (
               run_id TEXT PRIMARY KEY,
               room_id TEXT NOT NULL,
               status TEXT NOT NULL,
               task_json TEXT NOT NULL,
               events_json TEXT NOT NULL,
               whiteboard_json TEXT NOT NULL,
               deliverable_json TEXT,
               used_tokens INTEGER NOT NULL,
               cost_cny REAL NOT NULL,
               updated_at TEXT NOT NULL
             );
             CREATE INDEX IF NOT EXISTS room_runs_room_updated
               ON room_runs (room_id, updated_at);
             CREATE TABLE IF NOT EXISTS room_artifacts (
               run_id TEXT PRIMARY KEY,
               title TEXT NOT NULL,
               summary TEXT NOT NULL,
               sections_json TEXT NOT NULL,
               filename TEXT NOT NULL,
               created_at TEXT NOT NULL
             );",
        )
        .map_err(|error| format!("无法初始化本地数据库：{error}"))?;
    ensure_room_sort_order(&connection)?;
    ensure_room_members_column(&connection)?;
    Ok(connection)
}

fn ensure_room_sort_order(connection: &Connection) -> Result<(), String> {
    let exists: i64 = connection
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('rooms') WHERE name = 'sort_order'",
            [],
            |row| row.get(0),
        )
        .map_err(|error| format!("无法检查圆桌表结构：{error}"))?;
    if exists == 0 {
        connection
            .execute(
                "ALTER TABLE rooms ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0",
                [],
            )
            .map_err(|error| format!("无法升级圆桌表结构：{error}"))?;
    }
    Ok(())
}

fn ensure_room_members_column(connection: &Connection) -> Result<(), String> {
    let exists: i64 = connection
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('rooms') WHERE name = 'members_json'",
            [],
            |row| row.get(0),
        )
        .map_err(|error| format!("无法检查圆桌成员表结构：{error}"))?;
    if exists == 0 {
        connection
            .execute("ALTER TABLE rooms ADD COLUMN members_json TEXT", [])
            .map_err(|error| format!("无法升级圆桌成员表结构：{error}"))?;
    }
    Ok(())
}

pub fn load(
    database: &Database,
) -> Result<HashMap<String, Vec<StoredMessage>>, String> {
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let mut statement = connection
        .prepare(
            "SELECT agent, id, author, text, time, status, input_tokens, output_tokens
             FROM private_messages
             ORDER BY agent ASC, position ASC",
        )
        .map_err(|error| format!("无法读取会话：{error}"))?;

    let rows = statement
        .query_map([], |row| {
            let input: Option<i64> = row.get(6)?;
            let output: Option<i64> = row.get(7)?;
            Ok((
                row.get::<_, String>(0)?,
                StoredMessage {
                    id: row.get(1)?,
                    author: row.get(2)?,
                    text: row.get(3)?,
                    time: row.get(4)?,
                    status: row.get(5)?,
                    usage: if input.is_some() || output.is_some() {
                        Some(StoredUsage {
                            input_tokens: input.map(|value| value.max(0) as u32),
                            output_tokens: output.map(|value| value.max(0) as u32),
                        })
                    } else {
                        None
                    },
                },
            ))
        })
        .map_err(|error| format!("无法读取会话：{error}"))?;

    let mut chats: HashMap<String, Vec<StoredMessage>> = HashMap::new();
    for row in rows {
        let (agent, message) = row.map_err(|error| format!("无法读取会话：{error}"))?;
        chats.entry(agent).or_default().push(message);
    }
    Ok(chats)
}

pub fn save(
    database: &Database,
    agent: &str,
    messages: &[StoredMessage],
) -> Result<(), String> {
    valid_agent(agent)?;
    let mut connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("无法写入会话：{error}"))?;
    transaction
        .execute("DELETE FROM private_messages WHERE agent = ?1", [agent])
        .map_err(|error| format!("无法写入会话：{error}"))?;

    {
        let mut statement = transaction
            .prepare(
                "INSERT INTO private_messages
                   (agent, position, id, author, text, time, status, input_tokens, output_tokens)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            )
            .map_err(|error| format!("无法写入会话：{error}"))?;
        for (position, message) in messages.iter().enumerate() {
            statement
                .execute(params![
                    agent,
                    position as i64,
                    message.id,
                    message.author,
                    message.text,
                    message.time,
                    message.status,
                    message.usage.as_ref().and_then(|usage| usage.input_tokens),
                    message.usage.as_ref().and_then(|usage| usage.output_tokens),
                ])
                .map_err(|error| format!("无法写入会话：{error}"))?;
        }
    }

    transaction
        .commit()
        .map_err(|error| format!("无法写入会话：{error}"))?;
    Ok(())
}

pub fn record_usage(database: &Database, event: &UsageEvent) -> Result<(), String> {
    valid_agent(&event.agent)?;
    if !matches!(event.source.as_str(), "private" | "room") {
        return Err(format!("未知的用量来源：{}", event.source));
    }
    if event.created_at.trim().is_empty() {
        return Err("用量记录缺少时间".to_string());
    }

    let model = event.model.trim();
    let model = if model.is_empty() {
        event.agent.as_str()
    } else {
        model
    };
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    connection
        .execute(
            "INSERT INTO usage_events
               (agent, model, input_tokens, output_tokens, source, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                event.agent,
                model,
                event.input_tokens as i64,
                event.output_tokens as i64,
                event.source,
                event.created_at,
            ],
        )
        .map_err(|error| format!("无法写入用量记录：{error}"))?;
    Ok(())
}

fn buckets(connection: &Connection, since: &str) -> Result<Vec<UsageBucket>, String> {
    let mut statement = connection
        .prepare(
            "SELECT agent, model,
                    COALESCE(SUM(input_tokens), 0),
                    COALESCE(SUM(output_tokens), 0),
                    COUNT(*)
             FROM usage_events
             WHERE created_at >= ?1
             GROUP BY agent, model
             ORDER BY SUM(input_tokens) + SUM(output_tokens) DESC",
        )
        .map_err(|error| format!("无法读取用量：{error}"))?;
    let rows = statement
        .query_map([since], |row| {
            let input: i64 = row.get(2)?;
            let output: i64 = row.get(3)?;
            let requests: i64 = row.get(4)?;
            Ok(UsageBucket {
                agent: row.get(0)?,
                model: row.get(1)?,
                input_tokens: input.max(0) as u64,
                output_tokens: output.max(0) as u64,
                requests: requests.max(0) as u64,
            })
        })
        .map_err(|error| format!("无法读取用量：{error}"))?;

    let mut result = Vec::new();
    for row in rows {
        result.push(row.map_err(|error| format!("无法读取用量：{error}"))?);
    }
    Ok(result)
}

pub fn usage_summary(
    database: &Database,
    month_since: &str,
    day_since: &str,
) -> Result<UsageSummary, String> {
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    Ok(UsageSummary {
        month: buckets(&connection, month_since)?,
        today: buckets(&connection, day_since)?,
    })
}

pub fn list_rooms(database: &Database) -> Result<Vec<RoomListEntry>, String> {
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let mut statement = connection
        .prepare(
            "SELECT r.room_id, r.title, r.template, r.created_at, r.updated_at,
                    t.task_json,
                    (SELECT status FROM room_runs
                       WHERE room_id = r.room_id
                       ORDER BY updated_at DESC LIMIT 1),
                    (SELECT updated_at FROM room_runs
                       WHERE room_id = r.room_id
                       ORDER BY updated_at DESC LIMIT 1)
             FROM rooms r
             LEFT JOIN room_tasks t ON t.room_id = r.room_id
             ORDER BY r.sort_order ASC, r.created_at ASC, r.room_id ASC",
        )
        .map_err(|error| format!("无法读取圆桌：{error}"))?;
    let rows = statement
        .query_map([], |row| {
            Ok(RoomListEntry {
                room_id: row.get(0)?,
                title: row.get(1)?,
                template: row.get(2)?,
                created_at: row.get(3)?,
                updated_at: row.get(4)?,
                task_json: row.get(5)?,
                run_status: row.get(6)?,
                run_updated_at: row.get(7)?,
            })
        })
        .map_err(|error| format!("无法读取圆桌：{error}"))?;
    let mut rooms = Vec::new();
    for row in rows {
        rooms.push(row.map_err(|error| format!("无法读取圆桌：{error}"))?);
    }
    Ok(rooms)
}

pub fn save_room(database: &Database, room: &RoomRecord) -> Result<(), String> {
    let room_id = room.room_id.trim();
    let title = room.title.trim();
    if room_id.is_empty() {
        return Err("圆桌缺少标识".to_string());
    }
    if title.is_empty() {
        return Err("圆桌名称不能为空".to_string());
    }
    if !matches!(
        room.template.as_str(),
        "product" | "code" | "reading" | "custom"
    ) {
        return Err(format!("未知的圆桌类型：{}", room.template));
    }
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    connection
        .execute(
            "INSERT INTO rooms (room_id, title, template, created_at, updated_at, sort_order)
             VALUES (?1, ?2, ?3, ?4, ?5,
                     (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM rooms))
             ON CONFLICT(room_id) DO UPDATE SET
               title = excluded.title,
               template = excluded.template,
               updated_at = excluded.updated_at",
            params![room_id, title, room.template, room.created_at, room.updated_at],
        )
        .map_err(|error| format!("无法写入圆桌：{error}"))?;
    Ok(())
}

fn normalize_member_ids(member_ids: &[String]) -> Vec<String> {
    let mut seen = std::collections::HashSet::new();
    let mut members = Vec::new();
    for member_id in member_ids {
        let member_id = member_id.trim();
        if member_id.is_empty() || member_id.chars().count() > 64 {
            continue;
        }
        if seen.insert(member_id.to_string()) {
            members.push(member_id.to_string());
        }
        if members.len() >= 50 {
            break;
        }
    }
    members
}

/// `None` means the roster was never configured and the caller should seed it.
pub fn load_room_members(
    database: &Database,
    room_id: &str,
) -> Result<Option<Vec<String>>, String> {
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let stored = connection
        .query_row(
            "SELECT members_json FROM rooms WHERE room_id = ?1",
            [room_id],
            |row| row.get::<_, Option<String>>(0),
        )
        .optional()
        .map_err(|error| format!("无法读取圆桌成员：{error}"))?;
    let Some(stored) = stored else {
        return Ok(None);
    };
    let Some(json) = stored else {
        return Ok(None);
    };
    let members: Vec<String> =
        serde_json::from_str(&json).map_err(|error| format!("无法读取圆桌成员：{error}"))?;
    Ok(Some(normalize_member_ids(&members)))
}

pub fn save_room_members(
    database: &Database,
    room_id: &str,
    member_ids: &[String],
) -> Result<(), String> {
    let room_id = room_id.trim();
    if room_id.is_empty() {
        return Err("圆桌缺少标识".to_string());
    }
    let members = normalize_member_ids(member_ids);
    let json = serde_json::to_string(&members)
        .map_err(|error| format!("无法保存圆桌成员：{error}"))?;
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let changed = connection
        .execute(
            "UPDATE rooms SET members_json = ?2 WHERE room_id = ?1",
            params![room_id, json],
        )
        .map_err(|error| format!("无法保存圆桌成员：{error}"))?;
    if changed == 0 {
        return Err("没有找到这个圆桌".to_string());
    }
    Ok(())
}

pub fn rename_room(
    database: &Database,
    room_id: &str,
    title: &str,
    updated_at: &str,
) -> Result<(), String> {
    let room_id = room_id.trim();
    let title = title.trim();
    if room_id.is_empty() {
        return Err("圆桌缺少标识".to_string());
    }
    if title.is_empty() {
        return Err("圆桌名称不能为空".to_string());
    }
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let changed = connection
        .execute(
            "UPDATE rooms SET title = ?2, updated_at = ?3 WHERE room_id = ?1",
            params![room_id, title, updated_at],
        )
        .map_err(|error| format!("无法重命名圆桌：{error}"))?;
    if changed == 0 {
        return Err("没有找到这个圆桌".to_string());
    }
    Ok(())
}

pub fn delete_room(database: &Database, room_id: &str) -> Result<(), String> {
    let room_id = room_id.trim();
    if room_id.is_empty() {
        return Err("圆桌缺少标识".to_string());
    }
    let mut connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("无法删除圆桌：{error}"))?;
    transaction
        .execute(
            "DELETE FROM room_artifacts
             WHERE run_id IN (SELECT run_id FROM room_runs WHERE room_id = ?1)",
            [room_id],
        )
        .map_err(|error| format!("无法删除圆桌：{error}"))?;
    transaction
        .execute("DELETE FROM room_runs WHERE room_id = ?1", [room_id])
        .map_err(|error| format!("无法删除圆桌：{error}"))?;
    transaction
        .execute("DELETE FROM room_tasks WHERE room_id = ?1", [room_id])
        .map_err(|error| format!("无法删除圆桌：{error}"))?;
    transaction
        .execute("DELETE FROM rooms WHERE room_id = ?1", [room_id])
        .map_err(|error| format!("无法删除圆桌：{error}"))?;
    transaction
        .commit()
        .map_err(|error| format!("无法删除圆桌：{error}"))?;
    Ok(())
}

pub fn reorder_rooms(database: &Database, room_ids: &[String]) -> Result<(), String> {
    if room_ids.is_empty() {
        return Err("圆桌顺序不能为空".to_string());
    }
    let mut seen = std::collections::HashSet::new();
    for room_id in room_ids {
        if room_id.trim().is_empty() {
            return Err("圆桌顺序不合法".to_string());
        }
        if !seen.insert(room_id.as_str()) {
            return Err("圆桌顺序不合法".to_string());
        }
    }
    let mut connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("无法保存圆桌顺序：{error}"))?;
    {
        let mut statement = transaction
            .prepare("UPDATE rooms SET sort_order = ?2 WHERE room_id = ?1")
            .map_err(|error| format!("无法保存圆桌顺序：{error}"))?;
        for (index, room_id) in room_ids.iter().enumerate() {
            statement
                .execute(params![room_id, index as i64])
                .map_err(|error| format!("无法保存圆桌顺序：{error}"))?;
        }
    }
    transaction
        .commit()
        .map_err(|error| format!("无法保存圆桌顺序：{error}"))?;
    Ok(())
}

pub fn load_room_task(
    database: &Database,
    room_id: &str,
) -> Result<Option<StoredRoomTask>, String> {
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    connection
        .query_row(
            "SELECT room_id, task_json, updated_at FROM room_tasks WHERE room_id = ?1",
            [room_id],
            |row| {
                Ok(StoredRoomTask {
                    room_id: row.get(0)?,
                    task_json: row.get(1)?,
                    updated_at: row.get(2)?,
                })
            },
        )
        .optional()
        .map_err(|error| format!("无法读取任务：{error}"))
}

pub fn save_room_task(database: &Database, task: &StoredRoomTask) -> Result<(), String> {
    if task.room_id.trim().is_empty() {
        return Err("任务缺少房间标识".to_string());
    }
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    connection
        .execute(
            "INSERT INTO room_tasks (room_id, task_json, updated_at)
             VALUES (?1, ?2, ?3)
             ON CONFLICT(room_id) DO UPDATE SET
               task_json = excluded.task_json,
               updated_at = excluded.updated_at",
            params![task.room_id, task.task_json, task.updated_at],
        )
        .map_err(|error| format!("无法写入任务：{error}"))?;
    Ok(())
}

const RUN_COLUMNS: &str = "room_id, run_id, status, task_json, events_json,
    whiteboard_json, deliverable_json, used_tokens, cost_cny, updated_at";

fn row_to_run(row: &rusqlite::Row<'_>) -> rusqlite::Result<StoredRoomRun> {
    Ok(StoredRoomRun {
        room_id: row.get(0)?,
        run_id: row.get(1)?,
        status: row.get(2)?,
        task_json: row.get(3)?,
        events_json: row.get(4)?,
        whiteboard_json: row.get(5)?,
        deliverable_json: row.get(6)?,
        used_tokens: row.get(7)?,
        cost_cny: row.get(8)?,
        updated_at: row.get(9)?,
    })
}

pub fn load_room_run(
    database: &Database,
    room_id: &str,
) -> Result<Option<StoredRoomRun>, String> {
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let sql = format!(
        "SELECT {RUN_COLUMNS} FROM room_runs
         WHERE room_id = ?1
         ORDER BY updated_at DESC
         LIMIT 1"
    );
    connection
        .query_row(&sql, [room_id], row_to_run)
        .optional()
        .map_err(|error| format!("无法读取运行记录：{error}"))
}

pub fn load_room_run_by_id(
    database: &Database,
    run_id: &str,
) -> Result<Option<StoredRoomRun>, String> {
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let sql = format!("SELECT {RUN_COLUMNS} FROM room_runs WHERE run_id = ?1");
    connection
        .query_row(&sql, [run_id], row_to_run)
        .optional()
        .map_err(|error| format!("无法读取运行记录：{error}"))
}

pub fn list_room_runs(
    database: &Database,
    room_id: &str,
) -> Result<Vec<RoomRunSummary>, String> {
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let mut statement = connection
        .prepare(
            "SELECT run_id, status, used_tokens, cost_cny, updated_at,
                    events_json, deliverable_json
             FROM room_runs
             WHERE room_id = ?1
             ORDER BY updated_at DESC
             LIMIT 50",
        )
        .map_err(|error| format!("无法读取运行记录：{error}"))?;
    let rows = statement
        .query_map([room_id], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, i64>(2)?,
                row.get::<_, f64>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, String>(5)?,
                row.get::<_, Option<String>>(6)?,
            ))
        })
        .map_err(|error| format!("无法读取运行记录：{error}"))?;

    let mut result = Vec::new();
    for row in rows {
        let (run_id, status, used_tokens, cost_cny, updated_at, events_json, deliverable_json) =
            row.map_err(|error| format!("无法读取运行记录：{error}"))?;
        let message_count = serde_json::from_str::<Vec<serde_json::Value>>(&events_json)
            .map(|events| {
                events
                    .iter()
                    .filter(|event| {
                        event.get("kind").and_then(|kind| kind.as_str()) == Some("message")
                    })
                    .count() as i64
            })
            .unwrap_or(0);
        let deliverable_title = deliverable_json
            .as_deref()
            .and_then(|raw| serde_json::from_str::<serde_json::Value>(raw).ok())
            .and_then(|value| {
                value
                    .get("title")
                    .and_then(|title| title.as_str())
                    .map(str::to_string)
            });
        result.push(RoomRunSummary {
            run_id,
            status,
            used_tokens: used_tokens.max(0),
            cost_cny: cost_cny.max(0.0),
            updated_at,
            message_count: message_count.max(0),
            deliverable_title,
        });
    }
    Ok(result)
}

pub fn delete_room_run(database: &Database, run_id: &str) -> Result<(), String> {
    if run_id.trim().is_empty() {
        return Err("运行记录缺少标识".to_string());
    }
    let mut connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("无法删除运行记录：{error}"))?;
    transaction
        .execute("DELETE FROM room_artifacts WHERE run_id = ?1", [run_id])
        .map_err(|error| format!("无法删除运行记录：{error}"))?;
    transaction
        .execute("DELETE FROM room_runs WHERE run_id = ?1", [run_id])
        .map_err(|error| format!("无法删除运行记录：{error}"))?;
    transaction
        .commit()
        .map_err(|error| format!("无法删除运行记录：{error}"))?;
    Ok(())
}

pub fn save_room_run(database: &Database, run: &StoredRoomRun) -> Result<(), String> {
    if run.room_id.trim().is_empty() || run.run_id.trim().is_empty() {
        return Err("运行记录缺少标识".to_string());
    }
    if !matches!(run.status.as_str(), "running" | "done" | "stopped" | "error") {
        return Err(format!("未知的运行状态：{}", run.status));
    }
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    connection
        .execute(
            "INSERT INTO room_runs
               (run_id, room_id, status, task_json, events_json, whiteboard_json,
                deliverable_json, used_tokens, cost_cny, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
             ON CONFLICT(run_id) DO UPDATE SET
               status = excluded.status,
               task_json = excluded.task_json,
               events_json = excluded.events_json,
               whiteboard_json = excluded.whiteboard_json,
               deliverable_json = excluded.deliverable_json,
               used_tokens = excluded.used_tokens,
               cost_cny = excluded.cost_cny,
               updated_at = excluded.updated_at",
            params![
                run.run_id,
                run.room_id,
                run.status,
                run.task_json,
                run.events_json,
                run.whiteboard_json,
                run.deliverable_json,
                run.used_tokens,
                run.cost_cny,
                run.updated_at,
            ],
        )
        .map_err(|error| format!("无法写入运行记录：{error}"))?;
    Ok(())
}

pub fn save_room_artifact(
    database: &Database,
    artifact: &StoredArtifact,
) -> Result<(), String> {
    if artifact.run_id.trim().is_empty() {
        return Err("交付物缺少运行标识".to_string());
    }
    let connection = database
        .0
        .lock()
        .map_err(|_| "本地数据库忙，请稍后重试".to_string())?;
    connection
        .execute(
            "INSERT INTO room_artifacts
               (run_id, title, summary, sections_json, filename, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(run_id) DO UPDATE SET
               title = excluded.title,
               summary = excluded.summary,
               sections_json = excluded.sections_json,
               filename = excluded.filename,
               created_at = excluded.created_at",
            params![
                artifact.run_id,
                artifact.title,
                artifact.summary,
                artifact.sections_json,
                artifact.filename,
                artifact.created_at,
            ],
        )
        .map_err(|error| format!("无法写入交付物：{error}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_agent_accepts_builtins_and_custom_members() {
        for id in ["claude", "gpt", "gemini", "m-a", "m-custom-1"] {
            assert!(valid_agent(id).is_ok(), "{id} should be accepted");
        }
        for id in ["", "unknown", "m", "claude-extra"] {
            assert!(valid_agent(id).is_err(), "{id} should be rejected");
        }
    }

    fn temp_database() -> (Database, std::path::PathBuf) {
        let path = std::env::temp_dir().join(format!(
            "tablex-members-{}.db",
            uuid::Uuid::new_v4()
        ));
        let connection = open(&path).expect("open test database");
        (Database(Mutex::new(connection)), path)
    }

    #[test]
    fn room_members_round_trip() {
        let (database, path) = temp_database();
        save_room(
            &database,
            &RoomRecord {
                room_id: "tutorial".to_string(),
                title: "使用教程".to_string(),
                template: "custom".to_string(),
                created_at: "2026-01-01T00:00:00Z".to_string(),
                updated_at: "2026-01-01T00:00:00Z".to_string(),
            },
        )
        .expect("seed room");

        // No persisted roster yet, so the caller still gets to seed one.
        assert_eq!(
            load_room_members(&database, "tutorial").expect("load unset roster"),
            None
        );

        save_room_members(
            &database,
            "tutorial",
            &[
                "gpt".to_string(),
                " claude ".to_string(),
                "gpt".to_string(),
                "".to_string(),
            ],
        )
        .expect("save roster");
        assert_eq!(
            load_room_members(&database, "tutorial").expect("load roster"),
            Some(vec!["gpt".to_string(), "claude".to_string()])
        );

        // An explicitly empty roster must not fall back to the full library.
        save_room_members(&database, "tutorial", &[]).expect("save empty roster");
        assert_eq!(
            load_room_members(&database, "tutorial").expect("load empty roster"),
            Some(Vec::new())
        );

        assert!(save_room_members(&database, "missing", &[]).is_err());

        drop(database);
        let _ = std::fs::remove_file(&path);
        let _ = std::fs::remove_file(path.with_extension("db-wal"));
        let _ = std::fs::remove_file(path.with_extension("db-shm"));
    }
}
