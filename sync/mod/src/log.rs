//! A short log of the current session, for finding out what went wrong. It never holds PINs, keys or cats.

use std::fs::{self, File};
use std::io::Write;
use std::path::Path;
use std::sync::{Mutex, OnceLock, PoisonError};
use std::time::Instant;

static LOG: OnceLock<(Instant, Mutex<File>)> = OnceLock::new();

/// Starts a new log in `folder`. Without one, notes go nowhere.
pub fn start(folder: &Path) {
    let _ = fs::create_dir_all(folder);
    if let Ok(file) = File::create(folder.join("log.txt")) {
        let _ = LOG.set((Instant::now(), Mutex::new(file)));
    }
}

pub fn note(text: &str) {
    if let Some((start, file)) = LOG.get() {
        let mut file = file.lock().unwrap_or_else(PoisonError::into_inner);
        let _ = writeln!(file, "{:>9.1}s {text}", start.elapsed().as_secs_f32());
    }
}
