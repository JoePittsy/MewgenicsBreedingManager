//! Picks the functions to look at afterwards: the ones that a drag set off, what called them, and what they call.

use std::collections::BTreeMap;
use std::ops::Range;

use crate::hits::Hit;
use crate::image::Image;
use crate::memory::bytes;

const MOST_FUNCTIONS: usize = 6_000;
const LONGEST_FUNCTION: usize = 32_768;
const LONGEST_SMALL_FUNCTION: u32 = 512;
const LONGEST_TEXT: usize = 80;
const CALL: u8 = 0xe8;
const JUMP: u8 = 0xe9;
/// What compilers put between functions, or the end of the one before.
const FILLING: [u8; 3] = [0xcc, 0x90, 0xc3];

/// The code of each function, by where it starts.
pub type Code = BTreeMap<u32, Vec<u8>>;

/// The address that the four bytes at `at` lead to. The processor counts from the byte after them.
fn target(image: &Image, function: u32, code: &[u8], at: usize) -> Option<usize> {
    let distance = i32::from_le_bytes(code.get(at..at + 4)?.try_into().ok()?);
    let from = image.base + function as usize + at + 4;
    from.checked_add_signed(distance as isize).filter(|address| image.contains(*address))
}

/// The code that starts at `address`, as places from the start of the game. Small functions aren't in the game's own list, but
/// like the others they start at a multiple of 16, with filling before them.
fn function_from(image: &Image, address: usize) -> Option<Range<u32>> {
    let start = u32::try_from(address.checked_sub(image.base)?).ok()?;
    match image.function_at(address) {
        Some(known) => (known.start == start).then(|| known.clone()),
        None if start.is_multiple_of(16) && FILLING.contains(bytes(address - 1, 1).first()?) => {
            let next = image.functions.get(image.functions.partition_point(|range| range.start <= start))?.start;
            Some(start..next.min(start + LONGEST_SMALL_FUNCTION))
        }
        None => None,
    }
}

/// The functions that this one seems to call. Looking at every byte finds a few too many, which does no harm.
fn calls<'a>(image: &'a Image, function: u32, code: &'a [u8]) -> impl Iterator<Item = Range<u32>> + 'a {
    let places = code.iter().enumerate().filter(|(_, byte)| [CALL, JUMP].contains(byte)).map(|(at, _)| at + 1);
    places.filter_map(move |at| function_from(image, target(image, function, code, at)?))
}

fn read(image: &Image, functions: impl IntoIterator<Item = Range<u32>>, code: &mut Code) {
    for range in functions {
        if code.len() >= MOST_FUNCTIONS {
            return;
        }
        let length = range.len().min(LONGEST_FUNCTION);
        code.entry(range.start).or_insert_with(|| bytes(image.base + range.start as usize, length));
    }
}

pub fn collect(image: &Image, hits: &[Hit]) -> Code {
    let mut code = Code::new();
    let known = |address| image.function_at(address).cloned();
    read(image, hits.iter().filter_map(|hit| known(image.base + hit.function as usize)), &mut code);
    read(image, hits.iter().filter_map(|hit| known(hit.caller)), &mut code);
    let called: Vec<_> = code.iter().flat_map(|(start, bytes)| calls(image, *start, bytes)).collect();
    read(image, called, &mut code);
    code
}

/// The texts that the code mentions, by where they are. They often say what a function is for.
pub fn texts(image: &Image, code: &Code) -> BTreeMap<usize, String> {
    let mut found = BTreeMap::new();
    for (function, bytes_of) in code {
        // `lea register, [here + distance]`
        let places =
            bytes_of.windows(3).enumerate().filter(|(_, part)| part[0] & 0xf8 == 0x48 && part[1] == 0x8d && part[2] & 0xc7 == 5);
        for address in places.filter_map(|(at, _)| target(image, *function, bytes_of, at + 3)) {
            let text = bytes(address, LONGEST_TEXT);
            let length = text.iter().position(|byte| !(b' '..=b'~').contains(byte)).unwrap_or(text.len());
            if length >= 3 {
                found.insert(address - image.base, String::from_utf8_lossy(&text[..length]).into_owned());
            }
        }
    }
    found
}
