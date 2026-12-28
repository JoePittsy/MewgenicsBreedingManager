//! The website's encryption has to open what the mod locks, and the other way round.

use mewgenics_manager::room::Room;
use mewgenics_manager::seal::{Key, KeyPair, Kind, open, random, seal};
use serde_json::Value;

fn vectors() -> Value {
    serde_json::from_str(include_str!("../../test-vectors.json")).unwrap()
}

fn bytes(vectors: &Value, name: &str) -> Vec<u8> {
    let hex = vectors[name].as_str().unwrap();
    (0..hex.len()).step_by(2).map(|at| u8::from_str_radix(&hex[at..at + 2], 16).unwrap()).collect()
}

fn agreed_key(pin: &str) -> Key {
    let vectors = vectors();
    let ours = KeyPair::from_secret(&bytes(&vectors, "pcSecret").try_into().unwrap()).unwrap();
    assert_eq!(ours.public().to_vec(), bytes(&vectors, "pcPublic"));
    ours.agree(&bytes(&vectors, "devicePublic"), pin).unwrap()
}

#[test]
fn agrees_on_the_same_key_as_the_website() {
    assert_eq!(agreed_key("048213").to_vec(), bytes(&vectors(), "key"));
    assert_ne!(agreed_key("048214").to_vec(), bytes(&vectors(), "key"));
}

#[test]
fn opens_what_the_website_locked() {
    let vectors = vectors();
    let room = open(&agreed_key("048213"), Kind::Room, &bytes(&vectors, "sealedRoom")).unwrap();
    assert_eq!(room, bytes(&vectors, "room"));
    let packed = open(&Room::from_bytes(&room).unwrap().key, Kind::Save, &bytes(&vectors, "sealedSave")).unwrap();
    let name = vectors["save"]["name"].as_str().unwrap().as_bytes();
    assert_eq!(packed[..8], vectors["save"]["savedAt"].as_u64().unwrap().to_le_bytes());
    assert_eq!(packed[10..10 + name.len()], *name);
}

#[test]
fn refuses_anything_that_was_changed() {
    let key = random();
    let sealed = seal(&key, Kind::Save, b"cats");
    assert_eq!(open(&key, Kind::Save, &sealed).unwrap(), b"cats");
    assert_eq!(open(&key, Kind::Room, &sealed), None);
    assert_eq!(open(&random(), Kind::Save, &sealed), None);
    for at in 0..sealed.len() {
        let mut changed = sealed.clone();
        changed[at] ^= 1;
        assert_eq!(open(&key, Kind::Save, &changed), None);
        assert_eq!(open(&key, Kind::Save, &sealed[..at]), None);
    }
}

#[test]
fn refuses_a_device_that_sends_nonsense() {
    assert_eq!(KeyPair::new().agree(&[4; 65], "123456"), None);
    assert_eq!(KeyPair::new().agree(&[], "123456"), None);
}
