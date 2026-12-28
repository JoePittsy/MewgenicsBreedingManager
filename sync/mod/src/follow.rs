//! Sends each new save to the paired devices, and passes on what they ask for. Does nothing until there is one.

use std::io::Write;
use std::path::PathBuf;
use std::thread::sleep;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use flate2::Compression;
use flate2::write::GzEncoder;

use crate::app::{App, Following};
use crate::link::{Gone, Incoming, Link};
use crate::log::note;
use crate::orders::DESK;
use crate::room::Room;
use crate::saves::{Save, SaveWatcher};
use crate::seal::{Kind, open, seal};

/// Short, because the game often saves right before it closes, which ends this mod too.
const LOOK_EVERY: Duration = Duration::from_millis(200);
const FIRST_RETRY: Duration = Duration::from_secs(5);
const LAST_RETRY: Duration = Duration::from_mins(5);
/// The most that the relay takes.
const MAX_MESSAGE_BYTES: usize = 2_000_000;

/// The contents of a save message, as `sync/README.md` describes them.
#[must_use]
pub fn pack(save: &Save) -> Vec<u8> {
    let name = &save.name.as_bytes()[..save.name.len().min(usize::from(u16::MAX))];
    let mut packed = save.saved_at.to_le_bytes().to_vec();
    packed.extend(u16::try_from(name.len()).unwrap_or(u16::MAX).to_le_bytes());
    packed.extend(name);
    let mut zip = GzEncoder::new(packed, Compression::default());
    // Writing to memory can't fail.
    let _ = zip.write_all(&save.bytes);
    zip.finish().unwrap_or_default()
}

fn send_save(app: &App, room: &Room, link: &mut Link, save: &Save) -> Result<(), Gone> {
    let sealed = seal(&room.key, Kind::Save, &pack(save));
    let is_too_big = sealed.len() > MAX_MESSAGE_BYTES;
    note(&format!("save of {} bytes, {} sealed", save.bytes.len(), sealed.len()));
    app.set_following(if is_too_big { Following::TooBig } else { Following::Live });
    if is_too_big { Ok(()) } else { link.send(sealed) }
}

/// Takes in what devices ask for, and answers what is done.
fn attend(room: &Room, link: &mut Link, can_reach_house: fn() -> bool) -> Result<(), Gone> {
    while let Some(message) = link.poll()? {
        let Incoming::Bytes(sealed) = message else { continue };
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis();
        if let Some(request) = open(&room.key, Kind::Order, &sealed) {
            DESK.ask(&request, u64::try_from(now).unwrap_or_default(), can_reach_house);
        }
    }
    let Some(answer) = DESK.answer() else { return Ok(()) };
    link.send(seal(&room.key, Kind::Answer, answer.as_bytes()))
}

/// Keeps a room up to date until its connection or its pairing ends.
fn serve(app: &App, room: &Room, saves: &mut SaveWatcher, can_reach_house: fn() -> bool) -> Result<(), Gone> {
    let mut link = Link::open(&room.address(&app.relay))?;
    note("connected");
    app.set_following(Following::Live);
    saves.start_over();
    let mut last_look = Instant::now();
    while app.room().as_ref() == Some(room) {
        attend(room, &mut link, can_reach_house)?;
        if last_look.elapsed() >= LOOK_EVERY {
            last_look = Instant::now();
            if let Some(save) = saves.changed() {
                send_save(app, room, &mut link, &save)?;
            }
        }
        sleep(Duration::from_millis(50));
    }
    Ok(())
}

/// Has the relay delete the room. If it can't be reached, it does so by itself after a month.
fn forget(app: &App, room: &Room) {
    let forgotten = Link::open(&room.address(&app.relay)).and_then(|mut link| {
        link.send("forget")?;
        link.finish();
        Ok(())
    });
    note(&format!("forgetting the devices: {forgotten:?}"));
}

/// Runs for as long as the game does. `can_reach_house` gets ready to move cats, and finds out whether this game lets us.
pub fn follow(app: &App, saves_folder: PathBuf, can_reach_house: fn() -> bool) -> ! {
    let mut saves = SaveWatcher::new(saves_folder);
    let mut retry = FIRST_RETRY;
    loop {
        let Some(room) = app.room() else {
            sleep(LOOK_EVERY);
            continue;
        };
        let started = Instant::now();
        let ended = serve(app, &room, &mut saves, can_reach_house);
        app.set_following(Following::Offline);
        if ended.is_ok() {
            forget(app, &room);
            continue;
        }
        note(&format!("connection ended: {ended:?}"));
        retry = if started.elapsed() > LAST_RETRY { FIRST_RETRY } else { (retry * 2).min(LAST_RETRY) };
        let next_try = Instant::now() + retry;
        while Instant::now() < next_try && app.room().as_ref() == Some(&room) {
            sleep(LOOK_EVERY);
        }
        if app.room().as_ref() != Some(&room) {
            forget(app, &room);
        }
    }
}
