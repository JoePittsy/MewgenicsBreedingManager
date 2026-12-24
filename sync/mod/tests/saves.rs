use std::fs::{self, File};
use std::path::PathBuf;
use std::time::{Duration, SystemTime};

use mewgenics_manager::saves::SaveWatcher;

/// A folder like the game's, which is removed after the test.
struct GameFolder(PathBuf);

impl GameFolder {
    fn new(test: &str) -> Self {
        let folder = std::env::temp_dir().join(format!("mewgenics-sync-{}-{test}", std::process::id()));
        fs::create_dir_all(folder.join("123/saves/backups")).unwrap();
        Self(folder)
    }

    fn write(&self, path: &str, bytes: &[u8], age: u64) {
        let path = self.0.join(path);
        fs::write(&path, bytes).unwrap();
        let file = File::options().write(true).open(&path).unwrap();
        file.set_modified(SystemTime::now() - Duration::from_secs(age)).unwrap();
    }
}

impl Drop for GameFolder {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

/// The smallest file that looks like a finished database, with `mark` as its last byte.
fn database(mark: u8) -> Vec<u8> {
    let mut bytes = vec![0; 1024];
    bytes[..16].copy_from_slice(b"SQLite format 3\0");
    bytes[16..18].copy_from_slice(&512_u16.to_be_bytes());
    bytes[28..32].copy_from_slice(&2_u32.to_be_bytes());
    *bytes.last_mut().unwrap() = mark;
    bytes
}

#[test]
fn gives_the_save_played_last_once_it_has_settled() {
    let game = GameFolder::new("latest");
    game.write("123/saves/old.sav", &database(1), 60);
    game.write("123/saves/new.sav", &database(2), 30);
    game.write("123/saves/new.sav.bak", &database(3), 1);
    game.write("123/saves/backups/copy.sav", &database(4), 1);
    let mut watcher = SaveWatcher::new(game.0.clone());
    assert_eq!(watcher.changed(), None);
    let save = watcher.changed().unwrap();
    assert_eq!((save.name.as_str(), &save.bytes), ("new.sav", &database(2)));
    assert_eq!(watcher.changed(), None);

    game.write("123/saves/old.sav", &database(5), 0);
    assert_eq!(watcher.changed(), None);
    assert_eq!(watcher.changed().unwrap().bytes, database(5));
    watcher.start_over();
    assert_eq!(watcher.changed().unwrap().bytes, database(5));
}

#[test]
fn waits_while_the_game_is_writing() {
    let game = GameFolder::new("writing");
    let mut watcher = SaveWatcher::new(game.0.clone());
    game.write("123/saves/a.sav", &database(1)[..700], 9);
    assert_eq!((watcher.changed(), watcher.changed(), watcher.changed()), (None, None, None));
    game.write("123/saves/a.sav", &database(1), 5);
    assert_eq!(watcher.changed(), None);
    assert_eq!(watcher.changed().unwrap().bytes, database(1));
}

#[test]
fn copes_without_any_saves() {
    let mut watcher = SaveWatcher::new(PathBuf::from("/nowhere"));
    assert_eq!((watcher.changed(), watcher.changed()), (None, None));
}
