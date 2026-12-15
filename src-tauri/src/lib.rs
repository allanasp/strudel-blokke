/* The app is the static site in a window. The opener plugin lets links to
   strudel.cc, GitHub and the rest open in the browser instead of the app. */
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .run(tauri::generate_context!())
    .expect("error while running Strudel-blokke");
}
