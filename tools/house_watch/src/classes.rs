//! Names the objects of the game. Its compiler leaves the name of each class next to the class's table of functions.

use std::collections::BTreeMap;

use crate::image::Image;
use crate::memory::{bytes, read_address, read_u32};

const LONGEST_NAME: usize = 200;
/// More than any class of the game should have.
const MOST_FUNCTIONS: usize = 160;

pub struct Class {
    pub name: String,
    /// The functions of its table, as addresses from the start of the game.
    pub functions: Vec<usize>,
}

fn name_of(image: &Image, table: usize) -> Option<String> {
    let about = read_address(table - 8).filter(|about| image.contains(*about))?;
    let place = image.base + read_u32(about + 12)? as usize;
    let name = bytes(place + 16, LONGEST_NAME);
    let length = name.iter().position(|byte| *byte == 0)?;
    let name = String::from_utf8(name[..length].to_vec()).ok()?;
    name.starts_with(".?A").then_some(name)
}

/// The class whose table is at this address, if there is one there.
pub fn class_at(image: &Image, table: usize) -> Option<Class> {
    if !image.contains(table) {
        return None;
    }
    let name = name_of(image, table)?;
    let functions = (0..MOST_FUNCTIONS)
        .map_while(|at| read_address(table + at * 8).filter(|address| image.contains(*address)))
        .map(|address| address - image.base)
        .collect();
    Some(Class { name, functions })
}

/// The classes seen so far, by where their tables are from the start of the game.
#[derive(Default)]
pub struct Classes(pub BTreeMap<usize, Class>);

impl Classes {
    /// Adds the class that this table belongs to. Gives whether there is one.
    pub fn learn(&mut self, image: &Image, table: usize) -> bool {
        let place = table.wrapping_sub(image.base);
        if self.0.contains_key(&place) {
            return true;
        }
        class_at(image, table).map(|class| self.0.insert(place, class)).is_some()
    }
}
