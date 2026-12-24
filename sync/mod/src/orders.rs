//! Requests from paired devices, to move cats or to show one. The connection's thread takes them in, and the game's own thread carries them
//! out. `sync/README.md` describes both messages.

use std::collections::VecDeque;
use std::iter;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use crate::log::note;

/// How long to wait for a turn, in which the player can put a cat down or close a menu.
const WAIT: Duration = Duration::from_secs(4);
/// Older requests are refused, so that nobody can store one and send it again later.
const FRESH_MS: u64 = 10 * 60_000;

#[derive(Clone, PartialEq, Eq, Debug)]
pub enum Order {
    /// Puts a cat in a room, which is named as in the save.
    Move { cat: u64, room: String },
    /// Opens the game's own view of a cat.
    Show { cat: u64 },
}

impl Order {
    /// A cat and a room, or just a cat.
    fn read(line: &str) -> Option<Self> {
        Some(match line.split_once(' ') {
            Some((cat, room)) => Self::Move { cat: cat.parse().ok()?, room: room.to_owned() },
            None => Self::Show { cat: line.parse().ok()? },
        })
    }

    fn describe(&self, outcome: Outcome) -> String {
        let outcome = outcome.name();
        match self {
            Self::Move { cat, room } => format!("{cat} {outcome} {room}"),
            Self::Show { cat } => format!("{cat} {outcome}"),
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Outcome {
    Moved,
    Shown,
    /// The cat isn't there, or the room.
    Gone,
    /// The game didn't do it.
    Refused,
}

impl Outcome {
    fn name(self) -> &'static str {
        match self {
            Self::Moved => "moved",
            Self::Shown => "shown",
            Self::Gone => "gone",
            Self::Refused => "refused",
        }
    }
}

struct Job {
    id: String,
    waiting: VecDeque<Order>,
    done: Vec<(Order, Outcome)>,
    /// When it was asked, or had its last turn.
    since: Instant,
    /// How often the game offered a turn.
    turns: u32,
    /// Why nothing will be done at all.
    problem: Option<&'static str>,
}

#[derive(Default)]
struct State {
    jobs: VecDeque<Job>,
    seen: Vec<String>,
}

/// Where the two threads meet.
pub struct Desk(Mutex<State>);

pub static DESK: Desk = Desk::new();

/// The id of a request, when it was made, and what it asks for.
fn read(contents: &[u8]) -> Option<(String, u64, VecDeque<Order>)> {
    let mut lines = str::from_utf8(contents).ok()?.lines();
    let (id, made_at) = lines.next()?.split_once(' ')?;
    Some((id.to_owned(), made_at.parse().ok()?, lines.map(Order::read).collect::<Option<_>>()?))
}

impl Desk {
    #[must_use]
    pub const fn new() -> Self {
        Self(Mutex::new(State { jobs: VecDeque::new(), seen: Vec::new() }))
    }

    /// Takes in a request. `is_ready` finds out whether anything can be done in this game at all.
    pub fn ask(&self, contents: &[u8], now_ms: u64, is_ready: impl FnOnce() -> bool) {
        let Some((id, made_at, waiting)) = read(contents) else { return };
        let mut state = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        if state.seen.contains(&id) {
            return;
        }
        state.seen.push(id.clone());
        let is_fresh = now_ms.abs_diff(made_at) < FRESH_MS;
        let problem = if is_fresh { (!is_ready()).then_some("unsupported") } else { Some("late") };
        state.jobs.push_back(Job { id, waiting, done: Vec::new(), since: Instant::now(), turns: 0, problem });
    }

    /// Carries out one order. The game calls this for every picture it draws, so it never waits for the other thread.
    /// `carry_out` also gets how many went before, and gives nothing if the player is in the way.
    pub fn take_turn(&self, carry_out: impl FnOnce(&Order, usize) -> Option<Outcome>) {
        let Ok(mut state) = self.0.try_lock() else { return };
        let Some(job) = state.jobs.front_mut().filter(|job| job.problem.is_none()) else { return };
        let Some(next) = job.waiting.front() else { return };
        job.turns += 1;
        if let Some(outcome) = carry_out(next, job.done.len()) {
            job.since = Instant::now();
            job.done.extend(job.waiting.pop_front().map(|done| (done, outcome)));
        }
    }

    /// The answer to the oldest request, once there is one. What hasn't been done by then never will be.
    pub fn answer(&self) -> Option<String> {
        let mut state = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let job = state.jobs.front()?;
        let is_over = job.waiting.is_empty() || job.since.elapsed() > WAIT;
        let result = job.problem.or_else(|| is_over.then_some(if job.waiting.is_empty() { "done" } else { "away" }))?;
        let job = state.jobs.pop_front()?;
        let count = |outcome| job.done.iter().filter(|(_, other)| *other == outcome).count();
        let [moved, shown, gone, refused] = [Outcome::Moved, Outcome::Shown, Outcome::Gone, Outcome::Refused].map(count);
        let counts = format!("{moved} moved, {shown} shown, {gone} gone, {refused} refused");
        note(&format!("orders: {result} in {} turns, {counts}", job.turns));
        let lines = job.done.iter().map(|(order, outcome)| order.describe(*outcome));
        Some(iter::once(format!("{} {result}", job.id)).chain(lines).collect::<Vec<_>>().join("\n"))
    }
}

impl Default for Desk {
    fn default() -> Self {
        Self::new()
    }
}
