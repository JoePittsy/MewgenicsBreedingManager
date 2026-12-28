//! What the PC shares with its devices: where to meet on the relay, and the key to its messages.

use std::fmt::Write as _;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use crate::seal::{Key, random};

const FILE: &str = "paired-devices.txt";
const ID_BYTES: usize = 16;
const KEY_BYTES: usize = 32;

#[derive(Clone, PartialEq, Eq)]
pub struct Room {
    pub id: [u8; ID_BYTES],
    pub key: Key,
}

fn to_hex(bytes: &[u8]) -> String {
    bytes.iter().fold(String::new(), |mut text, byte| {
        let _ = write!(text, "{byte:02x}");
        text
    })
}

fn from_hex(text: &str) -> Option<Vec<u8>> {
    if !text.is_ascii() {
        return None;
    }
    (0..text.len()).step_by(2).map(|at| u8::from_str_radix(text.get(at..at + 2)?, 16).ok()).collect()
}

impl Room {
    #[must_use]
    pub fn new() -> Self {
        Self { id: random(), key: random() }
    }

    #[must_use]
    pub fn from_bytes(bytes: &[u8]) -> Option<Self> {
        let (id, key) = bytes.split_first_chunk::<ID_BYTES>()?;
        Some(Self { id: *id, key: key.try_into().ok()? })
    }

    #[must_use]
    pub fn to_bytes(&self) -> [u8; ID_BYTES + KEY_BYTES] {
        let mut bytes = [0; ID_BYTES + KEY_BYTES];
        bytes[..ID_BYTES].copy_from_slice(&self.id);
        bytes[ID_BYTES..].copy_from_slice(&self.key);
        bytes
    }

    /// Where the PC connects to for this room.
    #[must_use]
    pub fn address(&self, relay: &str) -> String {
        format!("{relay}/room/{}/pc", to_hex(&self.id))
    }
}

impl Default for Room {
    fn default() -> Self {
        Self::new()
    }
}

fn file_in(folder: &Path) -> PathBuf {
    folder.join(FILE)
}

/// The room from an earlier visit, if any device has been paired.
#[must_use]
pub fn load(folder: &Path) -> Option<Room> {
    Room::from_bytes(&from_hex(fs::read_to_string(file_in(folder)).ok()?.trim())?)
}

/// # Errors
/// If the file can't be written.
pub fn store(folder: &Path, room: &Room) -> io::Result<()> {
    fs::create_dir_all(folder)?;
    fs::write(file_in(folder), to_hex(&room.to_bytes()))
}

/// # Errors
/// If the file is there and can't be removed.
pub fn remove(folder: &Path) -> io::Result<()> {
    fs::remove_file(file_in(folder)).or_else(|error| if error.kind() == io::ErrorKind::NotFound { Ok(()) } else { Err(error) })
}
