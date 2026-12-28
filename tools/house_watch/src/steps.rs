//! Takes the player through it, one press of the key at a time.

use std::env;
use std::path::PathBuf;
use std::process::Command;

use crate::classes::Classes;
use crate::objects::collect;
use crate::report::{Snapshots, write};
use crate::traps::Traps;

const WHAT_TO_DO: [&str; 6] = [
    "House watch\nGo to your house, then press F8",
    "1 of 4\nHover over some cats for 10 seconds. Don't pick any up. Then press F8",
    "2 of 4\nDrag one cat to another room, then press F8",
    "3 of 4\nDrag a different cat to another room, then press F8",
    "4 of 4\nDrag a cat to a new spot in the same room, then press F8",
    "Done\nSend house-watch.zip. You can close the game",
];
const DONE: u8 = 5;

#[derive(Default)]
pub struct Steps {
    now: u8,
    classes: Classes,
    snapshots: Snapshots,
    problem: Option<String>,
}

fn folder() -> PathBuf {
    PathBuf::from(env::var_os("LOCALAPPDATA").unwrap_or_default()).join("Mewgenics Live Sync")
}

impl Steps {
    pub fn text(&self) -> String {
        self.problem.clone().unwrap_or_else(|| WHAT_TO_DO[usize::from(self.now)].to_owned())
    }

    /// Learns the classes of everything that was passed around, then copies all their objects.
    fn look(&mut self, traps: &Traps) {
        for glimpse in traps.hits.list().iter().flat_map(|hit| &hit.glimpses) {
            let table = usize::from_le_bytes(std::array::from_fn(|at| glimpse[at]));
            self.classes.learn(&traps.image, table);
        }
        self.snapshots.push((self.now, collect(&traps.image, &self.classes, &traps.hits.place())));
    }

    /// Writes down everything so far. Done after each drag, in case the game closes before the last one.
    fn save(&mut self, traps: &Traps) {
        match write(&folder(), traps, &self.classes, &self.snapshots) {
            Ok(path) if self.now == DONE - 1 => _ = Command::new("explorer").arg("/select,").arg(path).spawn(),
            Ok(_) => {}
            Err(error) => self.problem = Some(format!("Couldn't write the file\n{error}")),
        }
    }

    /// Ends this step and starts the next.
    pub fn next(&mut self) {
        if self.now == DONE {
            return;
        }
        let traps = Traps::get();
        traps.stop();
        if self.now > 1 {
            self.look(traps);
            self.save(traps);
        }
        self.now += 1;
        match self.now {
            1 => traps.start(1, |_| true),
            2 => traps.start(2, |first| first == 0),
            // Dragging again sets off the same functions, now with another cat, and maybe a few new ones.
            3 | 4 => traps.start(self.now, |first| first != 1),
            _ => {}
        }
    }
}
