//! Requests from paired devices to move cats. The connection's thread takes them in, and the game's own thread carries them
//! out. `sync/README.md` describes both messages.

use std::collections::VecDeque;
use std::fmt::Write as _;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use crate::log::note;

/// How long to wait for a turn, in which the player can put a cat down or close a menu.
const WAIT: Duration = Duration::from_secs(4);
/// Older requests are refused, so that nobody can store one and send it again later.
const FRESH_MS: u64 = 10 * 60_000;

#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Move {
    pub cat: u64,
    /// As the save calls it.
    pub room: String,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Outcome {
    Moved,
    /// The cat isn't in any room, or there is no such room.
    Gone,
    /// The game didn't want the cat there.
    Refused,
}

impl Outcome {
    fn name(self) -> &'static str {
        match self {
            Self::Moved => "moved",
            Self::Gone => "gone",
            Self::Refused => "refused",
        }
    }
}

struct Job {
    id: String,
    waiting: VecDeque<Move>,
    done: Vec<(Move, Outcome)>,
    /// When it was asked, or had its last turn.
    since: Instant,
    /// How often the game offered a turn.
    turns: u32,
    /// Why nothing will be moved at all.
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
fn read(contents: &[u8]) -> Option<(String, u64, VecDeque<Move>)> {
    let mut lines = str::from_utf8(contents).ok()?.lines();
    let (id, made_at) = lines.next()?.split_once(' ')?;
    let moves = lines.map(|line| {
        let (cat, room) = line.split_once(' ')?;
        Some(Move { cat: cat.parse().ok()?, room: room.to_owned() })
    });
    Some((id.to_owned(), made_at.parse().ok()?, moves.collect::<Option<_>>()?))
}

impl Desk {
    #[must_use]
    pub const fn new() -> Self {
        Self(Mutex::new(State { jobs: VecDeque::new(), seen: Vec::new() }))
    }

    /// Takes in a request. `is_ready` finds out whether cats can be moved in this game at all.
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

    /// Carries out one move. The game calls this for every picture it draws, so it never waits for the other thread.
    /// `carry_out` also gets how many cats went before, and gives nothing if the player is in the way.
    pub fn take_turn(&self, carry_out: impl FnOnce(&Move, usize) -> Option<Outcome>) {
        let Ok(mut state) = self.0.try_lock() else { return };
        let Some(job) = state.jobs.front_mut().filter(|job| job.problem.is_none()) else { return };
        let Some(next) = job.waiting.front() else { return };
        job.turns += 1;
        if let Some(outcome) = carry_out(next, job.done.len()) {
            job.since = Instant::now();
            job.done.extend(job.waiting.pop_front().map(|done| (done, outcome)));
        }
    }

    /// The answer to the oldest request, once there is one. What hasn't been moved by then never will be.
    pub fn answer(&self) -> Option<String> {
        let mut state = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let job = state.jobs.front()?;
        let is_over = job.waiting.is_empty() || job.since.elapsed() > WAIT;
        let result = job.problem.or_else(|| is_over.then_some(if job.waiting.is_empty() { "done" } else { "away" }))?;
        let job = state.jobs.pop_front()?;
        let count = |outcome| job.done.iter().filter(|(_, other)| *other == outcome).count();
        let [moved, gone, refused] = [Outcome::Moved, Outcome::Gone, Outcome::Refused].map(count);
        note(&format!("moving cats: {result} in {} turns, {moved} moved, {gone} gone, {refused} refused", job.turns));
        Some(job.done.iter().fold(format!("{} {result}", job.id), |mut text, (Move { cat, room }, outcome)| {
            let _ = write!(text, "\n{cat} {} {room}", outcome.name());
            text
        }))
    }
}

impl Default for Desk {
    fn default() -> Self {
        Self::new()
    }
}
