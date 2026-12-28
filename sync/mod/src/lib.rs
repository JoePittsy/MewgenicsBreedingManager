//! Sends Mewgenics saves to the Mewgenics Manager website while the game runs. `sync/README.md` explains the whole system.

pub mod app;
pub mod follow;
pub mod link;
pub mod log;
pub mod orders;
pub mod pairing;
pub mod room;
pub mod saves;
pub mod seal;
pub mod view;

#[cfg(windows)]
mod controls;
#[cfg(windows)]
mod game;
#[cfg(windows)]
mod hook;
#[cfg(windows)]
pub mod house;
#[cfg(windows)]
mod memory;
#[cfg(windows)]
mod window;
