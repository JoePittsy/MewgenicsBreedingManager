//! Breakpoints on the functions of the game. Each goes off once, and is then gone until it is set again.

use std::ffi::c_void;
use std::sync::OnceLock;
use std::sync::atomic::{AtomicU8, Ordering};

use windows_sys::Win32::Foundation::EXCEPTION_BREAKPOINT;
use windows_sys::Win32::System::Diagnostics::Debug::{
    AddVectoredExceptionHandler, EXCEPTION_CONTINUE_EXECUTION, EXCEPTION_CONTINUE_SEARCH, EXCEPTION_POINTERS,
};
use windows_sys::Win32::System::Memory::{PAGE_EXECUTE_READWRITE, VirtualProtect};

use crate::hits::Hits;
use crate::image::Image;
use crate::memory::bytes;

const BREAKPOINT: u8 = 0xcc;
/// What a function starts with when a mod has taken it over, or when it isn't a real one.
const TAKEN: [u8; 3] = [0xe9, 0xff, BREAKPOINT];

pub struct Trap {
    pub function: u32,
    /// The byte of the game that the breakpoint takes the place of.
    first_byte: u8,
    /// The step in which it first went off, or 0.
    first_step: AtomicU8,
}

pub struct Traps {
    pub image: Image,
    pub all: Vec<Trap>,
    pub hits: Hits,
    step: AtomicU8,
}

static TRAPS: OnceLock<Traps> = OnceLock::new();

/// The byte at the start of a function, as something that can change while the game runs.
fn start_of(address: usize) -> &'static AtomicU8 {
    unsafe { AtomicU8::from_ptr(address as *mut u8) }
}

unsafe extern "system" fn on_exception(exception: *mut EXCEPTION_POINTERS) -> i32 {
    let (record, context) = unsafe { (&*(*exception).ExceptionRecord, &mut *(*exception).ContextRecord) };
    let address = record.ExceptionAddress as usize;
    let trap = TRAPS.get().filter(|_| record.ExceptionCode == EXCEPTION_BREAKPOINT).and_then(|traps| traps.at(address));
    let Some((traps, trap)) = trap else { return EXCEPTION_CONTINUE_SEARCH };
    let start = start_of(address);
    // Another thread can have been here first. Then the breakpoint is gone, and the function can just start again.
    let is_first = start.load(Ordering::Acquire) == BREAKPOINT
        && start.compare_exchange(BREAKPOINT, trap.first_byte, Ordering::AcqRel, Ordering::Acquire).is_ok();
    if is_first {
        let step = traps.step.load(Ordering::Relaxed);
        let _ = trap.first_step.compare_exchange(0, step, Ordering::Relaxed, Ordering::Relaxed);
        // The first step only finds out what always runs.
        if step > 1 {
            traps.hits.add(step, trap.function, context);
        }
    }
    context.Rip = address as u64;
    EXCEPTION_CONTINUE_EXECUTION
}

impl Traps {
    /// Gets ready, without setting any breakpoints yet.
    pub fn get() -> &'static Self {
        TRAPS.get_or_init(|| {
            let image = Image::of_game();
            let starts = image.functions.iter().filter_map(|range| {
                let first_byte = *bytes(image.base + range.start as usize, 1).first()?;
                (!TAKEN.contains(&first_byte)).then_some(Trap { function: range.start, first_byte, first_step: AtomicU8::new(0) })
            });
            let all = starts.collect();
            unsafe { AddVectoredExceptionHandler(1, Some(on_exception)) };
            Self { image, all, hits: Hits::new(), step: AtomicU8::new(0) }
        })
    }

    fn at(&self, address: usize) -> Option<(&Self, &Trap)> {
        let place = u32::try_from(address.checked_sub(self.image.base)?).ok()?;
        self.all.binary_search_by_key(&place, |trap| trap.function).ok().map(|at| (self, &self.all[at]))
    }

    /// Lets the code be changed. It stays that way, because a breakpoint can still be going off after `stop`.
    fn unlock(&self) -> bool {
        let (Some(first), Some(last)) = (self.all.first(), self.all.last()) else { return false };
        let (start, length) = (self.image.base + first.function as usize, (last.function - first.function) as usize + 1);
        let mut before = 0;
        unsafe { VirtualProtect(start as *const c_void, length, PAGE_EXECUTE_READWRITE, &raw mut before) != 0 }
    }

    /// Sets a breakpoint on each function that `is_wanted` picks by the step in which it first went off.
    pub fn start(&self, step: u8, is_wanted: impl Fn(u8) -> bool) {
        self.step.store(step, Ordering::Release);
        if !self.unlock() {
            return;
        }
        for trap in self.all.iter().filter(|trap| is_wanted(trap.first_step.load(Ordering::Relaxed))) {
            let start = start_of(self.image.base + trap.function as usize);
            let _ = start.compare_exchange(trap.first_byte, BREAKPOINT, Ordering::AcqRel, Ordering::Acquire);
        }
    }

    /// Removes every breakpoint that hasn't gone off.
    pub fn stop(&self) {
        for trap in &self.all {
            let start = start_of(self.image.base + trap.function as usize);
            if start.load(Ordering::Acquire) == BREAKPOINT {
                let _ = start.compare_exchange(BREAKPOINT, trap.first_byte, Ordering::AcqRel, Ordering::Acquire);
            }
        }
    }

    /// How many functions first went off in this step.
    pub fn count(&self, step: u8) -> usize {
        self.all.iter().filter(|trap| trap.first_step.load(Ordering::Relaxed) == step).count()
    }
}
