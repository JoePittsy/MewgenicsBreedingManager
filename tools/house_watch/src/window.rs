//! The strip of text on top of the game. It never takes the keyboard or the mouse away from it.

use std::cell::{Cell, RefCell};
use std::mem::zeroed;
use std::ptr::{null, null_mut};

use windows_sys::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows_sys::Win32::Graphics::Gdi::{
    BeginPaint, CreateFontW, CreateSolidBrush, DT_CENTER, DT_WORDBREAK, DrawTextW, EndPaint, HFONT, InvalidateRect, PAINTSTRUCT,
    SelectObject, SetBkMode, SetTextColor, TRANSPARENT, UpdateWindow,
};
use windows_sys::Win32::UI::HiDpi::GetDpiForSystem;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_F8};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DispatchMessageW, GetClientRect, GetForegroundWindow, GetMessageW, GetWindowTextW,
    GetWindowThreadProcessId, MSG, RegisterClassW, SW_SHOWNOACTIVATE, SetTimer, SetWindowTextW, ShowWindow, WM_PAINT, WM_TIMER,
    WNDCLASSW, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_EX_TRANSPARENT, WS_POPUP,
};

use crate::steps::Steps;

const LOOK_EVERY_MS: u32 = 50;
/// The website's colours, as Windows writes them: blue, green, red.
const BACKGROUND: u32 = 0x0022_191d;
const TEXT: u32 = 0x00e6_f1f7;
const WIDTH: i32 = 520;
const HEIGHT: i32 = 112;
const MARGIN: i32 = 12;
const LETTERS: i32 = 21;

thread_local! {
    static STEPS: RefCell<Steps> = RefCell::default();
    static IS_KEY_DOWN: Cell<bool> = const { Cell::new(false) };
    static FONT: HFONT = unsafe { CreateFontW(-scaled(LETTERS), 0, 0, 0, 600, 0, 0, 0, 0, 0, 0, 0, 0, wide("Segoe UI").as_ptr()) };
}

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain([0]).collect()
}

/// Sizes are for a screen at 100%.
fn scaled(size: i32) -> i32 {
    size * i32::try_from(unsafe { GetDpiForSystem() }).unwrap_or(96) / 96
}

fn is_game_in_front() -> bool {
    let mut process = 0;
    unsafe { GetWindowThreadProcessId(GetForegroundWindow(), &raw mut process) };
    process == std::process::id()
}

fn show(window: HWND, text: &str) {
    unsafe {
        SetWindowTextW(window, wide(text).as_ptr());
        InvalidateRect(window, null(), 1);
        UpdateWindow(window);
    }
}

fn check_key(window: HWND) {
    let is_down = unsafe { GetAsyncKeyState(i32::from(VK_F8)) } < 0;
    if !IS_KEY_DOWN.replace(is_down) && is_down && is_game_in_front() {
        show(window, "One moment");
        STEPS.with_borrow_mut(|steps| {
            steps.next();
            show(window, &steps.text());
        });
    }
}

fn paint(window: HWND) {
    let mut text = [0; 200];
    unsafe {
        let mut area: RECT = zeroed();
        let mut paint: PAINTSTRUCT = zeroed();
        let canvas = BeginPaint(window, &raw mut paint);
        SelectObject(canvas, FONT.with(|font| *font));
        SetTextColor(canvas, TEXT);
        SetBkMode(canvas, TRANSPARENT.cast_signed());
        GetClientRect(window, &raw mut area);
        area.top = scaled(MARGIN);
        let length = GetWindowTextW(window, text.as_mut_ptr(), 200);
        DrawTextW(canvas, text.as_ptr(), length, &raw mut area, DT_CENTER | DT_WORDBREAK);
        EndPaint(window, &raw const paint);
    }
}

unsafe extern "system" fn handle(window: HWND, message: u32, wide_part: WPARAM, long_part: LPARAM) -> LRESULT {
    match message {
        WM_TIMER => check_key(window),
        WM_PAINT => paint(window),
        _ => return unsafe { DefWindowProcW(window, message, wide_part, long_part) },
    }
    0
}

/// Runs the strip for as long as the game does.
pub fn run(module: HINSTANCE) {
    let name = wide("MewgenicsHouseWatch");
    let extra = WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT;
    unsafe {
        let class = WNDCLASSW {
            lpfnWndProc: Some(handle),
            hInstance: module,
            hbrBackground: CreateSolidBrush(BACKGROUND),
            lpszClassName: name.as_ptr(),
            ..zeroed()
        };
        RegisterClassW(&raw const class);
        let (left, top, width, height) = (scaled(MARGIN), scaled(MARGIN), scaled(WIDTH), scaled(HEIGHT));
        let (class, title) = (name.as_ptr(), null());
        let window =
            CreateWindowExW(extra, class, title, WS_POPUP, left, top, width, height, null_mut(), null_mut(), module, null());
        show(window, &STEPS.with_borrow(Steps::text));
        ShowWindow(window, SW_SHOWNOACTIVATE);
        SetTimer(window, 1, LOOK_EVERY_MS, None);
        let mut message: MSG = zeroed();
        while GetMessageW(&raw mut message, null_mut(), 0, 0) > 0 {
            DispatchMessageW(&raw const message);
        }
    }
}
