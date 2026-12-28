//! Reads and writes the game's memory without ever crashing it: a bad address just gives nothing.

use std::ffi::c_void;
use std::ptr::null_mut;

use windows_sys::Win32::System::Diagnostics::Debug::{ReadProcessMemory, WriteProcessMemory};
use windows_sys::Win32::System::Threading::GetCurrentProcess;

pub fn read<const N: usize>(address: usize) -> Option<[u8; N]> {
    let mut bytes = [0; N];
    let into = bytes.as_mut_ptr().cast::<c_void>();
    let is_read = unsafe { ReadProcessMemory(GetCurrentProcess(), address as *const c_void, into, N, null_mut()) };
    (is_read != 0).then_some(bytes)
}

/// Reads a row of addresses in one go. Under Wine and Proton, every single read takes a while.
pub fn read_addresses(start: usize, count: usize) -> Option<Vec<usize>> {
    let mut row = vec![0; count];
    let (from, into) = (start as *const c_void, row.as_mut_ptr().cast::<c_void>());
    let is_read = unsafe { ReadProcessMemory(GetCurrentProcess(), from, into, size_of_val(&row[..]), null_mut()) };
    (is_read != 0).then_some(row)
}

pub fn write<const N: usize>(address: usize, bytes: [u8; N]) -> Option<()> {
    let from = bytes.as_ptr().cast::<c_void>();
    let is_written = unsafe { WriteProcessMemory(GetCurrentProcess(), address as *const c_void, from, N, null_mut()) };
    (is_written != 0).then_some(())
}

pub fn read_u32(address: usize) -> Option<u32> {
    read(address).map(u32::from_le_bytes)
}

pub fn read_f64(address: usize) -> Option<f64> {
    read(address).map(f64::from_le_bytes)
}

/// Where a pointer leads, unless that is nowhere.
pub fn follow(address: usize) -> Option<usize> {
    read(address).map(usize::from_le_bytes).filter(|target| *target != 0)
}
