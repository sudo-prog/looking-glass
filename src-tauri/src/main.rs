#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod lib;

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            lib::save_canvas_backup,
            lib::reveal_path
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}