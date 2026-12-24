//! Locks messages so that the relay can't read them. `sync/README.md` describes the format.

use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Nonce};
use hkdf::Hkdf;
use p256::{PublicKey, SecretKey, ecdh};
use sha2::Sha256;

const NONCE_BYTES: usize = 12;
const PURPOSE: &[u8] = b"mewgenics-sync pairing 1";

pub type Key = [u8; 32];

/// What a message is for. Each kind only ever travels one way.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    Room = 0,
    Accepted = 1,
    Save = 2,
    Order = 3,
    Answer = 4,
}

/// # Panics
/// If Windows has no random numbers to give, in which case nothing can be kept secret.
#[must_use]
pub fn random<const N: usize>() -> [u8; N] {
    let mut bytes = [0; N];
    getrandom::fill(&mut bytes).expect("the system gives random numbers");
    bytes
}

/// # Panics
/// Never: the cipher only refuses messages of many gigabytes.
#[must_use]
pub fn seal(key: &Key, kind: Kind, contents: &[u8]) -> Vec<u8> {
    let nonce = random::<NONCE_BYTES>();
    let tag = [kind as u8];
    let locked = Aes256Gcm::new(key.into())
        .encrypt(&Nonce::from(nonce), Payload { msg: contents, aad: &tag })
        .expect("the message is small enough");
    [&tag[..], &nonce, &locked].concat()
}

/// Gives nothing if the message is of another kind, was changed on the way, or was locked with another key.
#[must_use]
pub fn open(key: &Key, kind: Kind, sealed: &[u8]) -> Option<Vec<u8>> {
    let (tag, rest) = sealed.split_at_checked(1)?;
    let (nonce, locked) = rest.split_first_chunk::<NONCE_BYTES>()?;
    if tag != [kind as u8] {
        return None;
    }
    Aes256Gcm::new(key.into()).decrypt(&Nonce::from(*nonce), Payload { msg: locked, aad: tag }).ok()
}

/// Our half of a pairing. It is used once.
pub struct KeyPair(SecretKey);

impl KeyPair {
    #[must_use]
    pub fn new() -> Self {
        // Almost every number will do. The few that won't are drawn again.
        loop {
            if let Some(pair) = Self::from_secret(&random()) {
                return pair;
            }
        }
    }

    #[must_use]
    pub fn from_secret(secret: &[u8; 32]) -> Option<Self> {
        SecretKey::from_slice(secret).ok().map(Self)
    }

    #[must_use]
    pub fn public(&self) -> Box<[u8]> {
        self.0.public_key().to_sec1_bytes()
    }

    /// The key that only we and the device can know. Both also need to have used the same PIN.
    #[must_use]
    pub fn agree(&self, device: &[u8], pin: &str) -> Option<Key> {
        let theirs = PublicKey::from_sec1_bytes(device).ok()?;
        let shared = ecdh::diffie_hellman(self.0.to_nonzero_scalar(), theirs.as_affine());
        let mut key = Key::default();
        Hkdf::<Sha256>::new(Some(pin.as_bytes()), shared.raw_secret_bytes())
            .expand(&[PURPOSE, device, &self.public()].concat(), &mut key)
            .ok()?;
        Some(key)
    }
}

impl Default for KeyPair {
    fn default() -> Self {
        Self::new()
    }
}
