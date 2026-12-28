use mewgenics_manager::orders::{Desk, Order, Outcome};

const NOW: u64 = 1_800_000_000_000;

fn ask(desk: &Desk, id: &str, made_at: u64, is_ready: bool) {
    desk.ask(format!("{id} {made_at}\n51 Attic\n52 Floor1_Large").as_bytes(), NOW, || is_ready);
}

#[test]
fn carries_out_one_order_at_a_time_and_then_answers() {
    let desk = Desk::new();
    ask(&desk, "a1", NOW - 5_000, true);
    assert_eq!(desk.answer(), None);
    desk.take_turn(|order, nth| {
        assert_eq!((order, nth), (&Order::Move { cat: 51, room: "Attic".to_owned() }, 0));
        Some(Outcome::Moved)
    });
    desk.take_turn(|_, _| None);
    assert_eq!(desk.answer(), None, "the player is in the way");
    desk.take_turn(|order, nth| {
        assert_eq!((order, nth), (&Order::Move { cat: 52, room: "Floor1_Large".to_owned() }, 1));
        Some(Outcome::Gone)
    });
    assert_eq!(desk.answer().as_deref(), Some("a1 done\n51 moved Attic\n52 gone Floor1_Large"));
    assert_eq!(desk.answer(), None);
}

#[test]
fn shows_a_cat_when_no_room_is_given() {
    let desk = Desk::new();
    desk.ask(format!("a1 {NOW}\n51").as_bytes(), NOW, || true);
    desk.take_turn(|order, _| {
        assert_eq!(order, &Order::Show { cat: 51 });
        Some(Outcome::Shown)
    });
    assert_eq!(desk.answer().as_deref(), Some("a1 done\n51 shown"));
}

#[test]
fn refuses_what_it_cannot_or_should_not_do() {
    let desk = Desk::new();
    ask(&desk, "a1", NOW, false);
    ask(&desk, "a2", NOW - 11 * 60_000, true);
    ask(&desk, "a3", NOW + 11 * 60_000, true);
    desk.ask(b"nonsense", NOW, || true);
    desk.ask(b"a4 1800000000000\nfifty Attic", NOW, || true);
    desk.take_turn(|_, _| panic!("nothing to do"));
    let answers: Vec<_> = std::iter::from_fn(|| desk.answer()).collect();
    assert_eq!(answers, ["a1 unsupported", "a2 late", "a3 late"]);
}

#[test]
fn says_that_it_is_there_without_looking_at_the_game() {
    let desk = Desk::new();
    desk.ask(b"a1 0", NOW, || panic!("nobody asked for anything"));
    assert_eq!(desk.answer().as_deref(), Some("a1 late"));
}

#[test]
fn does_the_same_request_only_once() {
    let desk = Desk::new();
    ask(&desk, "a1", NOW, true);
    ask(&desk, "a1", NOW, true);
    for _ in 0..2 {
        desk.take_turn(|_, _| Some(Outcome::Moved));
    }
    assert!(desk.answer().is_some());
    desk.take_turn(|_, _| panic!("nothing left to do"));
    assert_eq!(desk.answer(), None);
}
