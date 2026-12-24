//! What was going on each time a breakpoint went off. Written while the game waits, so without asking for memory.

use std::cell::UnsafeCell;
use std::ops::Range;
use std::slice;
use std::sync::atomic::{AtomicUsize, Ordering};

use windows_sys::Win32::System::Diagnostics::Debug::CONTEXT;
use windows_sys::Win32::System::SystemInformation::GetTickCount64;
use windows_sys::Win32::System::Threading::GetCurrentThreadId;

use crate::memory::copy;

/// More than a few drags can set off.
const MOST_HITS: usize = 12_000;
/// Enough of whatever an argument points at to recognise it.
pub const GLIMPSE_BYTES: usize = 64;

#[derive(Clone, Copy)]
pub struct Hit {
    pub step: u8,
    pub function: u32,
    pub thread: u32,
    pub time: u64,
    pub caller: usize,
    /// The first four arguments, then the next four, which are passed on the stack.
    pub arguments: [usize; 8],
    pub decimals: [f64; 4],
    pub glimpses: [[u8; GLIMPSE_BYTES]; 4],
}

const NOTHING: Hit = Hit {
    step: 0,
    function: 0,
    thread: 0,
    time: 0,
    caller: 0,
    arguments: [0; 8],
    decimals: [0.0; 4],
    glimpses: [[0; GLIMPSE_BYTES]; 4],
};

pub struct Hits {
    all: Box<[UnsafeCell<Hit>]>,
    count: AtomicUsize,
}

// Each hit is written once, by the thread that was given its place.
unsafe impl Sync for Hits {}

impl Hits {
    pub fn new() -> Self {
        Self { all: (0..MOST_HITS).map(|_| UnsafeCell::new(NOTHING)).collect(), count: AtomicUsize::new(0) }
    }

    pub fn add(&self, step: u8, function: u32, context: &CONTEXT) {
        let Some(place) = self.all.get(self.count.fetch_add(1, Ordering::Relaxed)) else { return };
        let mut stack = [0; 9 * 8];
        #[allow(clippy::cast_possible_truncation)] // This only ever runs on 64-bit Windows.
        let (top, registers) = (context.Rsp as usize, [context.Rcx, context.Rdx, context.R8, context.R9].map(|r| r as usize));
        copy(top, &mut stack);
        let on_stack = |at: usize| usize::from_le_bytes(std::array::from_fn(|byte| stack[at * 8 + byte]));
        let [a, b, c, d] = registers;
        let decimals = unsafe {
            let xmm = &context.Anonymous.Anonymous;
            [xmm.Xmm0, xmm.Xmm1, xmm.Xmm2, xmm.Xmm3].map(|register| f64::from_bits(register.Low))
        };
        let glimpses = registers.map(|address| {
            let mut glimpse = [0; GLIMPSE_BYTES];
            copy(address, &mut glimpse);
            glimpse
        });
        let hit = Hit {
            step,
            function,
            thread: unsafe { GetCurrentThreadId() },
            time: unsafe { GetTickCount64() },
            caller: on_stack(0),
            // The first four places above the caller belong to the arguments that came in registers.
            arguments: [a, b, c, d, on_stack(5), on_stack(6), on_stack(7), on_stack(8)],
            decimals,
            glimpses,
        };
        unsafe { *place.get() = hit };
    }

    /// Everything so far. Only complete while no breakpoints are set.
    pub fn list(&self) -> &[Hit] {
        let count = self.count.load(Ordering::Acquire).min(MOST_HITS);
        unsafe { slice::from_raw_parts(self.all.as_ptr().cast(), count) }
    }

    /// Where these are kept, which would otherwise look like objects of the game.
    pub fn place(&self) -> Range<usize> {
        let range = self.all.as_ptr_range();
        range.start as usize..range.end as usize
    }
}
