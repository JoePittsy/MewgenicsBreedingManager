//! A development tool that finds out which code of the game moves a cat. `README.md` explains how to use it.
//!
//! It puts a breakpoint on every function of the game. Each one goes off once and is then gone, so after a while only new
//! things set them off, such as dragging a cat. It never changes the game's data or calls its code.

#![cfg(windows)]

mod classes;
mod code;
mod hits;
mod image;
mod memory;
mod objects;
mod report;
mod steps;
mod traps;
mod window;

use std::ffi::c_void;
use std::ptr::null_mut;
use std::thread;

use windows_sys::Win32::Foundation::{HINSTANCE, TRUE};
use windows_sys::Win32::System::LibraryLoader::{
    GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS, GET_MODULE_HANDLE_EX_FLAG_PIN, GetModuleHandleExW,
};
use windows_sys::Win32::System::SystemServices::DLL_PROCESS_ATTACH;
use windows_sys::core::BOOL;

/// Windows calls this while it loads the DLL, and nothing else can load until it returns.
#[unsafe(no_mangle)]
pub extern "system" fn DllMain(module: HINSTANCE, reason: u32, _reserved: *mut c_void) -> BOOL {
    if reason == DLL_PROCESS_ATTACH {
        // The breakpoints need this DLL for as long as the game runs.
        let flags = GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_PIN;
        let mut pinned = null_mut();
        unsafe { GetModuleHandleExW(flags, DllMain as *const u16, &raw mut pinned) };
        let module = module as usize;
        thread::spawn(move || window::run(module as HINSTANCE));
    }
    TRUE
}
