//! Moves and shows cats in a house that is laid out like the game's.
#![cfg(windows)]

#[path = "../examples/support/house.rs"]
mod stand_in;

use mewgenics_manager::house::{Functions, House};
use mewgenics_manager::orders::{Order, Outcome};

fn build() -> House {
    let cats = [(51, "Attic"), (52, "Floor1_Large"), (53, ""), (54, "Elsewhere")];
    let [_, _, refresh, house_of, screen_of, take_in, panel_of, show] = stand_in::build(&cats);
    unsafe { House::new(Functions { refresh, house_of, screen_of, take_in, panel_of, show }, stand_in::clicks()) }
}

fn order(cat: u64, room: &str) -> Order {
    Order::Move { cat, room: room.to_owned() }
}

#[test]
fn moves_cats_to_just_above_the_floor() {
    let house = build();
    assert_eq!(house.carry_out(&order(51, "Floor1_Large"), 0), Some(Outcome::Moved));
    assert_eq!(house.carry_out(&order(52, "Attic"), 1), Some(Outcome::Moved));
    let cats = stand_in::cats();
    let (id, room, [left, up]) = &cats[0];
    assert_eq!((*id, room.as_str()), (51, "Floor1_Large"));
    assert!((left - 5.4).abs() < 0.01 && (up - 2.8).abs() < 0.01, "{left} {up}");
    // Its roof is lower, so the cat had to be let go closer to the floor. The attic also starts elsewhere.
    let (id, room, [left, up]) = &cats[1];
    assert_eq!((*id, room.as_str()), (52, "Attic"));
    assert!((3.0..16.0).contains(left) && (up - 10.0).abs() < 0.01, "{left} {up}");
}

#[test]
fn leaves_everything_else_alone() {
    let house = build();
    let before = stand_in::cats();
    assert_eq!(house.carry_out(&order(51, "Attic"), 0), Some(Outcome::Moved), "is there already");
    assert_eq!(house.carry_out(&order(53, "Attic"), 0), Some(Outcome::Gone), "is outside");
    assert_eq!(house.carry_out(&order(99, "Attic"), 0), Some(Outcome::Gone), "doesn't exist");
    assert_eq!(house.carry_out(&order(51, "Cellar"), 0), Some(Outcome::Gone), "no such room");
    assert_eq!(house.carry_out(&order(54, "Attic"), 0), Some(Outcome::Refused), "isn't in a room to live in");
    assert_eq!(house.carry_out(&order(51, "Elsewhere"), 0), Some(Outcome::Refused), "isn't a room to live in");
    assert_eq!(stand_in::cats(), before);
}

#[test]
fn waits_for_the_player() {
    let house = build();
    let before = stand_in::cats();
    stand_in::hold(true);
    assert_eq!(house.carry_out(&order(51, "Floor1_Large"), 0), None);
    stand_in::hold(false);
    stand_in::cover(true);
    assert_eq!(house.carry_out(&order(51, "Floor1_Large"), 0), None);
    assert_eq!(stand_in::cats(), before);
    stand_in::cover(false);
    assert_eq!(house.carry_out(&order(51, "Floor1_Large"), 0), Some(Outcome::Moved));
}

#[test]
fn shows_any_cat_that_is_there() {
    let house = build();
    let before = stand_in::cats();
    assert_eq!(house.carry_out(&Order::Show { cat: 99 }, 0), Some(Outcome::Gone), "doesn't exist");
    assert_eq!(stand_in::shown(), None);
    for cat in [52, 53, 52] {
        assert_eq!(house.carry_out(&Order::Show { cat }, 0), Some(Outcome::Shown));
        assert_eq!(stand_in::shown().map(|id| id as u64), Some(cat));
    }
    stand_in::hold(true);
    assert_eq!(house.carry_out(&Order::Show { cat: 51 }, 0), None, "the player holds a cat");
    assert_eq!(stand_in::cats(), before);
}
