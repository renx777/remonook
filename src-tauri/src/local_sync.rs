//! Local sync: RemoNook apps on the same network sync device-only workspaces directly, without
//! RemoNook cloud or any other service.
//!
//! This module is only the transport. The app window (src/local-sync.ts) decides what to send:
//! it exchanges CRDT state vectors and updates, so edits from every device merge automatically.
//!
//! - **Identity:** local-sync.json stores the random device id, public key, protected
//!   private key reference (see local_vault on supported platforms) and paired peers.
//! - **Pairing:** device A asks device B to pair. B shows a 6-digit code, which the person types
//!   on A. The two run SPAKE2 with that code, so a wrong code fails and nobody watching the
//!   network can guess it offline. Each side then proves its public key with the shared key.
//! - **Sessions:** Noise XX (25519, ChaChaPoly, BLAKE2s). After the handshake the other side's
//!   static key must belong to a paired device, otherwise the connection is closed. Everything
//!   after that is encrypted and authenticated.
//! - **Discovery:** mDNS (`_remonook._tcp`), with the app's identifier in the record so staging
//!   and production apps never meet. A device can also be reached by address.
//! - **Wire:** frames are a 2-byte length and one Noise message. A message is split into
//!   chunks of at most 60,000 bytes; the first byte of each chunk says whether more follow.

use base64::Engine;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{IpAddr, Ipv4Addr, SocketAddr, TcpListener, TcpStream, ToSocketAddrs};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};

const NOISE: &str = "Noise_XX_25519_ChaChaPoly_BLAKE2s";
const SERVICE: &str = "_remonook._tcp.local.";
const PREFERRED_PORT: u16 = 47914;
const CHUNK: usize = 60_000;
const MAX_MESSAGE: usize = 64 * 1024 * 1024;
const PAIR_TIMEOUT: Duration = Duration::from_secs(180);
const B64: base64::engine::GeneralPurpose = base64::engine::general_purpose::STANDARD;

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Peer {
    pub id: String,
    pub name: String,
    pub public_key: String,
    /// Where it was reached when pairing, used when discovery finds nothing (some networks
    /// block it).
    #[serde(default)]
    pub address: Option<String>,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Stored {
    device_id: String,
    name: String,
    private_key: String,
    #[serde(skip)]
    disk_key: Option<String>,
    public_key: String,
    #[serde(default)]
    peers: Vec<Peer>,
}

#[derive(Clone, Serialize)]
pub struct Nearby {
    id: String,
    name: String,
    address: String,
}

struct Conn {
    writer: Mutex<TcpStream>,
    interrupt: TcpStream,
    preferred: bool,
    noise: Mutex<snow::TransportState>,
    closed: AtomicBool,
}

impl Conn {
    fn close(&self) {
        self.closed.store(true, Ordering::Release);
        // Do not wait behind a blocked writer on exit, unpair or route change.
        let _ = self.interrupt.shutdown(std::net::Shutdown::Both);
    }
}

struct Running {
    port: u16,
    stop: Arc<AtomicBool>,
    monitor: std::thread::Thread,
}

struct Pending {
    stream: TcpStream,
    peer: Peer,
    started: Instant,
}

#[derive(Default)]
pub struct LocalSync {
    stored: Mutex<Option<Stored>>,
    conns: Mutex<HashMap<String, Arc<Conn>>>,
    nearby: Mutex<HashMap<String, (Nearby, Vec<SocketAddr>)>>,
    running: Mutex<Option<Running>>,
    pairing: Mutex<HashMap<u64, Pending>>,
    next: AtomicU64,
    lifecycle: Mutex<()>,
    generation: AtomicU64,
    wake: AtomicBool,
}

fn random_hex(bytes: usize) -> Result<String, String> {
    let mut b = vec![0u8; bytes];
    getrandom::fill(&mut b).map_err(|e| e.to_string())?;
    Ok(b.iter().map(|x| format!("{x:02x}")).collect())
}
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

// ---------- framing ----------

pub(crate) fn write_frame(s: &mut impl Write, data: &[u8]) -> std::io::Result<()> {
    if data.len() > u16::MAX as usize {
        return Err(std::io::Error::other("frame too large"));
    }
    s.write_all(&(data.len() as u16).to_be_bytes())?;
    s.write_all(data)
}
pub(crate) fn read_frame(s: &mut impl Read) -> std::io::Result<Vec<u8>> {
    let mut len = [0u8; 2];
    s.read_exact(&mut len)?;
    let mut buf = vec![0u8; u16::from_be_bytes(len) as usize];
    s.read_exact(&mut buf)?;
    Ok(buf)
}

/// Encrypts and writes one message as chunks.
pub(crate) fn send_message(stream: &mut impl Write, noise: &Mutex<snow::TransportState>, data: &[u8]) -> Result<(), String> {
    let mut out = vec![0u8; u16::MAX as usize];
    let chunks: Vec<&[u8]> = if data.is_empty() { vec![&[][..]] } else { data.chunks(CHUNK).collect() };
    for (i, chunk) in chunks.iter().enumerate() {
        let mut plain = Vec::with_capacity(chunk.len() + 1);
        plain.push(if i + 1 == chunks.len() { 1 } else { 0 });
        plain.extend_from_slice(chunk);
        let n = noise.lock().unwrap().write_message(&plain, &mut out).map_err(err)?;
        write_frame(stream, &out[..n]).map_err(err)?;
    }
    stream.flush().map_err(err)
}
/// Reads one whole message (None for a keep-alive).
pub(crate) fn receive_message(stream: &mut impl Read, noise: &Mutex<snow::TransportState>) -> Result<Option<Vec<u8>>, String> {
    let mut message = Vec::new();
    let mut plain = vec![0u8; u16::MAX as usize];
    loop {
        let frame = read_frame(stream).map_err(err)?;
        let n = noise.lock().unwrap().read_message(&frame, &mut plain).map_err(err)?;
        if n == 0 {
            return Err("empty frame".into());
        }
        match plain[0] {
            2 => return Ok(None),
            0 | 1 => {
                message.extend_from_slice(&plain[1..n]);
                if message.len() > MAX_MESSAGE {
                    return Err("message too large".into());
                }
                if plain[0] == 1 {
                    return Ok(Some(message));
                }
            }
            _ => return Err("bad frame".into()),
        }
    }
}

// ---------- handshake ----------

#[derive(Serialize, Deserialize)]
pub(crate) struct Hello {
    id: String,
    channel: String,
}

/// Noise XX as initiator (`initiator`) or responder. Returns the transport, the other side's
/// device id and its static public key.
pub(crate) fn handshake(stream: &mut TcpStream, private_key: &[u8], me: &Hello, initiator: bool) -> Result<(snow::TransportState, String, Vec<u8>), String> {
    let builder = snow::Builder::new(NOISE.parse().map_err(err)?).local_private_key(private_key);
    let mut hs = if initiator { builder.build_initiator() } else { builder.build_responder() }.map_err(err)?;
    let mut buf = vec![0u8; u16::MAX as usize];
    let payload = serde_json::to_vec(me).map_err(err)?;
    let mut theirs = None;
    // XX: -> e ; <- e, ee, s, es (+ responder hello) ; -> s, se (+ initiator hello)
    if initiator {
        let n = hs.write_message(&[], &mut buf).map_err(err)?;
        write_frame(stream, &buf[..n]).map_err(err)?;
        let n = hs.read_message(&read_frame(stream).map_err(err)?, &mut buf).map_err(err)?;
        theirs = Some(buf[..n].to_vec());
        let n = hs.write_message(&payload, &mut buf).map_err(err)?;
        write_frame(stream, &buf[..n]).map_err(err)?;
    } else {
        hs.read_message(&read_frame(stream).map_err(err)?, &mut buf).map_err(err)?;
        let n = hs.write_message(&payload, &mut buf).map_err(err)?;
        write_frame(stream, &buf[..n]).map_err(err)?;
        let n = hs.read_message(&read_frame(stream).map_err(err)?, &mut buf).map_err(err)?;
        theirs = theirs.or(Some(buf[..n].to_vec()));
    }
    let hello: Hello = serde_json::from_slice(&theirs.unwrap_or_default()).map_err(|_| "bad hello".to_string())?;
    if hello.channel != me.channel {
        return Err("This device runs a different RemoNook (staging and production do not sync).".into());
    }
    let key = hs.get_remote_static().ok_or("no key")?.to_vec();
    Ok((hs.into_transport_mode().map_err(err)?, hello.id, key))
}

// ---------- pairing ----------

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PairHello {
    id: String,
    name: String,
    public_key: String,
    channel: String,
    /// The port this device listens on for sync.
    #[serde(default)]
    port: u16,
}

fn seal(key: &[u8], direction: u8, data: &[u8]) -> Result<Vec<u8>, String> {
    use chacha20poly1305::aead::{Aead, KeyInit};
    let cipher = chacha20poly1305::ChaCha20Poly1305::new_from_slice(&key[..32]).map_err(err)?;
    let mut nonce = [0u8; 12];
    nonce[0] = direction;
    cipher.encrypt(&nonce.into(), data).map_err(err)
}
fn open(key: &[u8], direction: u8, data: &[u8]) -> Result<Vec<u8>, String> {
    use chacha20poly1305::aead::{Aead, KeyInit};
    let cipher = chacha20poly1305::ChaCha20Poly1305::new_from_slice(&key[..32]).map_err(err)?;
    let mut nonce = [0u8; 12];
    nonce[0] = direction;
    cipher.decrypt(&nonce.into(), data).map_err(|_| "The code did not match. Try again.".to_string())
}
fn spake(code: &str, a: &str, b: &str, initiator: bool) -> (spake2::Spake2<spake2::Ed25519Group>, Vec<u8>) {
    use spake2::{Ed25519Group, Identity, Password, Spake2};
    let (pw, ia, ib) = (Password::new(code.as_bytes()), Identity::new(a.as_bytes()), Identity::new(b.as_bytes()));
    if initiator { Spake2::<Ed25519Group>::start_a(&pw, &ia, &ib) } else { Spake2::<Ed25519Group>::start_b(&pw, &ia, &ib) }
}

/// The side that typed the code: SPAKE2 A, then proves its key and checks the other's.
pub(crate) fn pair_initiator(stream: &mut TcpStream, me: &PairHello, them: &PairHello, code: &str) -> Result<(), String> {
    let (state, msg) = spake(code, &me.id, &them.id, true);
    write_frame(stream, &msg).map_err(err)?;
    let key = state.finish(&read_frame(stream).map_err(err)?).map_err(|_| "The code did not match. Try again.".to_string())?;
    write_frame(stream, &seal(&key, 1, me.public_key.as_bytes())?).map_err(err)?;
    // The other side closes the connection when the code was wrong.
    let reply = read_frame(stream).map_err(|_| "The code did not match. Try again.".to_string())?;
    let proof = open(&key, 2, &reply)?;
    if proof != them.public_key.as_bytes() {
        return Err("The other device could not be verified.".into());
    }
    Ok(())
}
/// The side that showed the code: SPAKE2 B.
pub(crate) fn pair_responder(stream: &mut TcpStream, me: &PairHello, them: &PairHello, code: &str) -> Result<(), String> {
    let (state, msg) = spake(code, &them.id, &me.id, false);
    write_frame(stream, &msg).map_err(err)?;
    let key = state.finish(&read_frame(stream).map_err(err)?).map_err(|_| "The code did not match.".to_string())?;
    let proof = open(&key, 1, &read_frame(stream).map_err(err)?)?;
    if proof != them.public_key.as_bytes() {
        return Err("The other device could not be verified.".into());
    }
    write_frame(stream, &seal(&key, 2, me.public_key.as_bytes())?).map_err(err)?;
    Ok(())
}

// ---------- the service ----------

fn store_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(err)?;
    std::fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir.join("local-sync.json"))
}
fn save_to(path: &std::path::Path, s: &Stored) -> Result<(), String> {
    let mut disk = s.clone();
    if let Some(reference) = &s.disk_key {
        disk.private_key = reference.clone();
    }
    let dir = path.parent().ok_or("Invalid identity path")?;
    // Same-directory replacement keeps the old file intact on serialization or
    // storage failure. NamedTempFile creates the file owner-only on Unix.
    let mut temp = tempfile::NamedTempFile::new_in(dir).map_err(err)?;
    serde_json::to_writer_pretty(&mut temp, &disk).map_err(err)?;
    temp.as_file().sync_all().map_err(err)?;
    temp.persist(path).map_err(err)?;
    Ok(())
}

fn read_identity(path: &std::path::Path) -> Result<Option<Stored>, String> {
    let bytes = match std::fs::read(path) {
        Ok(bytes) => bytes,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("Cannot read the local sync identity: {e}")),
    };
    let s: Stored = serde_json::from_slice(&bytes)
        .map_err(|_| "Local sync identity is damaged. The original file was kept.")?;
    if s.device_id.len() != 32 || !s.device_id.bytes().all(|b| b.is_ascii_hexdigit())
        || !B64.decode(&s.public_key).is_ok_and(|k| k.len() == 32) {
        return Err("Invalid local sync identity. The original file was kept.".into());
    }
    Ok(Some(s))
}

#[cfg(any(test, windows, target_os="android", target_vendor="apple"))]
fn unlock(s: &mut Stored, channel: &str, vault: impl Fn(&str, &[u8], bool) -> Result<Vec<u8>, String>) -> Result<bool, String> {
    let label = format!("{channel}.local-sync.{}", s.device_id);
    let prefix = "vault-v1:";
    let (reference, migrate) = if let Some(value) = s.private_key.strip_prefix(prefix) {
        (B64.decode(value).map_err(err)?, false)
    } else {
        let key = B64.decode(&s.private_key).map_err(err)?;
        if key.len() != 32 { return Err("Invalid local sync key.".into()); }
        (vault(&label, &key, true)?, true)
    };
    // Read back before replacing the only plaintext copy. A locked vault,
    // corrupted payload or failed migration never generates a new identity.
    let key = vault(&label, &reference, false)?;
    if key.len() != 32 || (migrate && B64.encode(&key) != s.private_key) {
        return Err("Could not verify the local sync key.".into());
    }
    s.private_key = B64.encode(key);
    s.disk_key = Some(format!("{prefix}{}", B64.encode(reference)));
    Ok(migrate)
}

fn identity(app: &tauri::AppHandle) -> Result<Stored, String> {
    let state = app.state::<LocalSync>();
    let mut slot = state.stored.lock().unwrap();
    if let Some(s) = slot.as_ref() { return Ok(s.clone()); }
    let path = store_path(app)?;
    let existing = read_identity(&path)?;
    let fresh = existing.is_none();
    #[allow(unused_mut)]
    let mut s = match existing {
        Some(s) => s,
        None => {
            let keys = snow::Builder::new(NOISE.parse().map_err(err)?).generate_keypair().map_err(err)?;
            let name = gethostname::gethostname().to_string_lossy().trim().chars().take(60).collect::<String>();
            let fallback = if cfg!(target_os = "android") { "Android phone" } else if cfg!(target_os = "ios") { "iPad" } else { "This computer" };
            let name = if name.is_empty() || name == "localhost" { fallback.to_string() } else { name };
            Stored { device_id: random_hex(16)?, name, private_key: B64.encode(keys.private), disk_key: None, public_key: B64.encode(keys.public), peers: vec![] }
        }
    };
    #[cfg(any(windows, target_os="android", target_vendor="apple"))]
    let migrate = unlock(&mut s, &channel(app), crate::local_vault::transform)
        .map_err(|e| format!("Unlock this device to resume local sync. Identity was not replaced. {e}"))?;
    #[cfg(not(any(windows, target_os="android", target_vendor="apple")))]
    let migrate = false;
    if fresh || migrate { save_to(&path, &s)?; }
    *slot = Some(s.clone());
    Ok(s)
}
fn update_stored(app: &tauri::AppHandle, f: impl FnOnce(&mut Stored)) -> Result<Stored, String> {
    identity(app)?;
    let state = app.state::<LocalSync>();
    let mut slot = state.stored.lock().unwrap();
    let mut s = slot.clone().ok_or("Local sync identity unavailable")?;
    f(&mut s);
    save_to(&store_path(app)?, &s)?;
    *slot = Some(s.clone());
    Ok(s)
}
/// Which release this device belongs to, so staging and production never connect. Desktop apps
/// use their identifier; the Android app has one identifier for both and is told its channel at
/// build time (REMONOOK_CHANNEL, see .github/workflows/android.yml).
fn channel(app: &tauri::AppHandle) -> String {
    channel_for(option_env!("REMONOOK_CHANNEL"), &app.config().identifier)
}
/// The channel name shared by every platform: staging builds (any app id ending in `.staging`,
/// e.g. the iPad's `com.remonook.ipad.staging`) pair with each other, production with production.
/// Derived from the app id because the iOS build compiles Rust inside Xcode, which does not pass
/// build environment variables through.
pub(crate) fn channel_for(env: Option<&str>, identifier: &str) -> String {
    if let Some(c) = env.filter(|c| !c.is_empty()) {
        return c.to_string();
    }
    if identifier.ends_with(".staging") { "com.remonook.desktop.staging".into() } else { "com.remonook.desktop".into() }
}
fn changed(app: &tauri::AppHandle) {
    let _ = app.emit_to("main", "local-sync-status", ());
}

/// Registers a live session with a paired device and reads its messages until it closes.
fn run_session(app: &tauri::AppHandle, stream: TcpStream, noise: snow::TransportState,
               peer: String, public_key: String, outbound: bool, generation: u64) {
    let Ok(reader) = stream.try_clone() else { return };
    let Ok(interrupt) = stream.try_clone() else { return };
    let _ = stream.set_nodelay(true);
    if stream.set_write_timeout(Some(Duration::from_secs(12))).is_err() { return; }
    let state = app.state::<LocalSync>();
    let conn = {
        // A handshake can finish after sleep, a network switch or unpair.
        let stored = state.stored.lock().unwrap();
        let Some(me) = stored.as_ref() else { return };
        if !me.peers.iter().any(|p| p.id == peer && p.public_key == public_key) { return; }
        let mut conns = state.conns.lock().unwrap();
        if state.generation.load(Ordering::Acquire) != generation { return; }
        let preferred = (me.device_id < peer) == outbound;
        if let Some(old) = conns.get(&peer) {
            // Both endpoints choose the smaller ID's outbound connection if
            // fallback and primary handshakes crossed in flight.
            if !old.closed.load(Ordering::Acquire) && (old.preferred || !preferred) { return; }
            old.close();
        }
        let conn = Arc::new(Conn { writer: Mutex::new(stream), interrupt, preferred,
            noise: Mutex::new(noise), closed: AtomicBool::new(false) });
        conns.insert(peer.clone(), conn.clone());
        conn
    };
    // Force a fresh exchange even if the WebView missed the disconnect.
    let _ = app.emit_to("main", "local-sync-status", true);
    // Keep-alive, so a vanished device is noticed.
    let ping = conn.clone();
    std::thread::spawn(move || {
        while !ping.closed.load(Ordering::Relaxed) {
            std::thread::sleep(Duration::from_secs(20));
            if ping.closed.load(Ordering::Acquire) { break; }
            let mut w = ping.writer.lock().unwrap();
            let mut out = vec![0u8; 64];
            let n = match ping.noise.lock().unwrap().write_message(&[2], &mut out) { Ok(n) => n, Err(_) => break };
            if write_frame(&mut *w, &out[..n]).is_err() {
                let _ = w.shutdown(std::net::Shutdown::Both);
                break;
            }
        }
    });
    let mut reader = reader;
    let _ = reader.set_read_timeout(Some(Duration::from_secs(60)));
    while !conn.closed.load(Ordering::Acquire) {
        match receive_message(&mut reader, &conn.noise) {
            Ok(Some(bytes)) => {
                if conn.closed.load(Ordering::Acquire) { break; }
                let data = String::from_utf8_lossy(&bytes).into_owned();
                let _ = app.emit_to("main", "local-sync-message", serde_json::json!({ "peer": peer, "data": data }));
            }
            Ok(None) => {}
            Err(_) => break,
        }
    }
    conn.close();
    {
        let state = app.state::<LocalSync>();
        let mut conns = state.conns.lock().unwrap();
        if conns.get(&peer).is_some_and(|c| Arc::ptr_eq(c, &conn)) {
            conns.remove(&peer);
        }
    }
    changed(app);
}

fn hello(app: &tauri::AppHandle) -> Result<(Stored, Hello), String> {
    let s = identity(app)?;
    let h = Hello { id: s.device_id.clone(), channel: channel(app) };
    Ok((s, h))
}

/// Opens a session to a paired device.
fn connect(app: &tauri::AppHandle, addrs: &[SocketAddr], expect: &Peer, generation: u64) -> Result<(), String> {
    let mut last = String::from("not reachable");
    for addr in addrs {
        if app.state::<LocalSync>().generation.load(Ordering::Acquire) != generation { break; }
        match TcpStream::connect_timeout(addr, Duration::from_secs(4)) {
            Ok(mut stream) => {
                stream.set_write_timeout(Some(Duration::from_secs(12))).map_err(err)?;
                let (s, me) = hello(app)?;
                let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));
                stream.write_all(b"S").map_err(err)?;
                let (noise, id, key) = handshake(&mut stream, &B64.decode(&s.private_key).map_err(err)?, &me, true)?;
                if id != expect.id || B64.encode(&key) != expect.public_key {
                    return Err("unexpected device".into());
                }
                let app = app.clone();
                std::thread::spawn(move || run_session(&app, stream, noise, id, B64.encode(key), true, generation));
                return Ok(());
            }
            Err(e) => last = e.to_string(),
        }
    }
    Err(last)
}

fn accept(app: &tauri::AppHandle, mut stream: TcpStream, generation: u64) {
    if stream.set_write_timeout(Some(Duration::from_secs(12))).is_err() { return; }
    let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));
    let mut mode = [0u8; 1];
    if stream.read_exact(&mut mode).is_err() {
        return;
    }
    match mode[0] {
        b'S' => {
            let Ok((s, me)) = hello(app) else { return };
            let Ok(key) = B64.decode(&s.private_key) else { return };
            let Ok((noise, id, remote)) = handshake(&mut stream, &key, &me, false) else { return };
            let remote = B64.encode(remote);
            // Only paired devices, and only with the key they paired with.
            if !s.peers.iter().any(|p| p.id == id && p.public_key == remote) {
                return;
            }
            run_session(app, stream, noise, id, remote, false, generation);
        }
        b'P' => accept_pairing(app, stream, generation),
        _ => {}
    }
}

fn pair_hello(app: &tauri::AppHandle) -> Result<PairHello, String> {
    let s = identity(app)?;
    let port = app.state::<LocalSync>().running.lock().unwrap().as_ref().map(|r| r.port).unwrap_or(0);
    Ok(PairHello { id: s.device_id, name: s.name, public_key: s.public_key, channel: channel(app), port })
}

/// Shown on this device: someone asked to pair. Shows a code and waits for it to be typed there.
fn accept_pairing(app: &tauri::AppHandle, mut stream: TcpStream, generation: u64) {
    let result = (|| -> Result<Peer, String> {
        let them: PairHello = serde_json::from_slice(&read_frame(&mut stream).map_err(err)?).map_err(err)?;
        let me = pair_hello(app)?;
        // Always answer first, so a device that cannot pair (another channel) hears why instead
        // of timing out with "did not answer".
        write_frame(&mut stream, &serde_json::to_vec(&me).map_err(err)?).map_err(err)?;
        if them.channel != me.channel || them.id == me.id || them.id.len() > 64 || them.name.len() > 200 {
            return Err("This device cannot pair with that one.".into());
        }
        let mut n = [0u8; 4];
        getrandom::fill(&mut n).map_err(err)?;
        let code = format!("{:06}", u32::from_le_bytes(n) % 1_000_000);
        let _ = app.emit_to("main", "local-sync-pair-request", serde_json::json!({ "name": them.name, "code": code }));
        desktop_show(app);
        let _ = stream.set_read_timeout(Some(PAIR_TIMEOUT));
        pair_responder(&mut stream, &me, &them, &code)?;
        let address = stream.peer_addr().ok().filter(|_| them.port != 0).map(|a| SocketAddr::new(a.ip(), them.port).to_string());
        Ok(Peer { id: them.id, name: them.name, public_key: them.public_key, address })
    })();
    let state = app.state::<LocalSync>();
    let _guard = state.lifecycle.lock().unwrap();
    if state.generation.load(Ordering::Acquire) == generation { let _ = finish_pairing(app, result); }
}

fn finish_pairing(app: &tauri::AppHandle, result: Result<Peer, String>) -> Result<(), String> {
    let result = result.and_then(|peer| {
        update_stored(app, |s| {
            s.peers.retain(|p| p.id != peer.id);
            s.peers.push(peer.clone());
        })?;
        // Re-pairing can change the trusted key. Reauthenticate any live session.
        if let Some(old) = app.state::<LocalSync>().conns.lock().unwrap().remove(&peer.id) {
            old.close();
        }
        let _ = app.emit_to("main", "local-sync-paired", serde_json::json!({ "id": peer.id, "name": peer.name }));
        Ok(())
    });
    if let Err(e) = &result {
        let _ = app.emit_to("main", "local-sync-pair-failed", serde_json::json!({ "message": e }));
    }
    changed(app);
    result
}

fn desktop_show(app: &tauri::AppHandle) {
    crate::desktop::show_main(app);
}

fn start(app: &tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<LocalSync>();
    if state.running.lock().unwrap().is_some() {
        return Ok(());
    }
    identity(app)?;
    // iPadOS asks "Allow RemoNook to find devices on your local network?" only when the app first
    // reaches the network, and blocks everything local until then. Reach the router once (a
    // short TCP attempt, nothing is sent) so the question appears as soon as local sync is on.
    #[cfg(target_os = "ios")]
    std::thread::spawn(|| {
        let Some(std::net::IpAddr::V4(me)) = std::net::UdpSocket::bind("0.0.0.0:0").ok().and_then(|u| u.connect("192.0.2.1:9").ok().and(u.local_addr().ok())).map(|a| a.ip()) else { return };
        let o = me.octets();
        let _ = TcpStream::connect_timeout(&SocketAddr::from((Ipv4Addr::new(o[0], o[1], o[2], 1), PREFERRED_PORT)), Duration::from_millis(800));
    });
    let listener = TcpListener::bind(SocketAddr::from((Ipv4Addr::UNSPECIFIED, PREFERRED_PORT)))
        .or_else(|_| TcpListener::bind(SocketAddr::from((Ipv4Addr::UNSPECIFIED, 0))))
        .map_err(|e| format!("Could not start local sync: {e}"))?;
    let port = listener.local_addr().map_err(err)?.port();
    listener.set_nonblocking(true).map_err(err)?;
    let stop = Arc::new(AtomicBool::new(false));
    {
        let (app, stop) = (app.clone(), stop.clone());
        std::thread::spawn(move || {
            while !stop.load(Ordering::Relaxed) {
                match listener.accept() {
                    Ok((stream, _)) => {
                        let _ = stream.set_nonblocking(false);
                        let app = app.clone();
                        let generation = app.state::<LocalSync>().generation.load(Ordering::Acquire);
                        if stop.load(Ordering::Acquire) { break; }
                        std::thread::spawn(move || accept(&app, stream, generation));
                    }
                    Err(_) => std::thread::sleep(Duration::from_millis(100)),
                }
            }
        });
    }
    let monitor = {
        let (app, stop) = (app.clone(), stop.clone());
        std::thread::spawn(move || watch_network(app, port, stop))
    };
    *state.running.lock().unwrap() = Some(Running { port, stop, monitor: monitor.thread().clone() });
    changed(app);
    Ok(())
}

fn discover(app: &tauri::AppHandle, s: &Stored, port: u16, stop: Arc<AtomicBool>) -> Option<mdns_sd::ServiceDaemon> {
    // Discovery. A failure here (no multicast) still leaves connecting by address.
    let mdns = mdns_sd::ServiceDaemon::new().ok();
    let chan = channel(app);
    if let Some(daemon) = &mdns {
        let host = format!("remonook-{}.local.", &s.device_id[..12]);
        let props = [("id", s.device_id.as_str()), ("name", s.name.as_str()), ("chan", chan.as_str())];
        if let Ok(info) = mdns_sd::ServiceInfo::new(SERVICE, &s.device_id, &host, "", port, &props[..]) {
            let _ = daemon.register(info.enable_addr_auto());
        }
        if let Ok(events) = daemon.browse(SERVICE) {
            let (app, stop, me, mine) = (app.clone(), stop.clone(), s.device_id.clone(), chan.clone());
            std::thread::spawn(move || {
                while !stop.load(Ordering::Relaxed) {
                    let Ok(event) = events.recv_timeout(Duration::from_millis(500)) else { continue };
                    if stop.load(Ordering::Acquire) { break; }
                    match event {
                        mdns_sd::ServiceEvent::ServiceResolved(info) => {
                            let (Some(id), Some(chan)) = (info.get_property_val_str("id"), info.get_property_val_str("chan")) else { continue };
                            if id == me || chan != mine {
                                continue;
                            }
                            let name = info.get_property_val_str("name").unwrap_or("RemoNook").to_string();
                            let mut addrs: Vec<SocketAddr> = info.get_addresses().iter().map(|ip| SocketAddr::new(*ip, info.get_port())).collect();
                            addrs.sort_by_key(|a| !matches!(a.ip(), IpAddr::V4(_)));
                            let shown = addrs.first().map(|a| a.to_string()).unwrap_or_default();
                            app.state::<LocalSync>().nearby.lock().unwrap().insert(id.to_string(), (Nearby { id: id.to_string(), name, address: shown }, addrs));
                            changed(&app);
                        }
                        mdns_sd::ServiceEvent::ServiceRemoved(_, fullname) => {
                            let id = fullname.split('.').next().unwrap_or("").to_string();
                            if app.state::<LocalSync>().nearby.lock().unwrap().remove(&id).is_some() {
                                changed(&app);
                            }
                        }
                        _ => {}
                    }
                }
            });
        }
    }
    mdns
}

fn route() -> Option<IpAddr> {
    let socket = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("192.0.2.1:9").ok()?;
    Some(socket.local_addr().ok()?.ip())
}

fn disconnect(state: &LocalSync) {
    state.generation.fetch_add(1, Ordering::AcqRel);
    for (_, c) in state.conns.lock().unwrap().drain() { c.close(); }
    state.pairing.lock().unwrap().clear();
    state.nearby.lock().unwrap().clear();
}

fn should_dial(local: &str, remote: &str, waiting: Duration) -> bool {
    local < remote || waiting >= Duration::from_secs(10)
}

// Keep the wildcard listener (and its port) alive while refreshing discovery.
// Socket timeouts on one device must not stall discovery or another peer.
fn watch_network(app: tauri::AppHandle, port: u16, stop: Arc<AtomicBool>) {
    use std::time::SystemTime;
    let state = app.state::<LocalSync>();
    let mut previous = route();
    let mut last = SystemTime::now();
    let mut cancel = Arc::new(AtomicBool::new(false));
    let mut daemon: Option<mdns_sd::ServiceDaemon> = None;
    let mut waiting = HashMap::<String, Instant>::new();
    let mut attempts = HashMap::<String, std::thread::JoinHandle<()>>::new();
    let mut announced = String::new();
    let mut next_discovery = Instant::now();
    while !stop.load(Ordering::Acquire) {
        let current = route();
        let slept = last.elapsed().map_or(true, |gap| gap > Duration::from_secs(35));
        last = SystemTime::now();
        let resumed = state.wake.swap(false, Ordering::AcqRel);
        if let Ok(s) = identity(&app) {
            let reset = current != previous || slept;
            previous = current;
            if reset || resumed || announced != s.name || (daemon.is_none() && Instant::now() >= next_discovery) {
                let _guard = state.lifecycle.lock().unwrap();
                if stop.load(Ordering::Acquire) { break; }
                cancel.store(true, Ordering::Release);
                if let Some(old) = daemon.take() {
                    let _ = old.shutdown();
                }
                state.nearby.lock().unwrap().clear();
                if reset {
                    disconnect(&state);
                    waiting.clear();
                    attempts.clear();
                }
                cancel = Arc::new(AtomicBool::new(false));
                daemon = discover(&app, &s, port, cancel.clone());
                next_discovery = Instant::now() + Duration::from_secs(30);
                announced = s.name.clone();
                changed(&app);
            }
            attempts.retain(|_, task| !task.is_finished());
            let nearby = state.nearby.lock().unwrap().clone();
            for peer in &s.peers {
                let generation = state.generation.load(Ordering::Acquire);
                if stop.load(Ordering::Acquire) { break; }
                if state.conns.lock().unwrap().contains_key(&peer.id) {
                    waiting.remove(&peer.id);
                    continue;
                }
                let elapsed = waiting.entry(peer.id.clone()).or_insert_with(Instant::now).elapsed();
                if attempts.contains_key(&peer.id) || !should_dial(&s.device_id, &peer.id, elapsed) { continue; }
                let mut addrs = nearby.get(&peer.id).map(|(_, a)| a.clone()).unwrap_or_default();
                if let Some(addr) = peer.address.as_ref().and_then(|a| a.parse::<SocketAddr>().ok()) {
                    if !addrs.contains(&addr) { addrs.push(addr); }
                }
                if !addrs.is_empty() {
                    let (app, peer) = (app.clone(), peer.clone());
                    attempts.insert(peer.id.clone(), std::thread::spawn(move || {
                        let _ = connect(&app, &addrs, &peer, generation);
                    }));
                }
            }
        }
        std::thread::park_timeout(Duration::from_secs(5));
    }
    cancel.store(true, Ordering::Release);
    if let Some(d) = daemon { let _ = d.shutdown(); }
}

fn stop(app: &tauri::AppHandle) {
    let state = app.state::<LocalSync>();
    if let Some(r) = state.running.lock().unwrap().take() {
        r.stop.store(true, Ordering::Relaxed);
        r.monitor.unpark();
    }
    disconnect(&state);
    changed(app);
}

pub fn resume(app: &tauri::AppHandle) {
    let state = app.state::<LocalSync>();
    let _ = app.emit_to("main", "local-sync-resume", ());
    if let Some(running) = state.running.lock().unwrap().as_ref() {
        state.wake.store(true, Ordering::Release);
        running.monitor.unpark();
        return;
    }
    // A locked OS credential store at launch can become available on resume.
    setup(app);
}

pub fn setup(app: &tauri::AppHandle) {
    let state = app.state::<LocalSync>();
    let _guard = state.lifecycle.lock().unwrap();
    if app.state::<crate::desktop::State>().0.lock().unwrap().local_sync {
        let _ = start(app);
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PeerView {
    id: String,
    name: String,
    online: bool,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    enabled: bool,
    device_id: String,
    device_name: String,
    port: Option<u16>,
    /// This computer's address on the network, for pairing by address.
    address: Option<String>,
    peers: Vec<PeerView>,
    nearby: Vec<Nearby>,
}

fn status(app: &tauri::AppHandle) -> Result<Status, String> {
    let s = identity(app)?;
    let state = app.state::<LocalSync>();
    let port = state.running.lock().unwrap().as_ref().map(|r| r.port);
    let conns = state.conns.lock().unwrap();
    let peers = s.peers.iter().map(|p| PeerView { id: p.id.clone(), name: p.name.clone(), online: conns.get(&p.id).is_some_and(|c| !c.closed.load(Ordering::Relaxed)) }).collect();
    let nearby = state.nearby.lock().unwrap().values().filter(|(n, _)| !s.peers.iter().any(|p| p.id == n.id)).map(|(n, _)| n.clone()).collect();
    // The address the system would use to reach the network (no packet is sent).
    let address = port.and_then(|_| route()).map(|ip| ip.to_string());
    Ok(Status { enabled: port.is_some(), device_id: s.device_id, device_name: s.name, port, address, peers, nearby })
}

#[tauri::command]
pub fn local_sync_status(app: tauri::AppHandle) -> Result<Status, String> {
    status(&app)
}

#[tauri::command]
pub fn local_sync_set(app: tauri::AppHandle, on: bool) -> Result<Status, String> {
    let sync = app.state::<LocalSync>();
    let _guard = sync.lifecycle.lock().unwrap();
    if on { start(&app)? } else { stop(&app) }
    {
        let state = app.state::<crate::desktop::State>();
        let mut s = state.0.lock().unwrap();
        s.local_sync = on;
        crate::desktop::store(&app, &s);
    }
    status(&app)
}

#[tauri::command]
pub fn local_sync_rename(app: tauri::AppHandle, name: String) -> Result<Status, String> {
    let name = name.trim().chars().take(60).collect::<String>();
    if name.is_empty() {
        return Err("Give this computer a name.".into());
    }
    update_stored(&app, |s| s.name = name)?;
    status(&app)
}

#[derive(Serialize)]
pub struct PairStarted {
    session: u64,
    name: String,
}

/// Explains a failed connection: the reason decides what the person should check.
fn why_unreachable(e: Option<&std::io::Error>) -> String {
    use std::io::ErrorKind::*;
    let Some(e) = e else { return "That device did not answer. Is RemoNook open there with local sync on?".into() };
    let blocked_here = cfg!(target_os = "ios") && (matches!(e.kind(), PermissionDenied | NetworkUnreachable | HostUnreachable) || e.raw_os_error() == Some(65) || e.raw_os_error() == Some(1));
    if blocked_here {
        return "This iPad is not allowed to reach your local network. Open Settings → Privacy & Security → Local Network and turn on RemoNook, then try again.".into();
    }
    match e.kind() {
        ConnectionRefused => "That device refused the connection: RemoNook is not listening there. Open RemoNook on it and turn on local sync.".into(),
        TimedOut | WouldBlock => "That device did not answer within 4 seconds. Check that both are on the same Wi-Fi (not a guest network), that no VPN is on, and that the other device allows RemoNook through its firewall and has the app open on screen.".into(),
        _ => format!("Could not reach that device ({e}). Check the address and that both are on the same network."),
    }
}

/// Asks a nearby device (by id) or an address ("192.168.1.20:47914") to pair. The other device
/// then shows a code.
#[tauri::command]
pub async fn local_sync_pair_start(app: tauri::AppHandle, target: String) -> Result<PairStarted, String> {
    let sync = app.state::<LocalSync>();
    let generation = sync.generation.load(Ordering::Acquire);
    if sync.running.lock().unwrap().is_none() { return Err("Turn on local sync first.".into()); }
    let nearby = sync.nearby.lock().unwrap().get(&target).cloned();
    let addrs: Vec<SocketAddr> = match nearby {
        Some((_, a)) => a,
        None => {
            let t = if target.contains(':') { target.clone() } else { format!("{target}:{PREFERRED_PORT}") };
            t.to_socket_addrs().map_err(|_| "Enter an address such as 192.168.1.20".to_string())?.collect()
        }
    };
    let mut failure: Option<std::io::Error> = None;
    let mut found = None;
    for a in &addrs {
        match TcpStream::connect_timeout(a, Duration::from_secs(4)) {
            Ok(s) => { found = Some((s, *a)); break; }
            Err(e) => failure = Some(e),
        }
    }
    let (mut stream, reached) = found.ok_or_else(|| why_unreachable(failure.as_ref()))?;
    let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));
    stream.set_write_timeout(Some(Duration::from_secs(12))).map_err(err)?;
    let me = pair_hello(&app)?;
    stream.write_all(b"P").map_err(err)?;
    write_frame(&mut stream, &serde_json::to_vec(&me).map_err(err)?).map_err(err)?;
    let them: PairHello = serde_json::from_slice(&read_frame(&mut stream).map_err(|_| "That device did not answer.".to_string())?).map_err(err)?;
    if them.channel != me.channel {
        return Err("That device runs a different RemoNook (staging and production do not sync).".into());
    }
    let state = app.state::<LocalSync>();
    let _guard = state.lifecycle.lock().unwrap();
    if generation != state.generation.load(Ordering::Acquire) { return Err("Network changed. Start pairing again.".into()); }
    let session = state.next.fetch_add(1, Ordering::Relaxed) + 1;
    let mut pairing = state.pairing.lock().unwrap();
    pairing.retain(|_, p| p.started.elapsed() < PAIR_TIMEOUT);
    let address = Some(SocketAddr::new(reached.ip(), if them.port != 0 { them.port } else { reached.port() }).to_string());
    pairing.insert(session, Pending { stream, peer: Peer { id: them.id, name: them.name.clone(), public_key: them.public_key, address }, started: Instant::now() });
    Ok(PairStarted { session, name: them.name })
}

/// Finishes pairing with the code the other device shows.
#[tauri::command]
pub async fn local_sync_pair_finish(app: tauri::AppHandle, session: u64, code: String) -> Result<PeerView, String> {
    let code: String = code.chars().filter(|c| c.is_ascii_digit()).collect();
    if code.len() != 6 {
        return Err("Enter the 6-digit code shown on the other device.".into());
    }
    let state = app.state::<LocalSync>();
    let generation = state.generation.load(Ordering::Acquire);
    let Pending { mut stream, peer, .. } = state.pairing.lock().unwrap().remove(&session)
        .filter(|p| p.started.elapsed() < PAIR_TIMEOUT).ok_or("Pairing timed out. Start again.")?;
    let me = pair_hello(&app)?;
    let them = PairHello { id: peer.id.clone(), name: peer.name.clone(), public_key: peer.public_key.clone(), channel: me.channel.clone(), port: 0 };
    let _ = stream.set_read_timeout(Some(Duration::from_secs(20)));
    let result = pair_initiator(&mut stream, &me, &them, &code).map(|_| peer.clone());
    let _guard = state.lifecycle.lock().unwrap();
    if generation != state.generation.load(Ordering::Acquire) { return Err("Network changed. Start pairing again.".into()); }
    finish_pairing(&app, result)?;
    Ok(PeerView { id: peer.id, name: peer.name, online: false })
}

#[tauri::command]
pub fn local_sync_pair_cancel(app: tauri::AppHandle, session: u64) {
    if let Some(p) = app.state::<LocalSync>().pairing.lock().unwrap().remove(&session) {
        let _ = p.stream.shutdown(std::net::Shutdown::Both);
    }
}

#[tauri::command]
pub fn local_sync_unpair(app: tauri::AppHandle, id: String) -> Result<Status, String> {
    let state = app.state::<LocalSync>();
    let _guard = state.lifecycle.lock().unwrap();
    update_stored(&app, |s| s.peers.retain(|p| p.id != id))?;
    if let Some(c) = app.state::<LocalSync>().conns.lock().unwrap().remove(&id) {
        c.close();
    }
    status(&app)
}

/// Sends one message to a connected paired device.
#[tauri::command]
pub async fn local_sync_send(app: tauri::AppHandle, peer: String, data: String) -> Result<(), String> {
    let conn = app.state::<LocalSync>().conns.lock().unwrap().get(&peer).cloned().ok_or("not connected")?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut w = conn.writer.lock().unwrap();
        if conn.closed.load(Ordering::Acquire) { return Err("Connection closed".to_string()); }
        send_message(&mut *w, &conn.noise, data.as_bytes()).inspect_err(|_| conn.close())
    }).await.map_err(err)?
}

#[cfg(test)]
mod tests {
    #[test]
    fn every_platform_shares_one_channel_per_environment() {
        assert_eq!(super::channel_for(None, "com.remonook.ipad.staging"), "com.remonook.desktop.staging");
        assert_eq!(super::channel_for(None, "com.remonook.desktop.staging"), "com.remonook.desktop.staging");
        assert_eq!(super::channel_for(None, "com.remonook.ipad"), "com.remonook.desktop");
        assert_eq!(super::channel_for(None, "com.remonook.desktop"), "com.remonook.desktop");
        assert_eq!(super::channel_for(Some("com.remonook.desktop.staging"), "com.remonook.app"), "com.remonook.desktop.staging");
        assert_eq!(super::channel_for(Some(""), "com.remonook.ipad.staging"), "com.remonook.desktop.staging");
    }

    use super::*;

    #[test]
    fn fallback_dial_is_delayed_and_disconnect_invalidates_inflight_work() {
        assert!(should_dial("a", "b", Duration::ZERO));
        assert!(!should_dial("b", "a", Duration::from_secs(9)));
        assert!(should_dial("b", "a", Duration::from_secs(10)));
        let state = LocalSync::default();
        let (stream, mut remote) = pair_of_streams();
        state.pairing.lock().unwrap().insert(1, Pending {
            stream, peer: Peer {id:"other".into(), name:"Test".into(), public_key:String::new(), address:None},
            started:Instant::now(),
        });
        let old = state.generation.load(Ordering::Acquire);
        disconnect(&state);
        assert_ne!(old, state.generation.load(Ordering::Acquire));
        assert!(state.pairing.lock().unwrap().is_empty());
        remote.set_read_timeout(Some(Duration::from_secs(1))).unwrap();
        assert_eq!(remote.read(&mut [0]).unwrap(), 0);
    }

    #[test]
    fn damaged_identity_is_never_treated_as_a_first_launch() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("local-sync.json");
        assert!(read_identity(&path).unwrap().is_none());
        for bytes in ["{", r#"{"deviceId":"x","name":"x","privateKey":"x","publicKey":"x"}"#] {
            std::fs::write(&path, bytes).unwrap();
            assert!(read_identity(&path).is_err());
            assert_eq!(std::fs::read_to_string(&path).unwrap(), bytes);
        }
        assert!(read_identity(dir.path()).is_err());
    }

    #[test]
    fn legacy_migration_preserves_pairing_and_never_saves_a_failed_readback() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("local-sync.json");
        let pair = keypair();
        let mut s = Stored {device_id:random_hex(16).unwrap(), name:"My laptop".into(),
            private_key:B64.encode(&pair.private), public_key:B64.encode(&pair.public), disk_key:None,
            peers:vec![Peer {id:"other".into(), name:"Test".into(), public_key:B64.encode(keypair().public), address:None}]};
        save_to(&path, &s).unwrap();
        let before = std::fs::read(&path).unwrap();
        assert!(unlock(&mut s, "test", |_,_,_|Err("locked".into())).is_err());
        assert!(unlock(&mut s, "test", |_,_,_|Ok(vec![0;32])).is_err());
        assert_eq!(std::fs::read(&path).unwrap(), before);
        let mock = |label:&str, _: &[u8], store:bool| {
            assert!(label.starts_with("test.local-sync."));
            Ok(if store { b"reference".to_vec() } else { pair.private.clone() })
        };
        assert!(unlock(&mut s, "test", mock).unwrap());
        save_to(&path, &s).unwrap();
        assert!(!std::fs::read_to_string(&path).unwrap().contains(&s.private_key));
        let mut restored = read_identity(&path).unwrap().unwrap();
        assert!(unlock(&mut restored,"test",|_,_,_|Err("locked".into())).is_err());
        assert!(!unlock(&mut restored,"test",mock).unwrap());
        assert_eq!(restored.device_id,s.device_id);
        assert_eq!(restored.private_key,s.private_key);
        assert_eq!(restored.peers[0].public_key,s.peers[0].public_key);
        #[cfg(unix)] {
            use std::os::unix::fs::PermissionsExt;
            assert_eq!(path.metadata().unwrap().permissions().mode() & 0o077, 0);
        }
    }

    fn keypair() -> snow::Keypair {
        snow::Builder::new(NOISE.parse().unwrap()).generate_keypair().unwrap()
    }
    fn pair_of_streams() -> (TcpStream, TcpStream) {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let a = TcpStream::connect(l.local_addr().unwrap()).unwrap();
        let (b, _) = l.accept().unwrap();
        (a, b)
    }
    fn ph(id: &str, key: &[u8]) -> PairHello {
        PairHello { id: id.into(), name: id.into(), public_key: B64.encode(key), channel: "test".into(), port: 0 }
    }

    #[test]
    fn pairing_succeeds_only_with_the_right_code() {
        let (ka, kb) = (keypair(), keypair());
        let (a, b) = (ph("aaa", &ka.public), ph("bbb", &kb.public));
        for (typed, ok) in [("123456", true), ("123457", false)] {
            let (mut sa, mut sb) = pair_of_streams();
            let (a2, b2) = (a.clone(), b.clone());
            let t = std::thread::spawn(move || pair_responder(&mut sb, &b2, &a2, "123456"));
            let ra = pair_initiator(&mut sa, &a, &b, typed);
            drop(sa);
            let rb = t.join().unwrap();
            assert_eq!(ra.is_ok(), ok, "initiator with {typed}: {ra:?}");
            assert_eq!(rb.is_ok(), ok, "responder with {typed}: {rb:?}");
        }
    }

    #[test]
    fn sessions_are_encrypted_and_carry_large_messages() {
        let (ka, kb) = (keypair(), keypair());
        let (mut sa, mut sb) = pair_of_streams();
        let kb_private = kb.private.clone();
        let t = std::thread::spawn(move || {
            let (noise, id, key) = handshake(&mut sb, &kb_private, &Hello { id: "bbb".into(), channel: "test".into() }, false).unwrap();
            let noise = Mutex::new(noise);
            let got = receive_message(&mut sb, &noise).unwrap().unwrap();
            assert!(receive_message(&mut sb, &noise).unwrap().is_none(), "keep-alive");
            send_message(&mut sb, &noise, &got).unwrap();
            (id, key)
        });
        let (noise, id, key) = handshake(&mut sa, &ka.private, &Hello { id: "aaa".into(), channel: "test".into() }, true).unwrap();
        assert_eq!((id.as_str(), key), ("bbb", kb.public.clone()));
        let noise = Mutex::new(noise);
        let big: Vec<u8> = (0..250_000u32).map(|i| (i % 251) as u8).collect();
        send_message(&mut sa, &noise, &big).unwrap();
        let mut out = vec![0u8; 64];
        let n = noise.lock().unwrap().write_message(&[2], &mut out).unwrap();
        write_frame(&mut sa, &out[..n]).unwrap();
        assert_eq!(receive_message(&mut sa, &noise).unwrap().unwrap(), big);
        let (their_id, their_key) = t.join().unwrap();
        assert_eq!((their_id.as_str(), their_key), ("aaa", ka.public));
    }

    #[test]
    fn different_channels_do_not_connect() {
        let (ka, kb) = (keypair(), keypair());
        let (mut sa, mut sb) = pair_of_streams();
        let t = std::thread::spawn(move || handshake(&mut sb, &kb.private, &Hello { id: "b".into(), channel: "production".into() }, false).map(|_| ()));
        let r = handshake(&mut sa, &ka.private, &Hello { id: "a".into(), channel: "staging".into() }, true);
        assert!(r.is_err());
        assert!(t.join().unwrap().is_err());
    }
}
