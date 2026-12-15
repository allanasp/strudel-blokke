use tauri::webview::{DownloadEvent, WebviewWindowBuilder};

/* The app is the static site in a window. The opener plugin lets links to strudel.cc,
   GitHub and the rest open in the browser instead of the app. The window is made here,
   not from the config alone, so it can take downloads: a recording or a MIDI file goes
   to Downloads under the name the page gives it, as Safari would save it. */
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .setup(|app| {
      let config = app
        .config()
        .app
        .windows
        .first()
        .cloned()
        .expect("the main window is in tauri.conf.json");
      WebviewWindowBuilder::from_config(app.handle(), &config)?
        .on_download(|_, event| {
          if let DownloadEvent::Finished { success: false, url, .. } = event {
            eprintln!("download failed: {url}");
          }
          /* Let it through; wry has already picked Downloads and a free name */
          true
        })
        .build()?;
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running Strudel-blokke");
}
