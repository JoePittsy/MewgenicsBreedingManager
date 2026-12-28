//! What the mod is doing right now. The window shows it, and the two threads below it change it.

use std::path::PathBuf;
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;

use crate::log::note;
use crate::pairing::{self, Problem};
use crate::room::{self, Room};

#[derive(Clone, Default, PartialEq, Eq, Debug)]
pub enum Pairing {
    #[default]
    Idle,
    Connecting,
    Pin(String),
    Done,
    Failed(Problem),
}

/// Whether paired devices are getting new saves.
#[derive(Clone, Copy, Default, PartialEq, Eq, Debug)]
pub enum Following {
    #[default]
    Offline,
    Live,
    TooBig,
}

#[derive(Default)]
struct State {
    room: Option<Room>,
    pairing: Pairing,
    following: Following,
    /// Goes up with each try to pair, so that one that was given up on can't change anything.
    attempt: u32,
}

pub struct App {
    pub relay: String,
    folder: PathBuf,
    state: Mutex<State>,
}

/// A copy of the state, for the window to draw.
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Snapshot {
    pub is_paired: bool,
    pub pairing: Pairing,
    pub following: Following,
}

impl App {
    /// `folder` is where to remember the paired devices.
    #[must_use]
    pub fn new(relay: &str, folder: PathBuf) -> Arc<Self> {
        let state = Mutex::new(State { room: room::load(&folder), ..State::default() });
        Arc::new(Self { relay: relay.to_owned(), folder, state })
    }

    fn with<T>(&self, change: impl FnOnce(&mut State) -> T) -> T {
        change(&mut self.state.lock().unwrap_or_else(PoisonError::into_inner))
    }

    pub fn snapshot(&self) -> Snapshot {
        self.with(|state| Snapshot {
            is_paired: state.room.is_some(),
            pairing: state.pairing.clone(),
            following: state.following,
        })
    }

    pub fn room(&self) -> Option<Room> {
        self.with(|state| state.room.clone())
    }

    pub fn set_following(&self, following: Following) {
        self.with(|state| state.following = following);
    }

    /// Asks the relay for a PIN and waits for a device in the background.
    pub fn start_pairing(self: &Arc<Self>) {
        let (attempt, room) = self.with(|state| {
            state.attempt += 1;
            state.pairing = Pairing::Connecting;
            (state.attempt, state.room.clone().unwrap_or_default())
        });
        let app = Arc::clone(self);
        thread::spawn(move || {
            let show_pin = |pin: &str| app.set_pairing(attempt, Pairing::Pin(pin.to_owned()));
            let is_wanted = || app.with(|state| state.attempt == attempt);
            let result = pairing::pair(&app.relay, &room, show_pin, is_wanted);
            app.finish_pairing(attempt, room, result);
        });
    }

    fn set_pairing(&self, attempt: u32, pairing: Pairing) {
        self.with(|state| {
            if state.attempt == attempt {
                state.pairing = pairing;
            }
        });
    }

    fn finish_pairing(&self, attempt: u32, room: Room, result: Result<(), Problem>) {
        if let Err(problem) = result {
            // Closing the window also ends up here, which is no problem.
            note(&format!("not paired: {problem:?}"));
            return self.set_pairing(attempt, Pairing::Failed(problem));
        }
        if let Err(error) = room::store(&self.folder, &room) {
            note(&format!("couldn't remember the device: {error}"));
        }
        note("paired a device");
        self.with(|state| state.room = Some(room));
        self.set_pairing(attempt, Pairing::Done);
    }

    /// Withdraws the PIN on screen, if there is one.
    pub fn stop_pairing(&self) {
        self.with(|state| {
            state.attempt += 1;
            state.pairing = Pairing::Idle;
        });
    }

    /// Cuts off every device. `follow` notices and has the relay delete what it holds.
    pub fn unpair(&self) {
        if let Err(error) = room::remove(&self.folder) {
            note(&format!("couldn't forget the devices: {error}"));
        }
        note("unpaired every device");
        self.stop_pairing();
        self.with(|state| state.room = None);
    }
}
