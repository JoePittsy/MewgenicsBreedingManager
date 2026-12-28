//! Reads the memory of the game without ever crashing it: a bad address just gives nothing.

use std::ffi::c_void;

use windows_sys::Win32::System::Diagnostics::Debug::ReadProcessMemory;
use windows_sys::Win32::System::Threading::GetCurrentProcess;

/// Fills `into` from `address`, and gives how many bytes could be read.
pub fn copy(address: usize, into: &mut [u8]) -> usize {
    let mut length = 0;
    let target = into.as_mut_ptr().cast::<c_void>();
    unsafe { ReadProcessMemory(GetCurrentProcess(), address as *const c_void, target, into.len(), &raw mut length) };
    length
}

pub fn bytes(address: usize, length: usize) -> Vec<u8> {
    let mut found = vec![0; length];
    let length = copy(address, &mut found);
    found.truncate(length);
    found
}

pub fn read_u32(address: usize) -> Option<u32> {
    let mut found = [0; 4];
    (copy(address, &mut found) == 4).then(|| u32::from_le_bytes(found))
}

pub fn read_address(address: usize) -> Option<usize> {
    let mut found = [0; 8];
    (copy(address, &mut found) == 8).then(|| usize::from_le_bytes(found))
}
