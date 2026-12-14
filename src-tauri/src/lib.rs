mod keychain;
mod providers;
mod storage;
mod system;
mod webchat;

use std::collections::HashMap;
use std::sync::Mutex;
use tauri::ipc::Channel;
use tauri::{Manager, State};
use tokio_util::sync::CancellationToken;

#[derive(Default)]
struct StreamRegistry(Mutex<HashMap<String, CancellationToken>>);

#[tauri::command]
fn secret_status(provider: String) -> Result<keychain::SecretStatus, String> {
    keychain::status(&provider)
}

#[tauri::command]
fn set_secret(provider: String, key: String) -> Result<keychain::SecretStatus, String> {
    keychain::set(&provider, &key)
}

#[tauri::command]
fn clear_secret(provider: String) -> Result<(), String> {
    keychain::clear(&provider)
}

#[tauri::command]
async fn test_connection(
    provider: String,
    base_url: String,
    model: String,
    protocol: String,
    key_optional: Option<bool>,
    api_key: Option<String>,
) -> Result<providers::ConnectionTest, providers::ProviderFailure> {
    let draft = api_key
        .map(|key| key.trim().to_string())
        .filter(|key| !key.is_empty());

    let key = match draft {
        Some(key) => key,
        None => keychain::get(&provider)
            .map_err(|error| providers::ProviderFailure::new(error, None))?
            .unwrap_or_default(),
    };

    if key.is_empty() && !key_optional.unwrap_or(false) {
        return Ok(providers::ConnectionTest {
            ok: false,
            message: "请先填入 API Key".into(),
        });
    }

    providers::test(&protocol, &base_url, &model, &key).await
}

#[tauri::command]
async fn stream_chat(
    provider: String,
    request_id: String,
    request: providers::StreamRequest,
    on_event: Channel<providers::StreamEvent>,
    registry: State<'_, StreamRegistry>,
) -> Result<(), providers::ProviderFailure> {
    let key = keychain::get(&provider)
        .map_err(|error| providers::ProviderFailure::new(error, None))?
        .unwrap_or_default();
    let protocol = request.protocol.clone();

    let token = CancellationToken::new();
    if let Ok(mut streams) = registry.0.lock() {
        streams.insert(request_id.clone(), token.clone());
    }

    let result =
        providers::stream(&protocol, &request, &key, &token, &on_event).await;

    if let Ok(mut streams) = registry.0.lock() {
        streams.remove(&request_id);
    }

    result
}

#[tauri::command]
fn stop_stream(request_id: String, registry: State<'_, StreamRegistry>) {
    if let Ok(streams) = registry.0.lock() {
        if let Some(token) = streams.get(&request_id) {
            token.cancel();
        }
    }
}

#[tauri::command]
fn load_chats(
    database: State<'_, storage::Database>,
) -> Result<HashMap<String, Vec<storage::StoredMessage>>, String> {
    storage::load(&database)
}

#[tauri::command]
fn save_chat(
    database: State<'_, storage::Database>,
    agent: String,
    messages: Vec<storage::StoredMessage>,
) -> Result<(), String> {
    storage::save(&database, &agent, &messages)
}

#[tauri::command]
fn record_usage(
    database: State<'_, storage::Database>,
    event: storage::UsageEvent,
) -> Result<(), String> {
    storage::record_usage(&database, &event)
}

#[tauri::command]
fn usage_summary(
    database: State<'_, storage::Database>,
    month_since: String,
    day_since: String,
) -> Result<storage::UsageSummary, String> {
    storage::usage_summary(&database, &month_since, &day_since)
}

#[tauri::command]
fn list_rooms(
    database: State<'_, storage::Database>,
) -> Result<Vec<storage::RoomListEntry>, String> {
    storage::list_rooms(&database)
}

#[tauri::command]
fn save_room(
    database: State<'_, storage::Database>,
    room: storage::RoomRecord,
) -> Result<(), String> {
    storage::save_room(&database, &room)
}

#[tauri::command]
fn load_room_members(
    database: State<'_, storage::Database>,
    room_id: String,
) -> Result<Option<Vec<String>>, String> {
    storage::load_room_members(&database, &room_id)
}

#[tauri::command]
fn save_room_members(
    database: State<'_, storage::Database>,
    room_id: String,
    member_ids: Vec<String>,
) -> Result<(), String> {
    storage::save_room_members(&database, &room_id, &member_ids)
}

#[tauri::command]
fn rename_room(
    database: State<'_, storage::Database>,
    room_id: String,
    title: String,
    updated_at: String,
) -> Result<(), String> {
    storage::rename_room(&database, &room_id, &title, &updated_at)
}

#[tauri::command]
fn delete_room(
    database: State<'_, storage::Database>,
    room_id: String,
) -> Result<(), String> {
    storage::delete_room(&database, &room_id)
}

#[tauri::command]
fn reorder_rooms(
    database: State<'_, storage::Database>,
    room_ids: Vec<String>,
) -> Result<(), String> {
    storage::reorder_rooms(&database, &room_ids)
}

#[tauri::command]
fn load_room_task(
    database: State<'_, storage::Database>,
    room_id: String,
) -> Result<Option<storage::StoredRoomTask>, String> {
    storage::load_room_task(&database, &room_id)
}

#[tauri::command]
fn save_room_task(
    database: State<'_, storage::Database>,
    task: storage::StoredRoomTask,
) -> Result<(), String> {
    storage::save_room_task(&database, &task)
}

#[tauri::command]
fn load_room_run(
    database: State<'_, storage::Database>,
    room_id: String,
) -> Result<Option<storage::StoredRoomRun>, String> {
    storage::load_room_run(&database, &room_id)
}

#[tauri::command]
fn save_room_run(
    database: State<'_, storage::Database>,
    run: storage::StoredRoomRun,
) -> Result<(), String> {
    storage::save_room_run(&database, &run)
}

#[tauri::command]
fn load_room_run_by_id(
    database: State<'_, storage::Database>,
    run_id: String,
) -> Result<Option<storage::StoredRoomRun>, String> {
    storage::load_room_run_by_id(&database, &run_id)
}

#[tauri::command]
fn list_room_runs(
    database: State<'_, storage::Database>,
    room_id: String,
) -> Result<Vec<storage::RoomRunSummary>, String> {
    storage::list_room_runs(&database, &room_id)
}

#[tauri::command]
fn delete_room_run(
    database: State<'_, storage::Database>,
    run_id: String,
) -> Result<(), String> {
    storage::delete_room_run(&database, &run_id)
}

#[tauri::command]
fn save_room_artifact(
    database: State<'_, storage::Database>,
    artifact: storage::StoredArtifact,
) -> Result<(), String> {
    storage::save_room_artifact(&database, &artifact)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(StreamRegistry::default())
        .manage(webchat::WebChatRegistry::default())
        .setup(|app| {
            let directory = app.path().app_data_dir()?;
            std::fs::create_dir_all(&directory)?;
            let connection = storage::open(&directory.join("tablex.db"))
                .map_err(|error| std::io::Error::new(std::io::ErrorKind::Other, error))?;
            app.manage(storage::Database(Mutex::new(connection)));
            #[cfg(windows)]
            if let Some(window) = app.get_webview_window("main") {
                if let Ok(icon) = tauri::image::Image::from_app_icon_resource(256) {
                    let _ = window.set_icon(icon);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            secret_status,
            set_secret,
            clear_secret,
            test_connection,
            stream_chat,
            stop_stream,
            load_chats,
            save_chat,
            record_usage,
            usage_summary,
            list_rooms,
            save_room,
            load_room_members,
            save_room_members,
            rename_room,
            delete_room,
            reorder_rooms,
            load_room_task,
            save_room_task,
            load_room_run,
            save_room_run,
            load_room_run_by_id,
            list_room_runs,
            delete_room_run,
            save_room_artifact,
            webchat::open_web_chat,
            webchat::close_web_chat,
            webchat::web_chat_status,
            webchat::web_chat_probe,
            webchat::web_chat_ask,
            webchat::stop_web_chat,
            system::autostart_status,
            system::set_autostart,
            system::check_update,
            system::open_external
        ])
        .run(tauri::generate_context!())
        .expect("error while running TableX");
}
