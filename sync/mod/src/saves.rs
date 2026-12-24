//! Finds the save that is being played and notices when the game writes it. Files are only ever opened for reading.

use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// The game keeps saves in `<player>/saves/`. Anything deeper is a backup.
const SAVES_FOLDER: &str = "saves";
const DATABASE_START: &[u8] = b"SQLite format 3\0";

#[derive(Debug, PartialEq, Eq)]
pub struct Save {
    pub name: String,
    /// In milliseconds since 1970.
    pub saved_at: u64,
    pub bytes: Vec<u8>,
}

/// Tells apart two states of the files, without opening them.
#[derive(Clone, PartialEq, Eq)]
struct Version {
    path: PathBuf,
    saved: SystemTime,
    size: u64,
}

pub struct SaveWatcher {
    folder: PathBuf,
    /// The version seen last time. It is read once it has stayed the same, so that a save in progress is left alone.
    settling: Option<Version>,
    read: Option<Version>,
}

fn entries(folder: &Path) -> impl Iterator<Item = PathBuf> {
    fs::read_dir(folder).into_iter().flatten().flatten().map(|entry| entry.path())
}

fn version_of(path: PathBuf) -> Option<Version> {
    let details = fs::metadata(&path).ok()?;
    Some(Version { saved: details.modified().ok()?, size: details.len(), path })
}

/// The save that was written last, whoever's it is.
fn find_latest(folder: &Path) -> Option<Version> {
    entries(folder)
        .flat_map(|player| entries(&player.join(SAVES_FOLDER)).collect::<Vec<_>>())
        .filter(|path| path.extension().is_some_and(|ending| ending == "sav"))
        .filter_map(version_of)
        .max_by_key(|version| version.saved)
}

/// True when the file is a database whose size matches its own page count, so the game isn't halfway through writing it.
fn is_complete(bytes: &[u8]) -> bool {
    if bytes.len() < 100 || !bytes.starts_with(DATABASE_START) {
        return false;
    }
    let page_size = match u16::from_be_bytes([bytes[16], bytes[17]]) {
        1 => 65_536,
        size => usize::from(size),
    };
    let pages = u32::from_be_bytes([bytes[28], bytes[29], bytes[30], bytes[31]]) as usize;
    pages * page_size == bytes.len()
}

impl SaveWatcher {
    #[must_use]
    pub fn new(folder: PathBuf) -> Self {
        Self { folder, settling: None, read: None }
    }

    /// Makes `changed` give the current save again.
    pub fn start_over(&mut self) {
        self.read = None;
    }

    /// The save, if the game has written it since the last call that gave one. Call this about twice a second.
    pub fn changed(&mut self) -> Option<Save> {
        let found = find_latest(&self.folder);
        if found == self.read {
            return None;
        }
        if found != self.settling {
            self.settling = found;
            return None;
        }
        let version = found?;
        let bytes = fs::read(&version.path).ok().filter(|bytes| is_complete(bytes))?;
        let since_1970 = version.saved.duration_since(UNIX_EPOCH).unwrap_or_default();
        let save = Save {
            name: version.path.file_name()?.to_string_lossy().into_owned(),
            saved_at: u64::try_from(since_1970.as_millis()).unwrap_or_default(),
            bytes,
        };
        self.read = Some(version);
        Some(save)
    }
}
