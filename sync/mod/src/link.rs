//! A connection to the relay.

use std::io::{Error, ErrorKind};
use std::net::{TcpStream, ToSocketAddrs};
use std::thread::sleep;
use std::time::{Duration, Instant};

use tungstenite::http::Uri;
use tungstenite::stream::MaybeTlsStream;
use tungstenite::{Message, WebSocket};

const CONNECT_WITHIN: Duration = Duration::from_secs(10);
const PING_EVERY: Duration = Duration::from_secs(45);
/// Two pings without an answer.
const LOST_AFTER: Duration = Duration::from_secs(100);
const LEAVE_WITHIN: Duration = Duration::from_secs(2);
/// How often to look for messages while waiting for one.
const TICK: Duration = Duration::from_millis(100);

pub enum Incoming {
    Text(String),
    Bytes(Vec<u8>),
}

/// Why there is no connection.
#[derive(Debug, PartialEq, Eq)]
pub enum Gone {
    /// The relay ended it, with one of the codes in `sync/README.md`.
    Closed(u16),
    /// The network did.
    Lost,
}

pub struct Link {
    socket: WebSocket<MaybeTlsStream<TcpStream>>,
    last_ping: Instant,
    last_heard: Instant,
}

fn dial(address: &str) -> Result<TcpStream, Error> {
    let uri: Uri = address.parse().map_err(|_| Error::from(ErrorKind::InvalidInput))?;
    let port = uri.port_u16().unwrap_or(if uri.scheme_str() == Some("wss") { 443 } else { 80 });
    let mut problem = Error::from(ErrorKind::NotFound);
    for place in (uri.host().unwrap_or_default(), port).to_socket_addrs()? {
        match TcpStream::connect_timeout(&place, CONNECT_WITHIN) {
            Ok(stream) => return Ok(stream),
            Err(error) => problem = error,
        }
    }
    Err(problem)
}

#[cfg(windows)]
fn greet(address: &str, stream: TcpStream) -> Option<WebSocket<MaybeTlsStream<TcpStream>>> {
    tungstenite::client_tls(address, stream).ok().map(|(socket, _)| socket)
}

#[cfg(not(windows))]
fn greet(address: &str, stream: TcpStream) -> Option<WebSocket<MaybeTlsStream<TcpStream>>> {
    tungstenite::client(address, MaybeTlsStream::Plain(stream)).ok().map(|(socket, _)| socket)
}

fn plain(stream: &MaybeTlsStream<TcpStream>) -> &TcpStream {
    match stream {
        MaybeTlsStream::Plain(stream) => stream,
        #[cfg(windows)]
        MaybeTlsStream::NativeTls(stream) => stream.get_ref(),
        _ => unreachable!("no other kind is built in"),
    }
}

impl Link {
    /// # Errors
    /// If the relay can't be reached.
    pub fn open(address: &str) -> Result<Self, Gone> {
        let stream = dial(address).map_err(|_| Gone::Lost)?;
        stream.set_read_timeout(Some(CONNECT_WITHIN)).map_err(|_| Gone::Lost)?;
        let socket = greet(address, stream).ok_or(Gone::Lost)?;
        plain(socket.get_ref()).set_nonblocking(true).map_err(|_| Gone::Lost)?;
        Ok(Self { socket, last_ping: Instant::now(), last_heard: Instant::now() })
    }

    /// Hands over a message. A big one leaves bit by bit, each time `poll` is called.
    ///
    /// # Errors
    /// If the connection is gone.
    pub fn send(&mut self, message: impl Into<Message>) -> Result<(), Gone> {
        ignore_wait(self.socket.send(message.into())).map(|_| ())
    }

    /// Moves messages along in both directions, without waiting for either.
    ///
    /// # Errors
    /// If the connection is gone.
    pub fn poll(&mut self) -> Result<Option<Incoming>, Gone> {
        if self.last_heard.elapsed() > LOST_AFTER {
            return Err(Gone::Lost);
        }
        if self.last_ping.elapsed() > PING_EVERY {
            self.last_ping = Instant::now();
            self.send("ping")?;
        }
        ignore_wait(self.socket.flush())?;
        let Some(message) = ignore_wait(self.socket.read())? else { return Ok(None) };
        self.last_heard = Instant::now();
        match message {
            Message::Text(text) => Ok(Some(Incoming::Text(text.to_string()))),
            Message::Binary(bytes) => Ok(Some(Incoming::Bytes(bytes.to_vec()))),
            Message::Close(frame) => Err(frame.map_or(Gone::Lost, |frame| Gone::Closed(frame.code.into()))),
            _ => Ok(None),
        }
    }

    /// Waits for a message for as long as `is_wanted` says so.
    ///
    /// # Errors
    /// If the connection is gone, or the message is no longer wanted.
    pub fn wait(&mut self, is_wanted: impl Fn() -> bool) -> Result<Incoming, Gone> {
        while is_wanted() {
            if let Some(message) = self.poll()? {
                return Ok(message);
            }
            sleep(TICK);
        }
        Err(Gone::Lost)
    }

    /// Says goodbye once everything has been sent.
    pub fn finish(mut self) {
        let _ = self.socket.close(None);
        let deadline = Instant::now() + LEAVE_WITHIN;
        while Instant::now() < deadline && self.poll().is_ok() {
            sleep(TICK);
        }
    }
}

/// The socket never waits. Having nothing to read, or no room to write, is not a problem.
fn ignore_wait<T>(result: Result<T, tungstenite::Error>) -> Result<Option<T>, Gone> {
    match result {
        Ok(value) => Ok(Some(value)),
        Err(tungstenite::Error::Io(error)) if error.kind() == ErrorKind::WouldBlock => Ok(None),
        Err(_) => Err(Gone::Lost),
    }
}
