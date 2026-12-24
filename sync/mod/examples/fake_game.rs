//! Stands in for the game in tests: opens a window, loads the DLL and presses keys and buttons when told to.
//!
//! `fake_game <dll> <cats>` prints the text of the mod's window whenever it changes, and after `House: ` where the cats are.
//! Cats are given and printed as `51 Attic, 52 Floor1_Large`, with ` | showing 51` for the cat whose stats are open.
//! It takes `key`, `pair`, `unpair`, `yes`, `leave` to close the house, `return` to open it again, and `quit`.

#[cfg(windows)]
#[path = "support/house.rs"]
mod house;

#[cfg(windows)]
mod game {
    use std::io::stdin;
    use std::ptr::{null, null_mut};
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::thread::{sleep, spawn};
    use std::time::Duration;

    use windows_sys::Win32::Foundation::{HWND, LPARAM};
    use windows_sys::Win32::System::LibraryLoader::LoadLibraryW;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{KEYEVENTF_KEYUP, VK_F9, keybd_event};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DispatchMessageW, FindWindowExW, FindWindowW, GetDlgItem, GetMessageW, GetWindowTextW, IDYES,
        IsWindowVisible, MSG, PostMessageW, SetForegroundWindow, SetTimer, WM_COMMAND, WM_TIMER, WS_OVERLAPPEDWINDOW, WS_VISIBLE,
    };

    use crate::house;

    const DRAW_EVERY_MS: u32 = 16;

    static IS_HOUSE_OPEN: AtomicBool = AtomicBool::new(true);

    fn wide(text: &str) -> Vec<u16> {
        text.encode_utf16().chain([0]).collect()
    }

    fn text_of(window: HWND) -> String {
        let mut text = [0; 200];
        let length = unsafe { GetWindowTextW(window, text.as_mut_ptr(), 200) };
        String::from_utf16_lossy(&text[..usize::try_from(length).unwrap_or(0)])
    }

    fn mod_window() -> HWND {
        unsafe { FindWindowW(wide("MewgenicsLiveSync").as_ptr(), null()) }
    }

    /// Clicks "Yes" in the box that asks whether to unpair every device, once it is there.
    fn say_yes() {
        let (class, title) = (wide("#32770"), wide("Mewgenics Breeding Manager"));
        for _ in 0..100 {
            let question = unsafe { FindWindowW(class.as_ptr(), title.as_ptr()) };
            let yes = unsafe { GetDlgItem(question, IDYES) };
            if !yes.is_null() {
                unsafe { PostMessageW(question, WM_COMMAND, 6, yes as LPARAM) };
                return;
            }
            sleep(Duration::from_millis(50));
        }
        eprintln!("nobody asked");
    }

    fn describe(window: HWND) -> String {
        if unsafe { IsWindowVisible(window) } == 0 {
            return "closed".to_owned();
        }
        let mut parts = Vec::new();
        let mut child = null_mut();
        loop {
            child = unsafe { FindWindowExW(window, child, null(), null()) };
            if child.is_null() {
                return parts.join(" | ").replace('\n', " ");
            }
            parts.push(text_of(child));
        }
    }

    fn press_key() {
        unsafe { keybd_event(VK_F9.to_le_bytes()[0], 0, 0, 0) };
        sleep(Duration::from_millis(200));
        unsafe { keybd_event(VK_F9.to_le_bytes()[0], 0, KEYEVENTF_KEYUP, 0) };
    }

    fn obey() {
        for line in stdin().lines().map_while(Result::ok) {
            match line.trim() {
                "key" => press_key(),
                "pair" => _ = unsafe { PostMessageW(mod_window(), WM_COMMAND, 1, 0) },
                "yes" => say_yes(),
                "leave" => IS_HOUSE_OPEN.store(false, Ordering::Relaxed),
                "return" => IS_HOUSE_OPEN.store(true, Ordering::Relaxed),
                "unpair" => _ = unsafe { PostMessageW(mod_window(), WM_COMMAND, 2, 0) },
                _ => break,
            }
        }
        std::process::exit(0);
    }

    fn watch() {
        let mut last = String::new();
        loop {
            let now = describe(mod_window());
            if now != last {
                println!("{now}");
                last = now;
            }
            sleep(Duration::from_millis(50));
        }
    }

    fn describe_house() -> String {
        let cats: Vec<_> = house::cats().iter().map(|(id, room, _)| format!("{id} {room}")).collect();
        let shown = house::shown().map_or_else(String::new, |id| format!(" | showing {id}"));
        cats.join(", ") + &shown
    }

    pub fn run() {
        let cats = std::env::args().nth(2).expect("the cats");
        let cats: Vec<_> = cats.split(", ").filter_map(|cat| cat.split_once(' ')).collect();
        let cats: Vec<_> = cats.iter().map(|(id, room)| (id.parse().expect("a number"), *room)).collect();
        let addresses = house::build(&cats).map(|address| address.to_string()).join(",");
        // Nothing else runs yet that could be reading it.
        unsafe { std::env::set_var("MEWGENICS_SYNC_HOUSE", addresses) };
        let dll = std::env::args().nth(1).expect("the path of the DLL");
        let (class, title) = (wide("STATIC"), wide("Fake Mewgenics"));
        let style = WS_OVERLAPPEDWINDOW | WS_VISIBLE;
        let window = unsafe {
            CreateWindowExW(0, class.as_ptr(), title.as_ptr(), style, 0, 0, 900, 600, null_mut(), null_mut(), null_mut(), null())
        };
        unsafe { SetForegroundWindow(window) };
        assert!(!unsafe { LoadLibraryW(wide(&dll).as_ptr()) }.is_null(), "the DLL didn't load");
        spawn(obey);
        spawn(watch);
        unsafe { SetTimer(window, 1, DRAW_EVERY_MS, None) };
        let mut last = String::new();
        let mut message = MSG::default();
        while unsafe { GetMessageW(&raw mut message, null_mut(), 0, 0) } > 0 {
            if message.message == WM_TIMER && message.hwnd == window && IS_HOUSE_OPEN.load(Ordering::Relaxed) {
                house::draw();
                let now = describe_house();
                if now != last {
                    println!("House: {now}");
                    last = now;
                }
            }
            unsafe { DispatchMessageW(&raw const message) };
        }
    }
}

fn main() {
    #[cfg(windows)]
    game::run();
}
