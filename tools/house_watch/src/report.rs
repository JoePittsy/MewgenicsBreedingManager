//! Writes everything down in one zip file, to be read somewhere else.

use std::fmt::Write as _;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use zip::ZipWriter;
use zip::write::SimpleFileOptions;

use crate::classes::Classes;
use crate::code::{Code, collect, texts};
use crate::hits::Hit;
use crate::objects::Object;
use crate::traps::Traps;

/// What the memory looked like after each drag.
pub type Snapshots = Vec<(u8, Vec<Object>)>;

fn hex(bytes: &[u8]) -> String {
    bytes.iter().fold(String::with_capacity(bytes.len() * 2), |mut text, byte| {
        let _ = write!(text, "{byte:02x}");
        text
    })
}

/// One line for each breakpoint that went off, in order. Addresses in the game count from its start.
fn describe_hits(traps: &Traps, hits: &[Hit]) -> String {
    let mut text = "step time thread function caller | arguments | decimals | what the first four point at\n".to_owned();
    for hit in hits {
        let caller = if traps.image.contains(hit.caller) { hit.caller - traps.image.base } else { 0 };
        let _ = write!(text, "{} {} {} {:x} {caller:x} |", hit.step, hit.time, hit.thread, hit.function);
        hit.arguments.iter().for_each(|argument| _ = write!(text, " {argument:x}"));
        text.push_str(" |");
        hit.decimals.iter().for_each(|decimal| _ = write!(text, " {decimal:e}"));
        text.push_str(" |");
        hit.glimpses.iter().for_each(|glimpse| _ = write!(text, " {}", hex(glimpse)));
        text.push('\n');
    }
    text
}

fn describe_classes(classes: &Classes) -> String {
    classes.0.iter().fold(String::new(), |mut text, (table, class)| {
        let _ = write!(text, "{table:x} {}", class.name.replace(' ', "_"));
        class.functions.iter().for_each(|function| _ = write!(text, " {function:x}"));
        text.push('\n');
        text
    })
}

fn describe_code(code: &Code) -> String {
    code.iter().fold(String::new(), |mut text, (start, bytes)| {
        let _ = writeln!(text, "{start:x} {}", hex(bytes));
        text
    })
}

/// For each object its address, the table of its class, how many bytes follow, and those bytes, still inverted.
fn pack_objects(objects: &[Object]) -> Vec<u8> {
    let mut packed = Vec::new();
    for object in objects {
        packed.extend(object.address.to_le_bytes());
        packed.extend(object.table.to_le_bytes());
        packed.extend(object.inverted.len().to_le_bytes());
        packed.extend(&object.inverted);
    }
    packed
}

/// # Errors
/// If the file can't be written.
pub fn write(folder: &Path, traps: &Traps, classes: &Classes, snapshots: &Snapshots) -> io::Result<PathBuf> {
    fs::create_dir_all(folder)?;
    let path = folder.join("house-watch.zip");
    let mut zip = ZipWriter::new(File::create(&path)?);
    let mut add = |name: String, contents: &[u8]| {
        zip.start_file(name, SimpleFileOptions::default())?;
        zip.write_all(contents)
    };
    let (hits, image) = (traps.hits.list(), &traps.image);
    let code = collect(image, hits);
    let counts: Vec<_> = (0..=4).map(|step| traps.count(step)).collect();
    let about = format!(
        "built {:x}\nbase {:x}\nfunctions {}\nper step {counts:?}\nhits {}\n",
        image.built,
        image.base,
        traps.all.len(),
        hits.len()
    );
    add("about.txt".to_owned(), about.as_bytes())?;
    add("hits.txt".to_owned(), describe_hits(traps, hits).as_bytes())?;
    add("classes.txt".to_owned(), describe_classes(classes).as_bytes())?;
    add("code.txt".to_owned(), describe_code(&code).as_bytes())?;
    let texts = texts(image, &code).iter().fold(String::new(), |all, (place, text)| all + &format!("{place:x} {text}\n"));
    add("texts.txt".to_owned(), texts.as_bytes())?;
    for (step, objects) in snapshots {
        add(format!("objects-{step}.bin"), &pack_objects(objects))?;
    }
    zip.finish()?;
    Ok(path)
}
