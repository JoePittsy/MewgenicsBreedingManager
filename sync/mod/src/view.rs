//! The words in the window.

use crate::app::{Following, Pairing, Snapshot};
use crate::pairing::Problem;

const SITE: &str = "joepittsy.github.io/MewgenicsBreedingManager";

#[derive(PartialEq, Eq, Debug)]
pub struct View {
    pub headline: String,
    pub detail: String,
    /// The button that asks for a PIN.
    pub pair: &'static str,
    pub can_unpair: bool,
}

fn describe_problem(problem: Problem) -> &'static str {
    match problem {
        Problem::NoConnection => "No connection",
        Problem::RanOut => "The PIN ran out",
        Problem::WentWrong => "That didn't work",
    }
}

/// Splits a PIN in two, so it is easier to copy.
fn spaced(pin: &str) -> String {
    let (start, end) = pin.split_at(pin.len() / 2);
    format!("{start} {end}")
}

fn describe_following(following: Following) -> (&'static str, &'static str) {
    match following {
        Following::Live => ("Live", "Your devices get every save"),
        Following::Offline => ("Offline", "Trying to connect"),
        Following::TooBig => ("Too many cats", "This save is too big to send"),
    }
}

impl From<&Snapshot> for View {
    fn from(Snapshot { is_paired, pairing, following }: &Snapshot) -> Self {
        let (headline, detail) = match pairing {
            Pairing::Connecting => ("Connecting".to_owned(), String::new()),
            Pairing::Pin(pin) => (spaced(pin), format!("Type this PIN within 5 minutes on\n{SITE}")),
            Pairing::Done => ("Paired".to_owned(), "Your cats update every time the game saves".to_owned()),
            Pairing::Failed(problem) => (describe_problem(*problem).to_owned(), String::new()),
            Pairing::Idle if *is_paired => {
                let (headline, detail) = describe_following(*following);
                (headline.to_owned(), detail.to_owned())
            }
            Pairing::Idle => ("Not paired".to_owned(), String::new()),
        };
        let pair = match pairing {
            Pairing::Pin(_) => "New PIN",
            _ if *is_paired => "Pair another",
            _ => "Get a PIN",
        };
        Self { headline, detail, pair, can_unpair: *is_paired }
    }
}
