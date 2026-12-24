//! Gets the mod a turn on the game's own thread, because nothing else may touch the house.
//!
//! The game keeps a table of functions for every kind of object. The one that updates the object that handles clicks on cats
//! runs for every picture of the house, so we put ours in its place, which ends by calling the original.

use std::env;
use std::ffi::c_void;
use std::mem::transmute;
use std::panic::catch_unwind;
use std::ptr::null;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{LazyLock, OnceLock};

use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::System::Memory::{PAGE_READWRITE, VirtualProtect};

use crate::house::{Functions, House};
use crate::log::note;
use crate::memory::{follow, read_u32};
use crate::orders::DESK;

/// When the version of the game that these addresses are from was built. It is 1.1.21239.
const BUILT: u32 = 0x6a9c_51e5;
const HEADER_AT: usize = 0x3c;
const BUILT_AT: usize = 8;

struct Places {
    /// Where the table has the function that updates clicks on cats, and that function.
    slot: usize,
    update: usize,
    functions: Functions,
}

static PLACES: OnceLock<Places> = OnceLock::new();
/// Whether our function is in the table. Looking at this for the first time puts it there.
static IS_READY: LazyLock<bool> = LazyLock::new(|| {
    let Some(places) = Places::of_stand_in().or_else(Places::of_game) else { return false };
    PLACES.get_or_init(|| places).take_slot()
});

impl Places {
    fn from_start(start: usize, [slot, update, refresh, house_of, screen_of, take_in, panel_of, show]: [usize; 8]) -> Self {
        let functions = Functions {
            refresh: start + refresh,
            house_of: start + house_of,
            screen_of: start + screen_of,
            take_in: start + take_in,
            panel_of: start + panel_of,
            show: start + show,
        };
        Self { slot: start + slot, update: start + update, functions }
    }

    /// The addresses in the game, if this is the version that we know.
    fn of_game() -> Option<Self> {
        let start = unsafe { GetModuleHandleW(null()) } as usize;
        let built = read_u32(start + read_u32(start + HEADER_AT)? as usize + BUILT_AT)?;
        if built != BUILT {
            note(&format!("can't reach the house in a game built {built:x}"));
            return None;
        }
        Some(Self::from_start(start, [0xf1_0498, 0x1f_e940, 0x96_b470, 0xe_cc30, 0xe_d390, 0x2e_88d0, 0x1a_9e10, 0xe_c7b0]))
    }

    /// For trying the mod in a stand-in for the game, which says where everything is.
    fn of_stand_in() -> Option<Self> {
        let list = env::var("MEWGENICS_SYNC_HOUSE").ok()?;
        let addresses: Vec<_> = list.split(',').filter_map(|address| address.parse().ok()).collect();
        Some(Self::from_start(0, addresses.try_into().ok()?))
    }

    /// Puts our function in the table. Gives whether that worked.
    fn take_slot(&self) -> bool {
        if follow(self.slot) != Some(self.update) {
            note("can't reach the house: another mod got there first");
            return false;
        }
        let mut before = 0;
        if unsafe { VirtualProtect(self.slot as *const c_void, 8, PAGE_READWRITE, &raw mut before) } == 0 {
            return false;
        }
        // The game can be reading it at this very moment, so it has to change in one go.
        unsafe { AtomicUsize::from_ptr(self.slot as *mut usize) }.store(on_update as *const () as usize, Ordering::Release);
        note("can reach the house");
        unsafe { VirtualProtect(self.slot as *const c_void, 8, before, &raw mut before) != 0 }
    }
}

unsafe extern "system" fn on_update(clicks: usize) {
    let Some(places) = PLACES.get() else { return };
    // A mistake of ours must not take the game down with it.
    let _ = catch_unwind(|| {
        let house = unsafe { House::new(places.functions, clicks) };
        DESK.take_turn(|order, nth| house.carry_out(order, nth));
    });
    let update: extern "system" fn(usize) = unsafe { transmute(places.update) };
    update(clicks);
}

/// Gives whether the mod can reach the house. The mod leaves the game alone until a device first asks for it.
pub fn get_ready() -> bool {
    *IS_READY
}
