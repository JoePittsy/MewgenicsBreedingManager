//! Hands the room to a device whose owner types the PIN that we show.

use crate::link::{Gone, Incoming, Link};
use crate::room::Room;
use crate::seal::{KeyPair, Kind, open, random, seal};

/// The relay's code for a PIN that another PC is using right now.
const PIN_IN_USE: u16 = 4409;
const PIN_RAN_OUT: u16 = 4408;
const TRIES: usize = 5;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Problem {
    NoConnection,
    RanOut,
    /// The device left, or answered with something else than the website would.
    WentWrong,
}

fn random_pin() -> String {
    format!("{:06}", u32::from_le_bytes(random()) % 1_000_000)
}

/// Opens a desk at the relay under a PIN that nobody else is using.
fn open_desk(relay: &str, is_wanted: &impl Fn() -> bool) -> Result<(Link, String), Problem> {
    for _ in 0..TRIES {
        let pin = random_pin();
        let mut link = Link::open(&format!("{relay}/pair/{pin}/pc")).map_err(|_| Problem::NoConnection)?;
        match link.wait(is_wanted) {
            Ok(_) => return Ok((link, pin)),
            Err(Gone::Closed(PIN_IN_USE)) => {}
            Err(_) => return Err(Problem::NoConnection),
        }
    }
    Err(Problem::NoConnection)
}

fn wait_for_bytes(link: &mut Link, is_wanted: &impl Fn() -> bool) -> Result<Vec<u8>, Problem> {
    match link.wait(is_wanted) {
        Ok(Incoming::Bytes(bytes)) => Ok(bytes),
        Err(Gone::Closed(PIN_RAN_OUT)) => Err(Problem::RanOut),
        _ => Err(Problem::WentWrong),
    }
}

/// Pairs one device, and gives up as soon as `is_wanted` says no. `show_pin` is called once there is a PIN to type.
///
/// # Errors
/// If no device was paired.
pub fn pair(relay: &str, room: &Room, show_pin: impl FnOnce(&str), is_wanted: impl Fn() -> bool) -> Result<(), Problem> {
    let (mut link, pin) = open_desk(relay, &is_wanted)?;
    show_pin(&pin);
    let device = wait_for_bytes(&mut link, &is_wanted)?;
    let ours = KeyPair::new();
    let key = ours.agree(&device, &pin).ok_or(Problem::WentWrong)?;
    link.send(ours.public().into_vec()).map_err(|_| Problem::WentWrong)?;
    link.send(seal(&key, Kind::Room, &room.to_bytes())).map_err(|_| Problem::WentWrong)?;
    let answer = wait_for_bytes(&mut link, &is_wanted)?;
    link.finish();
    open(&key, Kind::Accepted, &answer).map(|_| ()).ok_or(Problem::WentWrong)
}
