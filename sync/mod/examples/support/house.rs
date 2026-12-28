//! A house laid out in memory like the game's, for trying the mod without the game. `src/house.rs` says what is where.

use std::cell::RefCell;
use std::mem::transmute;

/// Room for everything that anyone looks for in an object.
type Thing = Box<[usize; 80]>;

const PLAIN_ROOM: usize = 0;
const OTHER_PLACE: usize = 1;
/// How high above its floor a room takes cats in.
const CEILING: f64 = 2.5;
/// The attic's roof is in the way of anything higher.
const ATTIC_CEILING: f64 = 1.5;

pub struct House {
    things: Vec<Thing>,
    clicks: usize,
    /// The house as an object of the game.
    object: usize,
    screen: usize,
    /// The panel with the stats of one cat.
    panel: usize,
    rooms: Vec<usize>,
    cats: Vec<usize>,
}

thread_local! {
    static HOUSE: RefCell<Option<House>> = const { RefCell::new(None) };
}

fn get(address: usize) -> usize {
    unsafe { *(address as *const usize) }
}

fn set(address: usize, value: usize) {
    unsafe { *(address as *mut usize) = value };
}

fn number(address: usize) -> f64 {
    unsafe { *(address as *const f64) }
}

fn set_number(address: usize, value: f64) {
    unsafe { *(address as *mut f64) = value };
}

extern "system" fn update(clicks: usize) {
    // The game would let go of a cat here if the mouse button isn't down.
    assert_ne!(clicks, 0);
}

extern "system" fn refresh(scene: usize, kind: usize) {
    assert!(scene != 0 && [0x1d2, 0x448].contains(&kind));
}

extern "system" fn house_of(_object: usize) -> usize {
    HOUSE.with_borrow(|house| house.as_ref().expect("a house").object)
}

extern "system" fn screen_of(_owner: usize) -> usize {
    HOUSE.with_borrow(|house| house.as_ref().expect("a house").screen)
}

extern "system" fn take_in(room: usize, cat: usize) {
    let (place, corner) = (get(cat + 0x40) + 0x80, get(room + 0x38) + 0x80);
    let (left, up) = (number(place) - number(corner), number(place + 8) - number(corner + 8) - 1.0);
    let ceiling = if name_of(room) == "Attic" { ATTIC_CEILING } else { CEILING };
    if left > 1.0 && left < 17.0 && up > 0.0 && up < ceiling {
        set(cat + 0xe8, room);
    }
}

extern "system" fn panel_of(_object: usize) -> usize {
    HOUSE.with_borrow(|house| house.as_ref().expect("a house").panel)
}

extern "system" fn show(panel: usize, cat: usize, is_right_click: bool) {
    assert!(panel == panel_of(cat) && is_right_click);
    set(panel + 0x78, cat);
}

fn name_of(room: usize) -> String {
    let bytes = unsafe { *((room + 0x40) as *const [u8; 16]) };
    String::from_utf8_lossy(&bytes[..get(room + 0x50)]).into_owned()
}

impl House {
    fn thing(&mut self) -> usize {
        self.things.push(Box::new([0; 80]));
        self.things.last().expect("the new one").as_ptr() as usize
    }

    fn list(&mut self, scene: usize, kind: usize, items: &[usize]) {
        let (list, start) = (self.thing(), items.to_vec().leak().as_ptr() as usize);
        set(list + 8, items.len() << 32);
        set(list + 0x10, start);
        let lists = get(scene + 0x20);
        set(lists + kind * 16, list);
    }

    fn room(&mut self, name: &str, kind: usize, corner: [f64; 2]) -> usize {
        let (room, place) = (self.thing(), self.thing());
        set(room, 0x1000 + kind);
        set(room + 0x38, place);
        unsafe { std::ptr::copy_nonoverlapping(name.as_ptr(), (room + 0x40) as *mut u8, name.len()) };
        set(room + 0x50, name.len());
        set(room + 0x58, 15);
        set(room + 0xf0, 18);
        set_number(place + 0x80, corner[0]);
        set_number(place + 0x88, corner[1]);
        room
    }

    fn cat(&mut self, id: usize, room: usize) -> usize {
        let (cat, place) = (self.thing(), self.thing());
        set(cat + 0x40, place);
        set(cat + 0x80, id);
        set(cat + 0x88, 0x100);
        set(cat + 0xe8, room);
        cat
    }
}

/// Builds the house for this thread, with these cats in these rooms. An empty name is for a cat outside.
/// Gives where everything is, as `MEWGENICS_SYNC_HOUSE` takes it.
pub fn build(cats: &[(usize, &str)]) -> [usize; 8] {
    let mut house = House { things: Vec::new(), clicks: 0, object: 0, screen: 0, panel: 0, rooms: Vec::new(), cats: Vec::new() };
    let [clicks, owner, scene, screen, menu, table] = std::array::from_fn(|_| house.thing());
    // Kinds of objects go up to 0x448, with 16 bytes for each.
    let lists = vec![0_usize; 0x450 * 2].leak().as_ptr() as usize;
    set(scene + 0x20, lists);
    set(owner + 8, scene);
    set(clicks, table);
    set(clicks + 0x18, owner);
    set(screen + 0x58, menu);
    set(table + 80, update as *const () as usize);
    (house.clicks, house.screen, house.object) = (clicks, screen, house.thing());
    set(house.object + 0x18, owner);
    house.panel = house.thing();
    house.rooms = vec![
        house.room("Attic", PLAIN_ROOM, [-1.0, 8.0]),
        house.room("Floor1_Large", PLAIN_ROOM, [0.0, 0.0]),
        house.room("Floor1_Small", PLAIN_ROOM, [20.0, 0.0]),
        house.room("Floor2_Large", PLAIN_ROOM, [20.0, 8.0]),
        house.room("Floor2_Small", PLAIN_ROOM, [-20.0, 8.0]),
        house.room("Elsewhere", OTHER_PLACE, [30.0, 0.0]),
    ];
    let rooms = house.rooms.clone();
    let room_called = |name: &str| rooms.iter().copied().find(|room| name_of(*room) == name).unwrap_or(0);
    house.cats = cats.iter().map(|(id, room)| house.cat(*id, room_called(room))).collect();
    let cats = house.cats.clone();
    house.list(scene, 0x1d2, &rooms);
    house.list(scene, 0x448, &cats);
    HOUSE.set(Some(house));
    let functions = [
        update as *const (),
        refresh as *const (),
        house_of as *const (),
        screen_of as *const (),
        take_in as *const (),
        panel_of as *const (),
        show as *const (),
    ];
    let mut addresses = [table + 80; 8];
    addresses[1..].copy_from_slice(&functions.map(|function| function as usize));
    addresses
}

fn with<T>(look: impl FnOnce(&House) -> T) -> T {
    HOUSE.with_borrow(|house| look(house.as_ref().expect("a house")))
}

/// The object that handles clicks on cats.
pub fn clicks() -> usize {
    with(|house| house.clicks)
}

/// Draws one picture, as the game would.
#[allow(dead_code)] // Only one of the two that use this file needs it.
pub fn draw() {
    let clicks = clicks();
    let update: extern "system" fn(usize) = unsafe { transmute(get(get(clicks) + 80)) };
    update(clicks);
}

/// Picks up a cat, or puts it down.
#[allow(dead_code)]
pub fn hold(is_holding: bool) {
    with(|house| set(house.clicks + 0x38, if is_holding { house.cats[0] } else { 0 }));
}

/// Opens or closes a menu.
#[allow(dead_code)]
pub fn cover(is_covered: bool) {
    with(|house| set(get(house.screen + 0x58) + 0xc8, usize::from(is_covered)));
}

/// The id of the cat whose stats are open.
pub fn shown() -> Option<usize> {
    let cat = with(|house| get(house.panel + 0x78));
    (cat != 0).then(|| get(cat + 0x80))
}

/// Where each cat is: its id, the name of its room, and its position.
pub fn cats() -> Vec<(usize, String, [f64; 2])> {
    let describe = |cat: &usize| {
        let (room, place) = (get(cat + 0xe8), get(cat + 0x40) + 0x80);
        let name = if room == 0 { String::new() } else { name_of(room) };
        (get(cat + 0x80), name, [number(place), number(place + 8)])
    };
    with(|house| house.cats.iter().map(describe).collect())
}
