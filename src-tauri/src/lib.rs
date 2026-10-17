use tauri::Manager;
use std::fs;
use std::path::PathBuf;

#[tauri::command]
fn save_canvas_backup(app_handle: tauri::AppHandle, path: String, json: String) -> Result<(), String> {
    let mut backup_path = app_handle.path_resolver()
        .app_dir()
        .ok_or_else(|| "Failed to get app data dir".to_string())?;
    backup_path.push(path);
    // Ensure the directory exists
    if let Some(parent) = backup_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create backup directory: {}", e))?;
    }
    fs::write(&backup_path, json)
        .map_err(|e| format!("Failed to write backup file: {}", e))?;
    Ok(())
}

#[tauri::command]
fn reveal_path(app_handle: tauri::AppHandle, path: String) -> Result<(), String> {
    let full_path = app_handle.path_resolver()
        .resolve(path, tauri::path::BaseDirectory::AppData)
        .ok_or_else(|| "Failed to resolve path".to_string())?;
    // Open the containing folder (or the file if it's a file)
    let path_to_open = if full_path.is_file() {
        full_path.parent().ok_or_else(|| "File has no parent".to_string())?.to_path_buf()
    } else {
        full_path
    };
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        Command::new("explorer")
            .arg(&path_to_open)
            .spawn()
            .map_err(|e| format!("Failed to open explorer: {}", e))?;
    }
    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        Command::new("open")
            .arg(&path_to_open)
            .spawn()
            .map_err(|e| format!("Failed to open finder: {}", e))?;
    }
    #[cfg(target_os = "linux")]
    {
        use std::process::Command;
        Command::new("xdg-open")
            .arg(&path_to_open)
            .spawn()
            .map_err(|e| format!("Failed to open file manager: {}", e))?;
    }
    Ok(())
}