//! Starts the mod when a mod loader brings the DLL into the game.

use std::env;
use std::ffi::c_void;
use std::fs;
use std::path::PathBuf;
use std::ptr::null_mut;
use std::thread;

use windows_sys::Win32::Foundation::{HINSTANCE, TRUE};
use windows_sys::Win32::System::LibraryLoader::{
    GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS, GET_MODULE_HANDLE_EX_FLAG_PIN, GetModuleHandleExW,
};
use windows_sys::Win32::System::SystemServices::DLL_PROCESS_ATTACH;
use windows_sys::core::BOOL;

use crate::app::App;
use crate::follow::follow;
use crate::hook::get_ready;
use crate::log::{self, note};
use crate::window;

const RELAY: &str = include_str!("../../relay-address.txt");

/// A folder of the player's own, such as `%APPDATA%`.
fn folder(variable: &str, inside: &str) -> PathBuf {
    PathBuf::from(env::var_os(variable).unwrap_or_default()).join(inside)
}

fn run(module: usize) {
    let own_folder = folder("LOCALAPPDATA", "Mewgenics Manager");
    // What it was called up to 0.3, so that updating keeps the pairing. This does nothing once the new folder is in use.
    let _ = fs::rename(folder("LOCALAPPDATA", "Mewgenics Live Sync"), &own_folder);
    log::start(&own_folder);
    // For trying the mod with a relay that runs on this computer.
    let relay = env::var("MEWGENICS_SYNC_RELAY").unwrap_or_else(|_| RELAY.trim().to_owned());
    note(&format!("version {}, relay {relay:?}", env!("CARGO_PKG_VERSION")));
    if relay.is_empty() {
        return;
    }
    let app = App::new(&relay, own_folder);
    let follower = app.clone();
    thread::spawn(move || follow(&follower, folder("APPDATA", "Glaiel Games\\Mewgenics"), get_ready));
    window::run(app, module as HINSTANCE);
}

/// Windows calls this while it loads the DLL, and nothing else can load until it returns.
#[unsafe(no_mangle)]
pub extern "system" fn DllMain(module: HINSTANCE, reason: u32, _reserved: *mut c_void) -> BOOL {
    if reason == DLL_PROCESS_ATTACH {
        // Our threads would crash the game if the DLL were unloaded under them, so it stays until the game closes.
        let flags = GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_PIN;
        let mut pinned = null_mut();
        unsafe { GetModuleHandleExW(flags, DllMain as *const u16, &raw mut pinned) };
        let module = module as usize;
        thread::spawn(move || run(module));
    }
    TRUE
}
