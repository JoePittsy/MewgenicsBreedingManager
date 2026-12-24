//! Finds every object of the classes that took part in a drag, and copies them for comparing later.
//!
//! What it keeps must not look like objects itself, or the next search would find it. So tables are kept as places from the
//! start of the game, and copies with every bit turned over.

use std::collections::BTreeMap;
use std::mem::{size_of, zeroed};
use std::ops::Range;
use std::ptr::null;

use windows_sys::Win32::System::Memory::{MEM_COMMIT, MEM_PRIVATE, MEMORY_BASIC_INFORMATION, PAGE_READWRITE, VirtualQuery};

use crate::classes::Classes;
use crate::image::Image;
use crate::memory::{bytes, copy};

/// How much of each object is kept. The cats of a house are what matters, and there can be hundreds.
const OBJECT_BYTES: usize = 1536;
const MOST_OF_A_CLASS: usize = 300;
const MOST_OBJECTS: usize = 12_000;
const READ_AT_ONCE: usize = 1 << 20;

pub struct Object {
    pub address: usize,
    pub table: usize,
    pub inverted: Vec<u8>,
}

/// The parts of memory that programs keep their objects in.
fn regions() -> impl Iterator<Item = Range<usize>> {
    let mut next = 0;
    std::iter::from_fn(move || {
        loop {
            let mut region: MEMORY_BASIC_INFORMATION = unsafe { zeroed() };
            let size = size_of::<MEMORY_BASIC_INFORMATION>();
            let address = if next == 0 { null() } else { next as *const _ };
            if unsafe { VirtualQuery(address, &raw mut region, size) } == 0 {
                return None;
            }
            let start = region.BaseAddress as usize;
            next = start + region.RegionSize;
            if region.State == MEM_COMMIT && region.Type == MEM_PRIVATE && region.Protect == PAGE_READWRITE {
                return Some(start..next);
            }
        }
    })
}

/// Every place outside `except` that holds the address of the table of one of these classes, by that table.
fn find(image: &Image, classes: &Classes, except: &Range<usize>) -> BTreeMap<usize, Vec<usize>> {
    let mut found = BTreeMap::<usize, Vec<usize>>::new();
    let mut buffer = vec![0; READ_AT_ONCE];
    let itself = buffer.as_ptr() as usize..buffer.as_ptr() as usize + READ_AT_ONCE;
    for region in regions() {
        for start in region.clone().step_by(READ_AT_ONCE) {
            let length = copy(start, &mut buffer[..READ_AT_ONCE.min(region.end - start)]);
            for (at, value) in buffer[..length].chunks_exact(8).enumerate() {
                let (value, address) = (usize::from_le_bytes(value.try_into().unwrap_or_default()), start + at * 8);
                let table = value.wrapping_sub(image.base);
                let is_object = table < image.size && classes.0.contains_key(&table);
                if is_object && !except.contains(&address) && !itself.contains(&address) {
                    found.entry(table).or_default().push(address);
                }
            }
        }
    }
    found
}

/// Copies the objects of these classes, the rarest classes first.
pub fn collect(image: &Image, classes: &Classes, except: &Range<usize>) -> Vec<Object> {
    let mut found: Vec<_> = find(image, classes, except).into_iter().collect();
    found.sort_by_key(|(_, places)| places.len());
    let places =
        found.into_iter().flat_map(|(table, places)| places.into_iter().take(MOST_OF_A_CLASS).map(move |at| (table, at)));
    let keep = |(table, address)| {
        let mut inverted = bytes(address, OBJECT_BYTES);
        for byte in &mut inverted {
            *byte = !*byte;
        }
        Object { address, table, inverted }
    };
    places.take(MOST_OBJECTS).map(keep).collect()
}
