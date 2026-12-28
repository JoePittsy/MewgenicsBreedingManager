//! The player's house inside the running game: which cats are in which room, how to put one in another, and how to show one.
//!
//! To move a cat, this does what the game does when the player drops a cat: it changes where the cat is, then has the room take it in. The cat
//! falls to the floor by itself. To show one, it does what a right click on the cat does. `tools/house_watch` found out how the game does this.

use std::mem::transmute;

use crate::memory::{follow, read, read_addresses, read_f64, read_u32, write};
use crate::orders::{Order, Outcome};

/// Functions of the game, by their addresses.
#[derive(Clone, Copy)]
pub struct Functions {
    /// Brings a scene's list of one kind of object up to date.
    pub refresh: usize,
    /// Finds the house, from an object in it.
    pub house_of: usize,
    /// Finds the part that menus lie on, from the owner of an object.
    pub screen_of: usize,
    /// Has a room take in a cat. The room that it came from lets go of it.
    pub take_in: usize,
    /// Finds the panel with the stats of one cat, from an object in the house.
    pub panel_of: usize,
    /// Opens that panel for a cat, or switches it to that cat.
    pub show: usize,
}

// Numbers that the game gives to kinds of objects.
const ROOM: usize = 0x1d2;
const CAT: usize = 0x448;

// Where to find things in every object.
const FUNCTIONS: usize = 0;
const OWNER: usize = 0x18;
// In an owner, and in the scene it leads to.
const SCENE: usize = 8;
const LISTS: usize = 0x20;
// In a list.
const LIST_COUNT: usize = 0xc;
const LIST_ITEMS: usize = 0x10;
// In the object that handles clicks on cats.
const HELD_CAT: usize = 0x38;
// In the part that menus lie on, and in the menu.
const MENU: usize = 0x58;
const IS_MENU_OPEN: usize = 0xc8;
// In a cat.
const CAT_PLACE: usize = 0x40;
const CAT_ID: usize = 0x80;
const CAT_IS_SETTLED: usize = 0x89;
const CAT_SETTLES_IN: usize = 0xb8;
const CAT_ROOM: usize = 0xe8;
// In a room.
const ROOM_PLACE: usize = 0x38;
const ROOM_NAME: usize = 0x40;
const ROOM_WIDTH: usize = 0xf0;
// In the panel with a cat's stats.
const PANEL_CAT: usize = 0x78;
// In a place: three numbers for left to right, up, and depth.
const POSITION: usize = 0x80;

const MOST_ITEMS: usize = 10_000;
/// Longer names than this lie elsewhere.
const SHORT_NAME: usize = 15;
const FLOOR: f64 = 1.0;
/// How far above the floor to let go of a cat. The attic's roof leaves less room.
const DROPS: [f64; 3] = [1.8, 1.0, 0.1];

pub struct House {
    functions: Functions,
    /// The object that handles clicks on cats.
    clicks: usize,
}

/// Looks like the text that the game's compiler makes: up to 16 bytes or an address, the length, and how much fits.
fn read_name(address: usize) -> Option<String> {
    let length = follow(address + 16)?;
    let start = if follow(address + 24)? > SHORT_NAME { follow(address)? } else { address };
    let bytes: [u8; SHORT_NAME] = read(start)?;
    String::from_utf8(bytes.get(..length)?.to_vec()).ok()
}

/// Spreads cats out over the middle of a room.
fn spread(nth: usize) -> f64 {
    const STEP: f64 = 0.382;
    #[allow(clippy::cast_precision_loss)] // Nobody has that many cats.
    let part = (nth as f64 * STEP).fract();
    0.3 + 0.4 * part
}

fn scene_of(object: usize) -> Option<usize> {
    follow(follow(object + OWNER)? + SCENE)
}

impl House {
    /// # Safety
    /// The functions must be the game's, `clicks` its object that handles clicks on cats, and this the game's own thread.
    #[must_use]
    pub unsafe fn new(functions: Functions, clicks: usize) -> Self {
        Self { functions, clicks }
    }

    /// Whether the player could pick up a cat right now, and isn't holding one.
    fn is_free(&self) -> Option<bool> {
        let screen_of: extern "system" fn(usize) -> usize = unsafe { transmute(self.functions.screen_of) };
        let is_holding = follow(self.clicks + HELD_CAT).is_some();
        let screen = screen_of(follow(self.clicks + OWNER)?);
        let is_covered = match follow(screen + MENU) {
            Some(menu) => read(menu + IS_MENU_OPEN)? != [0],
            None => screen == 0,
        };
        Some(!is_holding && !is_covered)
    }

    /// Every object of one kind in a scene.
    fn list(&self, scene: usize, kind: usize) -> Option<Vec<usize>> {
        let refresh: extern "system" fn(usize, usize) = unsafe { transmute(self.functions.refresh) };
        refresh(scene, kind);
        let list = follow(follow(scene + LISTS)? + kind * 16)?;
        let count = (read_u32(list + LIST_COUNT)? as usize).min(MOST_ITEMS);
        let mut items = read_addresses(follow(list + LIST_ITEMS)?, count)?;
        items.retain(|item| *item != 0);
        Some(items)
    }

    fn find_cat(&self, id: u64) -> Option<usize> {
        // The game has only just brought this list up to date, and looks at the cats in it the same way.
        let id_of = |cat: &usize| unsafe { ((cat + CAT_ID) as *const u64).read() };
        self.list(scene_of(self.clicks)?, CAT)?.into_iter().find(|cat| id_of(cat) == id)
    }

    fn find_room(&self, name: &str) -> Option<usize> {
        let house_of: extern "system" fn(usize) -> usize = unsafe { transmute(self.functions.house_of) };
        let house = house_of(self.clicks);
        self.list(scene_of(house)?, ROOM)?.into_iter().find(|room| read_name(room + ROOM_NAME).as_deref() == Some(name))
    }

    /// Lets go of a cat in a room. Gives whether the room took it in.
    fn drop_cat(&self, cat: usize, room: usize, position: [f64; 2]) -> Option<bool> {
        let take_in: extern "system" fn(usize, usize) = unsafe { transmute(self.functions.take_in) };
        let place = follow(cat + CAT_PLACE)? + POSITION;
        for (at, number) in [position[0], position[1], 0.0].into_iter().enumerate() {
            write(place + at * 8, number.to_le_bytes())?;
        }
        take_in(room, cat);
        Some(follow(cat + CAT_ROOM)? == room)
    }

    fn move_cat(&self, cat: usize, room: usize, nth: usize) -> Option<Outcome> {
        let from = follow(cat + CAT_ROOM)?;
        if from == room {
            return Some(Outcome::Moved);
        }
        // Any other kind of place for cats could have rules of its own.
        if follow(from + FUNCTIONS) != follow(room + FUNCTIONS) {
            return Some(Outcome::Refused);
        }
        let place = follow(cat + CAT_PLACE)? + POSITION;
        let before: [u8; 24] = read(place)?;
        let corner = follow(room + ROOM_PLACE)? + POSITION;
        let left = read_f64(corner)? + f64::from(read_u32(room + ROOM_WIDTH)?) * spread(nth);
        let floor = read_f64(corner + 8)? + FLOOR;
        if !DROPS.iter().any(|drop| self.drop_cat(cat, room, [left, floor + drop]) == Some(true)) {
            write(place, before)?;
            return Some(Outcome::Refused);
        }
        // As after a drag, the cat first has to land before it goes on with its day.
        write(cat + CAT_IS_SETTLED, [0])?;
        write(cat + CAT_SETTLES_IN, 1.0_f64.to_le_bytes())?;
        Some(Outcome::Moved)
    }

    /// Opens the panel with a cat's stats, wherever the cat is.
    fn show_cat(&self, cat: usize) -> Outcome {
        let panel_of: extern "system" fn(usize) -> usize = unsafe { transmute(self.functions.panel_of) };
        let show: extern "system" fn(usize, usize, bool) = unsafe { transmute(self.functions.show) };
        let panel = panel_of(self.clicks);
        if panel == 0 {
            return Outcome::Refused;
        }
        show(panel, cat, true);
        if follow(panel + PANEL_CAT) == Some(cat) { Outcome::Shown } else { Outcome::Refused }
    }

    /// Moves or shows a cat, unless the player is in the way. `nth` is how many went before it.
    #[must_use]
    pub fn carry_out(&self, order: &Order, nth: usize) -> Option<Outcome> {
        if !self.is_free()? {
            return None;
        }
        let outcome = match order {
            Order::Move { cat, room } => {
                self.find_cat(*cat).zip(self.find_room(room)).and_then(|(cat, room)| self.move_cat(cat, room, nth))
            }
            Order::Show { cat } => self.find_cat(*cat).map(|cat| self.show_cat(cat)),
        };
        Some(outcome.unwrap_or(Outcome::Gone))
    }
}
