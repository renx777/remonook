import { describeSync } from './local-activity';
import {LocalTransfers, hashOf, type Asset, type FileMessage} from './local-transfers';
// Local sync (desktop app): workspaces marked "Sync with my devices" sync directly with this
// person's paired devices on the same network. src-tauri/src/local_sync.rs pairs devices, finds
// them and carries encrypted messages; this engine decides what to send.
//
// Each device keeps its complete copy of a workspace as bucketed CRDT states (the same format as
// sync v3). Devices exchange per-bucket state vectors ("hello") and send each other only the
// updates the other lacks ("updates"), so edits made anywhere merge automatically, in any order,
// through any device that relays them. Attachments travel by content hash ("want" / "asset").
// Every synced workspace syncs in the background; the open one is also applied to the editor
// (useLocalSync below), through the same path as cloud sync.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { syncOperation, load, save, empty, getAssets, type Workspace } from './data-store';
import { lacks, validVectors } from './sync-peer.mjs';
import { ASSET_BUCKET, leafBucket, isBucket } from './sync-buckets.mjs';
import { activeLocalWorkspace, addPeerWorkspace, localWorkspaces, workspaceStorageName } from './workspaces';
import { desktopInvoke, desktopListen, isApp, isDesktop } from './desktop';

export type Transport = { send: (peer: string, data: string) => Promise<void> };

type Synced = { id: string; name: string; storage: string };
type Msg =
  | { t: 'workspaces'; list: { id: string; name: string }[] }
  | { t: 'hello'; ws: string; vectors: Record<string, string>; receipts?: true; echo?: true }
  | { t: 'updates'; ws: string; updates: Record<string, string>; receipt?: string }
  | { t: 'ack'; ws: string; receipt: string }
  | FileMessage;

const WS_ID = /^[a-z0-9]{8,32}$/;
const BOOK_BUCKET = leafBucket(JSON.stringify(['web','readingBooks']));
const BATCH = 4 * 1024 * 1024;

/** The attachment list in the form sync records it. */
export async function manifest(files: Map<string, Blob>): Promise<Asset[]> {
  const out: Asset[] = [];
  for (const [path, blob] of files) out.push({ path, hash: await hashOf(blob), size: blob.size, type: blob.type });
  return out.sort((a, b) => a.path.localeCompare(b.path));
}
export type EngineDeps = {
  /** Maximum wait for a durable batch acknowledgement. */
  receiptTimeoutMs?: number;
  fileTimeoutMs?: number;
  activity?: () => void;
  /** Workspaces this device syncs. */
  workspaces: () => Synced[];
  /** Adds a workspace another device syncs; returns it, or null when this device declines. */
  addWorkspace: (id: string, name: string) => Synced | null;
  /** New content arrived for a workspace (the open one is then applied to the editor). */
  received?: (storage: string) => void;
};

export class LocalSyncEngine {
  private online = new Set<string>();
  private lastSent = new Map<string, string>();
  readonly transfers: LocalTransfers;
  private queue: Promise<unknown> = Promise.resolve();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private matches = new Map<string, string>();
  private history = new Map<string, number>();
  private scanned = new Set<string>();
  private editing = new Set<string>();
  private saveState = new Map<string, string>();
  reportSave(ws: string, value: string) {
    this.saveState.set(ws, value);
    this.deps.activity?.();
  }
  saveStatus(ws: string) { return this.saveState.get(ws); }
  markEditing(ws: string) {
    this.editing.add(ws);
    this.deps.activity?.();
  }
  private historyKey(ws: string, peer: string) {
    return this.synced(ws)?.storage + ':notes-matched:' + peer;
  }

  progress(ws: string, peer: string) {
    const key = peer + '|' + ws;
    if (!this.history.has(key)) {
      let at = 0;
      try { at = Number(localStorage.getItem(this.historyKey(ws, peer))) || 0; } catch { /* optional history */ }
      this.history.set(key, at);
    }
    let pending = 0;
    for (const entry of this.pending.values()) if (entry.ws === ws && entry.peer === peer) pending++;
    const retrying = this.retries.has(peer);
    const saving = this.saveStatus(ws);
    const confirmed = (!saving || saving === 'Saved on this device') && this.online.has(peer) && !this.editing.has(ws) && !pending && !retrying && !this.timers.has(ws) &&
      this.matches.has(key) && this.matches.get(key) === this.lastSent.get(key);
    return {confirmed, pending, retrying, at: this.history.get(key)!};
  }

  private matched(peer: string, ws: string, vectors: Record<string,string>) {
    if (!this.online.has(peer) || !this.synced(ws)) return;
    const key = peer + '|' + ws, at = Date.now();
    this.matches.set(key, JSON.stringify(vectors));
    this.history.set(key, at);
    try { localStorage.setItem(this.historyKey(ws, peer), String(at)); } catch { /* optional history */ }
  }
  constructor(private transport: Transport, private deps: EngineDeps) {
    this.transfers = new LocalTransfers({
      peers: () => this.peers,
      enabled: w => this.synced(w.id)?.storage === w.storage,
      send: (peer, msg) => this.send(peer, msg),
      received: storage => this.deps.received?.(storage),
      timeout: deps.fileTimeoutMs,
      changed: deps.activity,
    });
  }

  // Only small receipt tokens are transient. The durable bucket states remain the
  // source for retries, including after a restart or a change of connection.
  private pending = new Map<string, { peer: string; ws: string; timer: ReturnType<typeof setTimeout> }>();
  private retries = new Map<string, ReturnType<typeof setTimeout>>();
  private delays = new Map<string, number>();

  private recover(peer: string, error: unknown) {
    console.warn('Local workspace exchange failed', error);
    this.retry(peer);
  }

  private retry(peer: string) {
    if (!this.online.has(peer) || this.retries.has(peer)) return;
    const delay = this.delays.get(peer) ?? 1000;
    this.delays.set(peer, Math.min(delay * 2, 30000));
    this.retries.set(peer, setTimeout(() => {
      this.retries.delete(peer);
      this.deps.activity?.();
      void this.reconcile(peer).catch(error => this.recover(peer, error));
    }, delay));
    this.deps.activity?.();
  }

  private async send(peer: string, msg: Msg) {
    if (!this.online.has(peer) || ('ws' in msg && !this.synced(msg.ws))) return false;
    try {
      await this.transport.send(peer, JSON.stringify(msg));
      return true;
    } catch {
      // Attachments have their own request loop. Failed control messages and
      // updates need a fresh vector exchange even if the socket stays online.
      if (msg.t !== 'asset' && msg.t !== 'want' && msg.t !== 'missing') this.retry(peer);
      return false;
    }
  }

  private forget(receipt: string) {
    const entry = this.pending.get(receipt);
    if (entry) clearTimeout(entry.timer);
    this.pending.delete(receipt);
    this.deps.activity?.();
  }

  private async deliver(peer: string, ws: string, updates: Record<string, string>, receipts = false) {
    const receipt = receipts ? crypto.randomUUID() : undefined;
    if (receipt) {
      const timer = setTimeout(() => {
        this.forget(receipt);
        if (this.synced(ws)) this.retry(peer);
      }, this.deps.receiptTimeoutMs ?? 10000);
      this.pending.set(receipt, { peer, ws, timer });
      this.deps.activity?.();
    }
    const sent = await this.send(peer, { t: 'updates', ws, updates, receipt });
    if (!sent && receipt) this.forget(receipt);
    return sent;
  }
  private synced(ws: string) { return this.deps.workspaces().find(w => w.id === ws) || null; }
  /** One message at a time per device, so storage operations never interleave. */
  private serial<T>(fn: () => Promise<T>): Promise<T> { const run = this.queue.then(fn, fn); this.queue = run.catch(() => {}); return run; }

  /** Makes sure a workspace has its sync copy. */
  async prepare(w: Synced) {
    const op = (o: string, a: any = {}) => syncOperation(o, a, w.storage);
    if ((await op('status')).initialized) return;
    let doc = await load(w.storage);
    if (!doc) doc = await save(null, empty(), 'initialize', undefined, false, [], undefined, w.storage);
    await op('initialize', { response: { revision: 0, updates: {} }, doc, assets: await manifest(await getAssets(w.storage)) });
    await op('peer-settle');
  }

  /** Paired devices that are connected now. New ones get the workspace list and a hello. */
  async setOnline(peers: string[], refresh = false) {
    const fresh = peers.filter(p => !this.online.has(p));
    const changed = fresh.length > 0 || peers.length !== this.online.size;
    this.online = new Set(peers);
    for (const key of this.matches.keys()) if (!this.online.has(key.split('|')[0])) this.matches.delete(key);
    this.deps.activity?.();
    if (changed || refresh) void this.transfers.connections();
    for (const p of [...this.lastSent.keys()]) if (!this.online.has(p.split('|')[0])) this.lastSent.delete(p);
    for (const [peer, timer] of this.retries) if (!this.online.has(peer)) {
      clearTimeout(timer);
      this.retries.delete(peer);
    }
    for (const peer of this.delays.keys()) if (!this.online.has(peer)) this.delays.delete(peer);
    for (const [id, entry] of this.pending) if (!this.online.has(entry.peer) || !this.synced(entry.ws)) this.forget(id);
    for (const peer of refresh ? this.online : fresh) {
      await this.reconcile(peer).catch(error => this.recover(peer, error));
    }
    for (const w of this.deps.workspaces()) if (fresh.length || !this.scanned.has(w.id)) {
      this.scanned.add(w.id);
      void this.transfers.scan(w);
    }
  }

  private async reconcile(peer: string) {
    const workspaces = this.deps.workspaces();
    // Older receivers process at most 200 entries per announcement.
    for (let i = 0; i < workspaces.length; i += 200) {
      const list = workspaces.slice(i, i + 200).map(({ id, name }) => ({ id, name }));
      if (!await this.send(peer, { t: 'workspaces', list })) return false;
    }
    for (const w of workspaces) await this.hello(peer, w, true);
    return true;
  }

  /** Rediscover missed workspace announcements as well as missing edits. */
  async resyncAll() {
    let asked = 0;
    for (const peer of this.online) if (await this.reconcile(peer)) asked++;
    return asked;
  }

  private async advertise(peer: string, ws: string, vectors: Record<string, string>, force: boolean) {
    const text = JSON.stringify(vectors), key = peer + '|' + ws;
    if (!force && this.lastSent.get(key) === text) return;
    if (await this.send(peer, { t: 'hello', ws, vectors, receipts: true, echo: true })) this.lastSent.set(key, text);
    else this.lastSent.delete(key);
    this.deps.activity?.();
  }

  /** Tells a device what this one has, so it sends what is missing (and asks for what it lacks). */
  private hello(peer: string, w: Synced, force = false) {
    return this.serial(async () => {
      if (!this.online.has(peer) || !this.synced(w.id)) return;
      await this.prepare(w);
      await this.advertise(peer, w.id, await syncOperation('peer-vectors', {}, w.storage), force);
    });
  }

  /** A workspace changed on this device (or received something to pass on): tell everyone. */
  changed(storage: string) {
    const w = this.deps.workspaces().find(x => x.storage === storage); if (!w) return;
    const prior = this.timers.get(w.id); if (prior) clearTimeout(prior);
    this.timers.set(w.id, setTimeout(() => {
      this.timers.delete(w.id);
      for (const peer of this.online) void this.hello(peer, w).catch(error => this.recover(peer, error)).finally(() => this.deps.activity?.());
    }, 250));
    this.deps.activity?.();
  }

  staged(ws: string) {
    this.editing.delete(ws);
    this.deps.activity?.();
  }

  async onMessage(peer: string, raw: string) {
    try { await this.receive(peer, raw); }
    catch (error) { this.recover(peer, error); }
    finally { this.deps.activity?.(); }
  }

  private async receive(peer: string, raw: string) {
    let msg: Msg; try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'workspaces') {
      if (!Array.isArray(msg.list)) return;
      const added: Synced[] = [];
      for (const item of msg.list.slice(0, 200)) {
        if (!item || !WS_ID.test(item.id) || this.synced(item.id)) continue;
        const w = this.deps.addWorkspace(item.id, String(item.name || ''));
        if (w) added.push(w);
      }
      // Forward only accepted additions. Repeated lists never trigger another broadcast.
      if (added.length) for (const other of this.online) {
        if (other !== peer) await this.send(other, { t: 'workspaces', list: added.map(({ id, name }) => ({ id, name })) });
        for (const w of added) await this.hello(other, w, true);
      }
      return;
    }
    if (!('ws' in msg) || !WS_ID.test(msg.ws)) return;
    const w = this.synced(msg.ws); if (!w) return;
    const op = (o: string, a: any = {}) => syncOperation(o, a, w.storage);
    if (msg.t === 'ack') {
      const pending = this.pending.get(msg.receipt);
      if (pending?.peer === peer && pending.ws === w.id) {
        this.forget(msg.receipt);
        this.delays.delete(peer);
      }
      return;
    }
    if (msg.t === 'hello') {
      if (!validVectors(msg.vectors)) return;
      await this.serial(async () => {
        await this.prepare(w);
        const updates: Record<string, string> = await op('peer-diff', { vectors: msg.vectors });
        const key = peer + '|' + w.id;
        if (Object.keys(updates).length) this.matches.delete(key);
        let batch: Record<string, string> = {}, size = 0;
        for (const [b, u] of Object.entries(updates)) {
          if (size && size + u.length > BATCH) {
            if (!await this.deliver(peer, w.id, batch, msg.receipts === true)) return;
            batch = {}; size = 0;
          }
          batch[b] = u; size += u.length;
        }
        if (size) await this.deliver(peer, w.id, batch, msg.receipts === true);
        // The other device has something this one lacks: answer with this device's vectors.
        const vectors = await op('peer-vectors');
        if (lacks(vectors, msg.vectors)) {
          this.matches.delete(key);
          await this.advertise(peer, w.id, vectors, true);
        } else if (!lacks(msg.vectors, vectors)) {
          this.matched(peer, w.id, vectors);
          // Answer a matching probe once. The reply carries no echo request.
          if (msg.echo === true && await this.send(peer, { t:'hello', ws:w.id, vectors, receipts:true }))
            this.lastSent.set(key, JSON.stringify(vectors));
        }
      });
      return;
    }
    if (msg.t === 'updates') {
      const updates = msg.updates;
      if (!updates || typeof updates !== 'object' || !Object.keys(updates).every(isBucket) || !Object.values(updates).every(u => typeof u === 'string')) return;
      await this.serial(async () => {
        await this.prepare(w);
        await op('receive', { response: { protocol: 3, revision: 0, updates } });
        await op('peer-settle');
      });
      // Acknowledge only after the receiver has persisted the merge.
      if (typeof msg.receipt === 'string' && msg.receipt.length <= 64)
        await this.send(peer, { t: 'ack', ws: w.id, receipt: msg.receipt });

      if (updates[ASSET_BUCKET] || updates[BOOK_BUCKET]) void this.transfers.scan(w);
      this.deps.received?.(w.storage);
      this.changed(w.storage);
      return;
    }
    if (msg.t === 'want' || msg.t === 'asset' || msg.t === 'missing')
      await this.transfers.receive(w, peer, msg);
  }

  get peers() { return [...this.online]; }
}

// ---------- the desktop app's engine ----------

type Status = { enabled: boolean; deviceId: string; deviceName: string; port: number | null; address: string | null; peers: { id: string; name: string; online: boolean }[]; nearby: { id: string; name: string; address: string }[] };
// UI listeners are separate from editor reconciliation. Rendering progress
// must never trigger another save, status IPC call or network exchange.
let network: Status | null = null, unavailable = false, version = 0;
const observers = new Set<() => void>();
const subscribe = (fn: () => void) => { observers.add(fn); return () => { observers.delete(fn); }; };
const snapshot = () => version;
let scheduled = false;
function activity() {
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => { scheduled = false; version++; for (const fn of observers) fn(); }, 100);
}
export function useDeviceNetwork() {
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return unavailable ? null : network;
}
export function useDeviceActivity() {
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return (ws: string) => describeSync(ws, network, engine, unavailable);
}

let engine: LocalSyncEngine | null = null, started = false;
const listeners = new Set<() => void>();
export const onLocalSyncChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const notify = () => { for (const fn of listeners) fn(); };

const syncedWorkspaces = (): Synced[] => localWorkspaces().filter(w => w.peerSync).map(w => ({ id: w.id, name: w.name, storage: workspaceStorageName(w) }));
export const localSyncEngine = () => engine;
let requestVersion = 0;
export async function localSyncStatus() {
  const request = ++requestVersion;
  try {
    const status = await desktopInvoke<Status>('local_sync_status');
    if (request === requestVersion) { network = status; unavailable = false; }
    return status;
  } catch (e) { if (request === requestVersion) unavailable = true; throw e; }
  finally { activity(); }
}

// Serialize native snapshots. A wake during an exchange needs a trailing
// forced reconciliation, even when the peer IDs stayed the same.
export function recoveryQueue(run: (force: boolean) => Promise<void>) {
  let active: Promise<void> | undefined, pending = false, force = false;
  return (wake = false) => {
    pending = true;
    force ||= wake;
    return active ??= Promise.resolve().then(async () => {
      try {
        while (pending) {
          const next = force;
          pending = force = false;
          await run(next);
        }
      } finally { active = undefined; }
    });
  };
}

/** Starts the desktop app's engine once (it runs for every synced workspace in the background). */
export function startLocalSync(received: (storage: string) => void) {
  if (!isApp() || started) return;
  started = true;
  engine = new LocalSyncEngine({ send: (peer, data) => desktopInvoke('local_sync_send', { peer, data }) }, {
    activity,
    workspaces: syncedWorkspaces,
    addWorkspace: (id, name) => { const w = addPeerWorkspace(id, name); notify(); return w ? { id: w.id, name: w.name, storage: workspaceStorageName(w) } : null; },
    received: storage => { notify(); received(storage); },
  });
  const refresh = recoveryQueue(async force => {
    try {
      const s = await localSyncStatus();
      await engine!.setOnline(s.enabled ? s.peers.filter(p => p.online).map(p => p.id) : [], force);
    } catch { /* localSyncStatus reports the failure to UI subscribers */ }
    notify();
  });
  const check = () => {
    if (!document.hidden || isDesktop()) void refresh(true);
  };
  void desktopListen<boolean | null>('local-sync-status', connected => void refresh(connected === true));
  void desktopListen('local-sync-resume', check);
  void desktopListen<{ peer: string; data: string }>('local-sync-message', ({ peer, data }) => void engine!.onMessage(peer, data));
  window.addEventListener('remo-workspaces', () => void refresh());
  // Suspended mobile WebViews catch up when visible again.
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', check);
  window.addEventListener('pageshow', check);
  window.setInterval(check, 60000);
  void refresh();
}

/** Announces a workspace that was just turned on for syncing to the connected devices. */
export async function announceWorkspaces() {
  if (!engine) return;
  await engine.resyncAll();
  for (const w of syncedWorkspaces()) void engine.transfers.scan(w);
}

// ---------- the open workspace ----------

type Host = {
  ready: boolean;
  revision?: number;
  get: () => { doc: Workspace | null; assets: Map<string, Blob> };
  flush: () => Promise<unknown>;
  canApply: () => boolean;
  selection?: () => any;
  apply: (doc: Workspace, assets: Map<string, Blob>, sync: { state: string; selection?: any }) => Promise<void>;
  attach: (files: Map<string, Blob>) => void;
  saveSignal?: { get: () => string; subscribe: (fn: () => void) => () => void };
  onStatus?: (status: string) => void;
};

export async function syncOpenWorkspace(eng: LocalSyncEngine, target: Synced, h: Host, defer: () => void) {
  const {storage} = target;
  const op = (o: string, a: any = {}) => syncOperation(o, a, storage);

  await h.flush();
  await eng.prepare(target);
  let local = h.get(); if (!local.doc) return;
  const stagedDoc = local.doc;
  const staged = await manifest(local.assets);
  const missing: Asset[] = await op('peer-stage', { doc: local.doc, assets: staged });
  await op('peer-settle');
  eng.changed(storage);
  if (h.get().doc === stagedDoc) eng.staged(target.id);
  await h.flush(); local = h.get();
  const inspected = await op('inspect', { doc: local.doc, assets: await manifest(local.assets) });
  if (!inspected.needsApply && !missing.length) { h.onStatus?.('Saved on this device'); return; }
  await eng.transfers.withFiles(async () => {
    const listed: Asset[] = inspected.needsApply ? inspected.assets : missing;
    const stored = await getAssets(storage);
    const files = new Map<string, Blob>();
    for (const a of listed) {
      const blob = local.assets.get(a.path) || stored.get(a.path);
      if (blob && blob.size === a.size && await hashOf(blob) === a.hash) files.set(a.path, blob);
      else {
        const replacement = stored.get(a.path);
        if (replacement && replacement !== blob && await hashOf(replacement) === a.hash) files.set(a.path, replacement);
      }
    }
    if (!inspected.needsApply) {
      // A late file must not replace the document, reset selection or change undo history.
      if (files.size) {
        if (h.get().doc !== local.doc) { defer(); return; }
        h.attach(files);
      }
      return;
    }
    await h.flush();
    if (!h.canApply() || h.get().doc !== local.doc) { defer(); return; }
    const selection = await op('selection', { state: inspected.state, selection: h.selection?.() });
    if (!(await op('current', { state: inspected.state })) || h.get().doc !== local.doc || !h.canApply()) { defer(); return; }
    await h.apply(inspected.doc, files, { state: inspected.state, selection });
    if (files.size < listed.length) void eng.transfers.scan(target);
    h.onStatus?.(files.size < listed.length ? 'Waiting for attachments' : 'Saved on this device');
  });
}

/** Keeps the open workspace in step with its sync copy: records local edits for other devices
 and applies what they sent, the same way cloud sync does. */
export function useLocalSync(host: Host) {
  const latest = useRef(host); latest.current = host;
  const busy = useRef(false), again = useRef(false), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const w = activeLocalWorkspace(), active = isApp() && !!w?.peerSync;
  const storage = w ? workspaceStorageName(w) : '';
  const run = useRef<() => Promise<void>>(async () => {});
  run.current = async () => {
    const h = latest.current, eng = engine;
    if (!active || !h.ready || !eng || !w) return;
    if (busy.current) { again.current = true; return; }
    busy.current = true; again.current = false;
    try {
      await syncOpenWorkspace(eng, {id:w.id, name:w.name, storage}, h, () => { again.current = true; });
    } catch (e: any) {
      if (!e?.deferred) console.warn('local sync', e);
      again.current = true;
    } finally {
      busy.current = false;
      if (again.current) { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => void run.current(), 1500); }
    }
  };
  useEffect(() => {
    if (!active) return;
    startLocalSync(s => { if (s === storage) void run.current(); });
    return onLocalSyncChange(() => void run.current());
  }, [active, storage]);
  useEffect(() => {
    const signal = host.saveSignal;
    if (!active || !w || !signal) return;
    const update = () => engine?.reportSave(w.id, signal.get());
    update();
    return signal.subscribe(update);
  }, [active, w?.id, host.saveSignal]);
  useEffect(() => {
    if (!active || !host.ready || !w) return;
    engine?.markEditing(w.id);
    const t = setTimeout(() => void run.current(), 400);
    return () => clearTimeout(t);
  }, [active, host.ready, host.revision, w?.id]);
}
