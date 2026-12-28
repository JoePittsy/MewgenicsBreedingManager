//! The text and buttons in the window, and where they go.

use std::ptr::{null, null_mut};

use windows_sys::Win32::Foundation::{HINSTANCE, HWND, RECT};
use windows_sys::Win32::Graphics::Gdi::{
    CLEARTYPE_QUALITY, CLIP_DEFAULT_PRECIS, CreateFontW, DEFAULT_CHARSET, FW_BOLD, FW_NORMAL, HFONT, OUT_DEFAULT_PRECIS,
};
use windows_sys::Win32::System::SystemServices::SS_CENTER;
use windows_sys::Win32::UI::HiDpi::GetDpiForSystem;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    AdjustWindowRectEx, CreateWindowExW, GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN, SendMessageW, WM_SETFONT, WS_CHILD,
    WS_TABSTOP, WS_VISIBLE,
};

/// The numbers of the buttons in the messages that they send.
pub const PAIR: usize = 1;
pub const UNPAIR: usize = 2;

const WIDTH: i32 = 380;
const HEIGHT: i32 = 180;

/// Text as Windows wants it.
pub fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain([0]).collect()
}

/// Makes sizes fit the screen's own scale.
fn scaled(size: i32) -> i32 {
    let dpi = unsafe { GetDpiForSystem() }.max(96);
    size * i32::try_from(dpi).unwrap_or(96) / 96
}

pub struct Size {
    pub left: i32,
    pub top: i32,
    pub width: i32,
    pub height: i32,
}

impl Size {
    /// In the middle of the screen, with room for the frame.
    pub fn of_window(style: u32, extra: u32) -> Self {
        let mut frame = RECT { left: 0, top: 0, right: scaled(WIDTH), bottom: scaled(HEIGHT) };
        unsafe { AdjustWindowRectEx(&raw mut frame, style, 0, extra) };
        let (width, height) = (frame.right - frame.left, frame.bottom - frame.top);
        let (screen_width, screen_height) = unsafe { (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN)) };
        Self { left: (screen_width - width) / 2, top: (screen_height - height) / 2, width, height }
    }
}

pub struct Controls {
    pub headline: HWND,
    pub detail: HWND,
    pub pair: HWND,
    pub unpair: HWND,
}

fn font(height: i32, weight: u32) -> HFONT {
    let weight = i32::try_from(weight).unwrap_or_default();
    let (charset, face) = (u32::from(DEFAULT_CHARSET), wide("Segoe UI"));
    let (out, clip, quality) = (u32::from(OUT_DEFAULT_PRECIS), u32::from(CLIP_DEFAULT_PRECIS), u32::from(CLEARTYPE_QUALITY));
    unsafe { CreateFontW(-scaled(height), 0, 0, 0, weight, 0, 0, 0, charset, out, clip, quality, 0, face.as_ptr()) }
}

/// Makes controls inside one window.
struct Maker {
    window: HWND,
    module: HINSTANCE,
}

impl Maker {
    fn make(&self, class: &str, style: u32, number: usize, place: [i32; 4], font: HFONT) -> HWND {
        let [left, top, width, height] = place.map(scaled);
        let class = wide(class);
        let style = style | WS_CHILD | WS_VISIBLE;
        unsafe {
            let control = CreateWindowExW(
                0,
                class.as_ptr(),
                null(),
                style,
                left,
                top,
                width,
                height,
                self.window,
                number as *mut _,
                self.module,
                null_mut(),
            );
            SendMessageW(control, WM_SETFONT, font as usize, 1);
            control
        }
    }
}

impl Controls {
    pub fn create(window: HWND, module: HINSTANCE) -> Self {
        let maker = Maker { window, module };
        let (big, normal) = (font(40, FW_BOLD), font(15, FW_NORMAL));
        let controls = Self {
            headline: maker.make("STATIC", SS_CENTER, 0, [10, 12, 360, 54], big),
            detail: maker.make("STATIC", SS_CENTER, 0, [10, 72, 360, 46], normal),
            pair: maker.make("BUTTON", WS_TABSTOP, PAIR, [66, 132, 120, 32], normal),
            unpair: maker.make("BUTTON", WS_TABSTOP, UNPAIR, [194, 132, 120, 32], normal),
        };
        let label = wide("Unpair all");
        unsafe { windows_sys::Win32::UI::WindowsAndMessaging::SetWindowTextW(controls.unpair, label.as_ptr()) };
        controls
    }
}
