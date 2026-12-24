//! The small window that shows the PIN. It is made of ordinary Windows controls, so screen readers can read it too.

use std::cell::{Cell, RefCell};
use std::ffi::c_void;
use std::mem::zeroed;
use std::ptr::null;
use std::sync::Arc;

use windows_sys::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::Graphics::Gdi::{CreateSolidBrush, HBRUSH, HDC, SetBkColor, SetTextColor};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{EnableWindow, GetAsyncKeyState, VK_F9};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DispatchMessageW, GetForegroundWindow, GetMessageW, GetWindowThreadProcessId, IDYES,
    IsWindowVisible, MB_ICONQUESTION, MB_YESNO, MSG, MessageBoxW, RegisterClassW, SW_HIDE, SW_SHOW, SetForegroundWindow,
    SetTimer, SetWindowTextW, ShowWindow, TranslateMessage, WM_CLOSE, WM_COMMAND, WM_CTLCOLORSTATIC, WM_TIMER, WNDCLASSW,
    WS_CAPTION, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_POPUP, WS_SYSMENU,
};

use crate::app::{App, Pairing, Snapshot};
use crate::controls::{Controls, PAIR, Size, UNPAIR, wide};
use crate::view::View;

const TITLE: &str = "Mewgenics Breeding Manager";
/// Opens and closes the window.
const HOTKEY: u16 = VK_F9;
const LOOK_EVERY_MS: u32 = 50;
/// The website's colours, as Windows writes them: blue, green, red.
const BACKGROUND: u32 = 0x0022_191d;
const TEXT: u32 = 0x00e6_f1f7;

struct Window {
    app: Arc<App>,
    handle: HWND,
    controls: Controls,
    background: HBRUSH,
    shown: RefCell<Option<Snapshot>>,
    is_key_down: Cell<bool>,
    /// The game's own window, to go back to afterwards.
    game: Cell<HWND>,
}

thread_local! {
    static WINDOW: Cell<Option<&'static Window>> = const { Cell::new(None) };
}

/// The window in front, if it belongs to the game.
fn game_in_front() -> Option<HWND> {
    let mut process = 0;
    let front = unsafe { GetForegroundWindow() };
    unsafe { GetWindowThreadProcessId(front, &raw mut process) };
    (process == std::process::id()).then_some(front)
}

impl Window {
    fn is_open(&self) -> bool {
        unsafe { IsWindowVisible(self.handle) != 0 }
    }

    fn open(&self, game: HWND) {
        self.game.set(game);
        if !self.app.snapshot().is_paired {
            self.app.start_pairing();
        }
        self.refresh();
        unsafe {
            ShowWindow(self.handle, SW_SHOW);
            SetForegroundWindow(self.handle);
        }
    }

    fn close(&self) {
        self.app.stop_pairing();
        unsafe {
            ShowWindow(self.handle, SW_HIDE);
            SetForegroundWindow(self.game.get());
        }
    }

    /// Looks at the key by itself, which leaves the game's own handling of keys alone.
    fn check_key(&self) {
        let is_down = unsafe { GetAsyncKeyState(i32::from(HOTKEY)) } < 0;
        if !self.is_key_down.replace(is_down) && is_down {
            match game_in_front() {
                Some(_) if self.is_open() => self.close(),
                Some(game) => self.open(game),
                None => {}
            }
        }
    }

    /// Shows what the mod is doing, if that has changed.
    fn refresh(&self) {
        let snapshot = self.app.snapshot();
        if self.shown.borrow().as_ref() == Some(&snapshot) {
            return;
        }
        let view = View::from(&snapshot);
        let Controls { headline, detail, pair, unpair } = self.controls;
        for (control, text) in [(headline, view.headline.as_str()), (detail, view.detail.as_str()), (pair, view.pair)] {
            unsafe { SetWindowTextW(control, wide(text).as_ptr()) };
        }
        unsafe {
            EnableWindow(pair, i32::from(snapshot.pairing != Pairing::Connecting));
            EnableWindow(unpair, i32::from(view.can_unpair));
        }
        self.shown.replace(Some(snapshot));
    }

    fn press(&self, button: usize) {
        match button {
            PAIR => self.app.start_pairing(),
            UNPAIR => {
                let question = wide("Unpair every device?");
                let answer =
                    unsafe { MessageBoxW(self.handle, question.as_ptr(), wide(TITLE).as_ptr(), MB_YESNO | MB_ICONQUESTION) };
                if answer == IDYES {
                    self.app.unpair();
                }
            }
            _ => {}
        }
    }

    fn color(&self, canvas: WPARAM) -> LRESULT {
        unsafe {
            SetTextColor(canvas as HDC, TEXT);
            SetBkColor(canvas as HDC, BACKGROUND);
        }
        self.background as LRESULT
    }
}

unsafe extern "system" fn handle(handle: HWND, message: u32, wide_part: WPARAM, long_part: LPARAM) -> LRESULT {
    let Some(window) = WINDOW.get() else { return unsafe { DefWindowProcW(handle, message, wide_part, long_part) } };
    match message {
        WM_TIMER => {
            window.check_key();
            if window.is_open() {
                window.refresh();
            }
        }
        WM_COMMAND => window.press(wide_part & 0xffff),
        WM_CTLCOLORSTATIC => return window.color(wide_part),
        WM_CLOSE => window.close(),
        _ => return unsafe { DefWindowProcW(handle, message, wide_part, long_part) },
    }
    0
}

fn create(module: HINSTANCE, background: HBRUSH) -> (HWND, Controls) {
    let class_name = wide("MewgenicsLiveSync");
    let class = WNDCLASSW {
        lpfnWndProc: Some(handle),
        hInstance: module,
        hbrBackground: background,
        lpszClassName: class_name.as_ptr(),
        ..unsafe { zeroed() }
    };
    let (style, extra) = (WS_POPUP | WS_CAPTION | WS_SYSMENU, WS_EX_TOPMOST | WS_EX_TOOLWINDOW);
    let Size { left, top, width, height } = Size::of_window(style, extra);
    let title = wide(TITLE);
    let (nothing, none) = (null::<c_void>(), std::ptr::null_mut());
    unsafe {
        RegisterClassW(&raw const class);
        let window = CreateWindowExW(
            extra,
            class_name.as_ptr(),
            title.as_ptr(),
            style,
            left,
            top,
            width,
            height,
            none,
            none,
            module,
            nothing,
        );
        (window, Controls::create(window, module))
    }
}

/// Runs the window for as long as the game does.
pub fn run(app: Arc<App>, module: HINSTANCE) {
    let background = unsafe { CreateSolidBrush(BACKGROUND) };
    let (handle, controls) = create(module, background);
    let window = Window {
        app,
        handle,
        controls,
        background,
        shown: RefCell::default(),
        is_key_down: Cell::new(false),
        game: Cell::new(std::ptr::null_mut()),
    };
    WINDOW.set(Some(Box::leak(Box::new(window))));
    unsafe {
        SetTimer(handle, 1, LOOK_EVERY_MS, None);
        let mut message: MSG = zeroed();
        while GetMessageW(&raw mut message, std::ptr::null_mut(), 0, 0) > 0 {
            TranslateMessage(&raw const message);
            DispatchMessageW(&raw const message);
        }
    }
}
