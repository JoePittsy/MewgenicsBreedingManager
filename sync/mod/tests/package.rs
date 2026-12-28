//! The files beside the DLL, which mod managers and the game read.

#[test]
fn tells_mod_managers_the_right_version() {
    let description = include_str!("../package/description.json");
    let version = format!("\"version\": \"{}\"", env!("CARGO_PKG_VERSION"));
    assert!(description.contains(&version), "description.json should have {version}");
}
