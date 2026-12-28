//! The game's program in memory, and where each of its functions is.

use std::ops::Range;
use std::ptr::null;

use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;

use crate::memory::{bytes, read_u32};

/// How far into a program's header these are.
const BUILT_AT: usize = 8;
const SIZE_AT: usize = 24 + 56;
const FUNCTION_TABLE_AT: usize = 24 + 112 + 3 * 8;
const FUNCTION_ENTRY_BYTES: usize = 12;
/// Set for a piece of a function that lies apart from its start.
const IS_CONTINUED: u8 = 4;

pub struct Image {
    pub base: usize,
    pub size: usize,
    /// When the game was built, which tells its versions apart.
    pub built: u32,
    /// Every function as addresses from `base`, in order. Pieces that lie apart are left out.
    pub functions: Vec<Range<u32>>,
}

fn is_piece(base: usize, unwind: u32) -> bool {
    unwind & 1 != 0 || bytes(base + unwind as usize, 1).first().is_none_or(|first| (first >> 3) & IS_CONTINUED != 0)
}

fn find_functions(base: usize, header: usize) -> Vec<Range<u32>> {
    let (Some(table), Some(size)) = (read_u32(header + FUNCTION_TABLE_AT), read_u32(header + FUNCTION_TABLE_AT + 4)) else {
        return Vec::new();
    };
    let table = bytes(base + table as usize, size as usize);
    let entries = table.as_chunks::<FUNCTION_ENTRY_BYTES>().0.iter().map(|entry| {
        let part = |at: usize| u32::from_le_bytes([entry[at], entry[at + 1], entry[at + 2], entry[at + 3]]);
        (part(0)..part(4), part(8))
    });
    let mut functions: Vec<_> =
        entries.filter(|(range, unwind)| range.start != 0 && !is_piece(base, *unwind)).map(|(range, _)| range).collect();
    functions.sort_by_key(|range| range.start);
    functions
}

impl Image {
    pub fn of_game() -> Self {
        let base = unsafe { GetModuleHandleW(null()) } as usize;
        let header = base + read_u32(base + 0x3c).unwrap_or(0) as usize;
        Self {
            base,
            size: read_u32(header + SIZE_AT).unwrap_or(0) as usize,
            built: read_u32(header + BUILT_AT).unwrap_or(0),
            functions: find_functions(base, header),
        }
    }

    pub fn contains(&self, address: usize) -> bool {
        (self.base..self.base + self.size).contains(&address)
    }

    /// The function that holds this address.
    pub fn function_at(&self, address: usize) -> Option<&Range<u32>> {
        let place = u32::try_from(address.checked_sub(self.base)?).ok()?;
        let after = self.functions.partition_point(|range| range.start <= place);
        self.functions.get(after.checked_sub(1)?).filter(|range| range.contains(&place))
    }
}
