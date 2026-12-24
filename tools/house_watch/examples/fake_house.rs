//! Stands in for the game in tests: a house with cats, whose objects carry their class names like the real ones do.
//!
//! `fake_house <dll>` prints the text of the watcher's window whenever it changes. It takes `key`, `hover`,
//! `drag <cat> <room>` and `quit`.

#[cfg(windows)]
mod game {
    use std::cell::UnsafeCell;
    use std::hint::black_box;
    use std::io::stdin;
    use std::ptr::{null, null_mut};
    use std::thread::{sleep, spawn};
    use std::time::Duration;

    use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleW, LoadLibraryW};
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{KEYEVENTF_KEYUP, VK_F8, keybd_event};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DispatchMessageW, FindWindowW, GetMessageW, GetWindowTextW, MSG, PostMessageW, SetForegroundWindow,
        WM_APP, WS_OVERLAPPEDWINDOW, WS_VISIBLE,
    };

    /// What the game's compiler writes next to the functions of a class.
    #[repr(C)]
    struct ClassData {
        about: [u32; 6],
        name: [u8; 40],
        about_address: usize,
        functions: [usize; 3],
    }

    struct Shared(UnsafeCell<ClassData>);
    unsafe impl Sync for Shared {}

    const EMPTY: ClassData = ClassData { about: [0; 6], name: [0; 40], about_address: 0, functions: [0; 3] };
    static CAT: Shared = Shared(UnsafeCell::new(EMPTY));
    static ROOM: Shared = Shared(UnsafeCell::new(EMPTY));

    fn describe(class: &Shared, name: &[u8]) -> usize {
        let base = unsafe { GetModuleHandleW(null()) } as usize;
        let class = unsafe { &mut *class.0.get() };
        class.name[16..16 + name.len()].copy_from_slice(name);
        class.about[3] = u32::try_from(class.name.as_ptr() as usize - base).expect("near the start");
        class.about_address = class.about.as_ptr() as usize;
        class.functions[0] = hover as *const () as usize;
        class.functions.as_ptr() as usize
    }

    #[repr(C)]
    pub struct Room {
        class: usize,
        name: [u8; 16],
    }

    #[repr(C)]
    pub struct Cat {
        class: usize,
        id: u64,
        room: *const Room,
        place: [f64; 2],
    }

    #[inline(never)]
    extern "C" fn hover(cat: &Cat) -> u64 {
        black_box(cat.id)
    }

    #[inline(never)]
    extern "C" fn pick_up(cat: &mut Cat) {
        cat.place[1] = black_box(20.0);
    }

    #[inline(never)]
    extern "C" fn put_in_room(cat: &mut Cat, room: &Room, x: f64) {
        cat.room = black_box(room);
        cat.place = black_box([x, 1.0]);
    }

    #[inline(never)]
    fn drag(cat: &mut Cat, room: &Room) {
        pick_up(cat);
        put_in_room(cat, room, black_box(7.5));
    }

    fn wide(text: &str) -> Vec<u16> {
        text.encode_utf16().chain([0]).collect()
    }

    /// Holds the key as long as a person would, and leaves as much time before it.
    fn press_key() {
        sleep(Duration::from_millis(150));
        unsafe { keybd_event(VK_F8.to_le_bytes()[0], 0, 0, 0) };
        sleep(Duration::from_millis(150));
        unsafe { keybd_event(VK_F8.to_le_bytes()[0], 0, KEYEVENTF_KEYUP, 0) };
    }

    fn obey(window: usize) {
        for line in stdin().lines().map_while(Result::ok) {
            let words: Vec<_> = line.split_whitespace().collect();
            let number = |at: usize| words.get(at).and_then(|word| word.parse::<usize>().ok()).unwrap_or(0);
            let tell = |message, cat, room| unsafe { PostMessageW(window as _, message, cat, room) };
            match words.first() {
                Some(&"key") => press_key(),
                Some(&"hover") => _ = tell(WM_APP, 0, 0),
                Some(&"drag") => _ = tell(WM_APP + 1, number(1), number(2).cast_signed()),
                _ => break,
            }
        }
        std::process::exit(0);
    }

    fn watch() {
        let mut last = String::new();
        loop {
            let mut text = [0; 200];
            let length =
                unsafe { GetWindowTextW(FindWindowW(wide("MewgenicsHouseWatch").as_ptr(), null()), text.as_mut_ptr(), 200) };
            let now = String::from_utf16_lossy(&text[..usize::try_from(length).unwrap_or(0)]).replace('\n', " | ");
            if now != last {
                println!("{now}");
                last = now;
            }
            sleep(Duration::from_millis(50));
        }
    }

    pub fn run() {
        let (cat, room) = (describe(&CAT, b".?AVHouseCat@glaiel@@"), describe(&ROOM, b".?AVHouseRoom@glaiel@@"));
        let rooms: Vec<_> = [b"Attic", b"Floor"]
            .map(|text| {
                let mut name = [0; 16];
                name[..5].copy_from_slice(text);
                Box::new(Room { class: room, name })
            })
            .into();
        let mut cats: Vec<_> =
            (51..54).map(|id| Box::new(Cat { class: cat, id, room: &raw const *rooms[0], place: [2.5, 1.0] })).collect();

        let dll = std::env::args().nth(1).expect("the path of the DLL");
        let (class, title) = (wide("STATIC"), wide("Fake Mewgenics"));
        let style = WS_OVERLAPPEDWINDOW | WS_VISIBLE;
        let window = unsafe {
            CreateWindowExW(0, class.as_ptr(), title.as_ptr(), style, 0, 0, 900, 600, null_mut(), null_mut(), null_mut(), null())
        };
        unsafe { SetForegroundWindow(window) };
        assert!(!unsafe { LoadLibraryW(wide(&dll).as_ptr()) }.is_null(), "the DLL didn't load");
        let handle = window as usize;
        spawn(move || obey(handle));
        spawn(watch);
        let mut message = MSG::default();
        while unsafe { GetMessageW(&raw mut message, null_mut(), 0, 0) } > 0 {
            match message.message {
                WM_APP => _ = hover(&cats[0]),
                WM_APP_DRAG => drag(&mut cats[message.wParam], &rooms[message.lParam.cast_unsigned()]),
                _ => _ = unsafe { DispatchMessageW(&raw const message) },
            }
        }
    }

    const WM_APP_DRAG: u32 = WM_APP + 1;
}

fn main() {
    #[cfg(windows)]
    game::run();
}
