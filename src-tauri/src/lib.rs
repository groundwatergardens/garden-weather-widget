use std::collections::HashMap;
use std::net::IpAddr;

use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_updater::UpdaterExt;

/// Public hosts the widget may fetch from. Requests go through Rust so CORS never matters.
const ALLOWED_HOSTS: &[&str] = &[
    "api.open-meteo.com",
    "archive-api.open-meteo.com",
    "geocoding-api.open-meteo.com",
    "marine-api.open-meteo.com",
    "air-quality-api.open-meteo.com",
    "api.weather.gov",
    "api.tidesandcurrents.noaa.gov",
    "www.ndbc.noaa.gov",
    "api.waterdata.usgs.gov",
    "rt.ambientweather.net",
    "api.ambientweather.net",
    "api.purpleair.com",
    "services.arcgis.com",
];

fn client(timeout_s: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent("GardenWeatherWidget/0.3 (personal desktop widget)")
        .timeout(std::time::Duration::from_secs(timeout_s))
        .build()
        .map_err(|e| e.to_string())
}

async fn send(req: reqwest::RequestBuilder, host: &str) -> Result<String, String> {
    let resp = req.send().await.map_err(|e| format!("{host}: {e}"))?;
    let status = resp.status();
    let body = resp.text().await.map_err(|e| format!("{host}: {e}"))?;
    if !status.is_success() {
        return Err(format!("{host} → HTTP {}", status.as_u16()));
    }
    Ok(body)
}

#[tauri::command]
async fn fetch_text(url: String, headers: Option<HashMap<String, String>>) -> Result<String, String> {
    let parsed = reqwest::Url::parse(&url).map_err(|e| e.to_string())?;
    let host = parsed.host_str().unwrap_or("").to_string();
    if parsed.scheme() != "https" || !ALLOWED_HOSTS.contains(&host.as_str()) {
        return Err(format!("host not allowed: {host}"));
    }
    let mut req = client(30)?
        .get(parsed)
        .header("Accept", "application/geo+json, application/json, text/plain, */*");
    for (k, v) in headers.unwrap_or_default() {
        req = req.header(k, v);
    }
    send(req, &host).await
}

/// LAN-only fetch for Home Assistant: private IPs, localhost, .local/.lan/.home/.internal or bare hostnames.
fn is_local_host(host: &str) -> bool {
    if let Ok(ip) = host.trim_matches(|c| c == '[' || c == ']').parse::<IpAddr>() {
        return match ip {
            IpAddr::V4(v4) => {
                let o = v4.octets();
                v4.is_private() || v4.is_loopback() || v4.is_link_local() || (o[0] == 100 && (64..=127).contains(&o[1]))
            }
            IpAddr::V6(v6) => v6.is_loopback() || (v6.segments()[0] & 0xfe00) == 0xfc00,
        };
    }
    let h = host.to_ascii_lowercase();
    !h.contains('.') || [".local", ".lan", ".home", ".internal", ".home.arpa"].iter().any(|s| h.ends_with(s))
}

#[tauri::command]
async fn fetch_local(url: String, token: String) -> Result<String, String> {
    let parsed = reqwest::Url::parse(&url).map_err(|e| e.to_string())?;
    let host = parsed.host_str().unwrap_or("").to_string();
    if !(parsed.scheme() == "http" || parsed.scheme() == "https") || !is_local_host(&host) {
        return Err(format!("not a local address: {host}"));
    }
    let req = client(5)?
        .get(parsed)
        .header("Authorization", format!("Bearer {token}"))
        .header("Content-Type", "application/json");
    send(req, &host).await
}

#[tauri::command]
fn notify(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification().builder().title(title).body(body).show().map_err(|e| e.to_string())
}

#[tauri::command]
async fn install_update(app: AppHandle) -> Result<(), String> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    if let Some(update) = updater.check().await.map_err(|e| e.to_string())? {
        update
            .download_and_install(|_, _| {}, || {})
            .await
            .map_err(|e| e.to_string())?;
        app.restart();
    }
    Ok(())
}

async fn check_for_update(app: AppHandle) {
    let Ok(updater) = app.updater() else { return };
    match updater.check().await {
        Ok(Some(update)) => {
            let _ = app.emit("update-available", update.version.clone());
        }
        Ok(None) => {
            let _ = app.emit("update-none", ());
        }
        Err(e) => eprintln!("update check failed: {e}"),
    }
}

fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

fn toggle(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        if w.is_visible().unwrap_or(false) {
            let _ = w.hide();
        } else {
            show(app);
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show(app)))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![fetch_text, fetch_local, notify, install_update])
        .setup(|app| {
            let autostart_on = app.autolaunch().is_enabled().unwrap_or(false);

            let toggle_i = MenuItem::with_id(app, "toggle", "Show / hide widget", true, None::<&str>)?;
            let refresh_i = MenuItem::with_id(app, "refresh", "Refresh now", true, None::<&str>)?;
            let compact_i = MenuItem::with_id(app, "compact", "Compact / full view", true, None::<&str>)?;
            let update_i = MenuItem::with_id(app, "update", "Check for updates", true, None::<&str>)?;
            let top_i = CheckMenuItem::with_id(app, "ontop", "Keep on top", true, false, None::<&str>)?;
            let auto_i = CheckMenuItem::with_id(app, "autostart", "Start with Windows", true, autostart_on, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(
                app,
                &[&toggle_i, &refresh_i, &compact_i, &update_i, &sep1, &top_i, &auto_i, &sep2, &quit_i],
            )?;

            let top_c = top_i.clone();
            let auto_c = auto_i.clone();

            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Garden Weather")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "toggle" => toggle(app),
                    "refresh" => {
                        show(app);
                        let _ = app.emit("refresh", ());
                    }
                    "compact" => {
                        show(app);
                        let _ = app.emit("toggle-compact", ());
                    }
                    "update" => {
                        show(app);
                        let _ = app.emit("checking-update", ());
                        let h = app.clone();
                        tauri::async_runtime::spawn(async move { check_for_update(h).await });
                    }
                    "ontop" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.set_always_on_top(top_c.is_checked().unwrap_or(false));
                        }
                    }
                    "autostart" => {
                        let al = app.autolaunch();
                        let want = auto_c.is_checked().unwrap_or(false);
                        let res = if want { al.enable() } else { al.disable() };
                        if res.is_err() {
                            let _ = auto_c.set_checked(al.is_enabled().unwrap_or(false));
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle(tray.app_handle());
                    }
                })
                .build(app)?;

            // Check for updates shortly after launch, then every 6 hours.
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                tokio_sleep(20).await;
                loop {
                    check_for_update(handle.clone()).await;
                    tokio_sleep(6 * 3600).await;
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Garden Weather");
}

async fn tokio_sleep(secs: u64) {
    tokio::time::sleep(std::time::Duration::from_secs(secs)).await;
}
