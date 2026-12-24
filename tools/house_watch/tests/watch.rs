//! Goes through all the steps with the real DLL inside `fake_house`. Build both first, as `README.md` says.

#![cfg(windows)]

use std::collections::HashMap;
use std::env::{temp_dir, var};
use std::fs::{self, File};
use std::io::{BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use zip::ZipArchive;

fn read_report(path: &Path) -> HashMap<String, Vec<u8>> {
    let mut zip = ZipArchive::new(File::open(path).expect("the report")).expect("a zip file");
    let count = zip.len();
    let read = |at| {
        let (mut file, mut contents) = (zip.by_index(at).expect("a file"), Vec::new());
        file.read_to_end(&mut contents).expect("its contents");
        (file.name().expect("a name").into_owned(), contents)
    };
    (0..count).map(read).collect()
}

/// The hits of one step whose first argument points at an object with this id, as their other columns.
fn hits_on_cat(hits: &str, step: &str, id: u8) -> Vec<Vec<String>> {
    let columns = hits.lines().skip(1).map(|line| line.split_whitespace().map(str::to_owned).collect::<Vec<_>>());
    // After the arguments and the decimals comes the first glimpse, with the id in its second eight bytes.
    let is_on_cat = |hit: &Vec<String>| hit[0] == step && hit[20].get(16..32) == Some(&format!("{id:02x}00000000000000"));
    columns.filter(is_on_cat).collect()
}

#[test]
fn sees_which_function_moves_a_cat() {
    let built = PathBuf::from(var("HOUSE_WATCH_BUILT").unwrap_or("target/release".to_owned()));
    let home = temp_dir().join("house-watch-test");
    let _ = fs::remove_dir_all(&home);
    let mut game = Command::new(built.join("examples/fake_house.exe"))
        .arg(built.join("house_watch.dll"))
        .env("LOCALAPPDATA", &home)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .expect("the stand-in game");
    let mut keyboard = game.stdin.take().expect("its input");
    let mut screen = BufReader::new(game.stdout.take().expect("its output")).lines().map_while(Result::ok);
    let mut wait_for = |text: &str| assert!(screen.any(|line| line.contains(text)), "never said {text:?}");

    wait_for("Go to your house");
    for (told, answer) in
        [("", "1 of 4"), ("hover\n", "2 of 4"), ("drag 1 1\n", "3 of 4"), ("drag 2 1\n", "4 of 4"), ("drag 1 1\n", "Done")]
    {
        // Twice, so that one goes by without any breakpoints left.
        writeln!(keyboard, "{told}{told}key").expect("to be heard");
        wait_for(answer);
    }
    writeln!(keyboard, "quit").expect("to be heard");
    assert!(game.wait().expect("an end").success());

    let report = read_report(&home.join("Mewgenics Live Sync/house-watch.zip"));
    let text = |name: &str| String::from_utf8_lossy(&report[name]).into_owned();
    let hits = text("hits.txt");
    println!("{}", text("about.txt"));
    let (first, second) = (hits_on_cat(&hits, "2", 52), hits_on_cat(&hits, "3", 53));
    // The drag as a whole, picking the cat up, then putting it in the room with the place as the third argument.
    assert_eq!(first.len(), 3, "{first:?}");
    assert!(first[2][21].contains("466c6f6f72"), "not the room: {:?}", first[2]);
    assert_eq!(first[2][17], "7.5e0");
    assert_eq!(first.iter().map(|hit| &hit[3]).collect::<Vec<_>>(), second.iter().map(|hit| &hit[3]).collect::<Vec<_>>());
    let code = text("code.txt");
    assert!(first.iter().all(|hit| code.contains(&format!("\n{} ", hit[3]))), "their code is missing");
    assert!(text("classes.txt").contains(".?AVHouseCat@glaiel@@") && text("classes.txt").contains(".?AVHouseRoom@glaiel@@"));
    // All three cats, although nobody touched the first one during a drag, and hardly anything that isn't one.
    let objects: Vec<_> = report["objects-4.bin"].iter().map(|byte| !byte).collect();
    for id in 51_u64..54 {
        assert!(objects.windows(8).any(|bytes| bytes == id.to_le_bytes()), "cat {id} is missing");
    }
    assert!(objects.len() < 30_000, "found itself: {}", objects.len());
}
