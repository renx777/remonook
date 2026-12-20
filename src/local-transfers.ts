// Background local Wi-Fi file transport. A pull requests one bounded part.
// Old senders ignore offset and return a complete asset. Old receivers omit it.
import {digest, getAssets, peerAsset, peerParts, putAssets, syncOperation} from './data-store';
import {localBookFiles, localBookManifest, restoreLocalBook, isBookPath} from './local-books';

export type Asset = { path: string; hash: string; size: number; type: string };
type Workspace = { id: string; storage: string };
export type FileMessage =
  | { t: 'want'; ws: string; hashes: string[]; offset?: number; path?: string }
  | { t: 'missing'; ws: string; hash: string; offset: number }
  | { t: 'asset'; ws: string; hash: string; type: string; data: string; offset?: number };

const PART = 512 * 1024, LIMIT = 64 * 1024 * 1024, LEGACY = 47 * 1024 * 1024;
const HASH = /^[a-f0-9]{64}$/;
const valid = (a: Asset) => HASH.test(a.hash) && Number.isSafeInteger(a.size) && a.size >= 0 && a.size <= LIMIT;
const hashes = new WeakMap<Blob, string>();
export async function hashOf(blob: Blob) {
  let h = hashes.get(blob);
  if (!h) { h = await digest(await blob.arrayBuffer()); hashes.set(blob, h); }
  return h;
}
async function encode(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
function decode(data: string) {
  const bin = atob(data), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes]);
}

// Only complete, contiguous non-final parts are saved. The final part can be
// requested again if the process stops before the verified file is committed.
const prefix = 'peer-part:';
const range = (hash: string) => IDBKeyRange.bound(prefix + hash, prefix + hash + '~');
const read = <T>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
const books = async (w: Workspace) => ({web:{readingBooks:await syncOperation('peer-books', {}, w.storage)}});
const assets = (w: Workspace): Promise<Asset[]> => syncOperation('peer-assets', {}, w.storage);

type Job = {
  w: Workspace; asset: Asset; offset: number; tried: Set<string>;
  peer?: string; timer?: ReturnType<typeof setTimeout>;
};
type Hooks = {
  peers: () => string[];
  enabled: (w: Workspace) => boolean;
  send: (peer: string, msg: FileMessage) => Promise<boolean>;
  received: (storage: string) => void;
  timeout?: number;
  changed?: () => void;
};

export class LocalTransfers {
  private jobs = new Map<string, Job>();
  private sources = new Map<string, Blob>();
  private queue = Promise.resolve();
  private commits = Promise.resolve();
  constructor(private hooks: Hooks) {}

  // Serialize only file publication with editor adoption, never network waits.
  withFiles(fn: () => Promise<void>) {
    const result = this.commits.then(fn);
    this.commits = result.catch(() => {});
    return result;
  }

  progress(ws: string) {
    const files = {count:0, active:0, bytes:0, total:0};
    for (const job of this.jobs.values()) if (job.w.id === ws) {
      files.count++;
      if (job.peer) files.active++;
      files.bytes += job.offset;
      files.total += job.asset.size;
    }
    return files;
  }

  private enqueue(fn: () => Promise<void>) {
    this.queue = this.queue.then(fn).catch(error => console.warn('Local attachment sync failed', error))
      .finally(() => this.hooks.changed?.());
    return this.queue;
  }

  private clear(job: Job) {
    clearTimeout(job.timer);
    job.timer = undefined;
    job.peer = undefined;
  }

  connections() {
    return this.enqueue(async () => {
      this.sources.clear();
      for (const [key, job] of this.jobs) {
        if (!this.hooks.enabled(job.w)) {
          this.clear(job);
          this.jobs.delete(key);
        } else if (!job.peer || !this.hooks.peers().includes(job.peer)) {
          this.clear(job);
          job.tried.clear();
        }
      }
      await this.pump();
    });
  }

  scan(w: Workspace) {
    return this.enqueue(async () => {
      if (!this.hooks.enabled(w) || !(await syncOperation('status', {}, w.storage)).initialized) return;
      const listed = await assets(w), files = await getAssets(w.storage), doc = await books(w);
      listed.push(...localBookManifest(doc));
      for (const [path, blob] of await localBookFiles(doc, w.storage)) files.set(path, blob);
      const missing = new Map<string, Asset>();
      for (const a of listed) {
        const file = files.get(a.path);
        if (valid(a) && (!file || file.size !== a.size || await hashOf(file) !== a.hash)) missing.set(a.hash, a);
      }
      for (const [key, job] of this.jobs) if (job.w.id === w.id && !missing.has(job.asset.hash)) {
        this.clear(job);
        this.jobs.delete(key);
      }
      const counts = new Map<string, number>();
      await peerParts(w.storage, async store => {
        for (const key of await read(store.getAllKeys(range('')))) {
          const hash = String(key).slice(prefix.length, prefix.length + 64);
          if (!missing.has(hash)) store.delete(key);
          else counts.set(hash, (counts.get(hash) || 0) + 1);
        }
      });
      for (const [hash, asset] of missing) {
        const key = w.id + hash;
        if (!this.jobs.has(key)) {
          let offset = (counts.get(hash) || 0) * PART;
          if (offset && offset >= asset.size) {
            await peerParts(w.storage, async store => { store.delete(range(hash)); });
            offset = 0;
          }
          this.jobs.set(key, { w, asset, offset, tried: new Set() });
        }
      }
      await this.pump();
    });
  }

  private async pump() {
    if (!this.hooks.peers().length) return;
    let busy = 0;
    for (const job of this.jobs.values()) if (job.peer) busy++;
    for (const [key, job] of this.jobs) {
      if (busy >= 3) break;
      if (job.timer || !this.hooks.enabled(job.w)) continue;
      const peer = this.hooks.peers().find(p => !job.tried.has(p));
      if (peer) {
        job.peer = peer;
        job.tried.add(peer);
        busy++;
      }
      const timer = job.timer = setTimeout(() => void this.enqueue(async () => {
        if (job.timer !== timer || this.jobs.get(key) !== job) return;
        this.clear(job);
        if (!peer) job.tried.clear();
        await this.pump();
      }), peer ? this.hooks.timeout ?? 10000 : 30000);
      if (peer) await this.hooks.send(peer, {t:'want', ws:job.w.id, hashes:[job.asset.hash], path:job.asset.path, offset:job.offset});
    }
  }

  receive(w: Workspace, peer: string, msg: FileMessage) {
    if (msg.t === 'want') return this.serve(w, peer, msg);
    return this.enqueue(async () => {
      const key = w.id + msg.hash, job = this.jobs.get(key);
      if (!job || peer !== job.peer || !this.hooks.enabled(w)) return;
      if (msg.offset !== undefined && msg.offset !== job.offset) return;
      this.clear(job);
      try {
        if (msg.t === 'missing') return;
        const legacy = msg.offset === undefined;
        const length = legacy ? job.asset.size : Math.min(PART, job.asset.size - job.offset);
        if (typeof msg.data !== 'string' || msg.data.length !== 4 * Math.ceil(length / 3)) return;
        const part = decode(msg.data);
        if (part.size !== length) return;
        if (!legacy && job.offset + length < job.asset.size) {
          await peerParts(w.storage, async store => {
            store.put(part, prefix + msg.hash + ':' + String(job.offset).padStart(9, '0'));
          });
          job.offset += length;
          // Stay on a working source instead of timing out on the first peer for every part.
          job.tried.delete(peer);
          return;
        }
        const parts = legacy || !job.offset ? [] : await peerParts(w.storage, store => read(store.getAll(range(msg.hash))));
        const blob = new Blob([...parts, part], {type:job.asset.type});
        if (blob.size === job.asset.size && await hashOf(blob) === msg.hash) {
          await this.withFiles(async () => {
            if (!this.hooks.enabled(w)) return;
            const current = (await assets(w)).filter(a => a.hash === msg.hash && a.size === blob.size);
            if (current.length) await putAssets(new Map(current.map(a => [a.path, blob])), w.storage);
            const doc = await books(w);
            for (const b of localBookManifest(doc)) if (b.hash === msg.hash) await restoreLocalBook(doc, w.storage, b.path, blob);
          });
          this.jobs.delete(key);
          this.hooks.received(w.storage);
        }
        // A failed final digest also invalidates the previously saved prefix.
        if (job.offset) await peerParts(w.storage, async store => { store.delete(range(msg.hash)); });
        job.offset = 0;
      } finally { await this.pump(); }
    });
  }

  private async serve(w: Workspace, peer: string, msg: Extract<FileMessage, {t:'want'}>) {
    const {offset} = msg;
    if (!Array.isArray(msg.hashes) || (offset !== undefined &&
        (!Number.isSafeInteger(offset) || offset < 0 || offset >= LIMIT || offset % PART))) return;
    const wanted = new Set(msg.hashes.slice(0, offset === undefined ? 500 : 1).filter(h => HASH.test(h)));
    if (!wanted.size) return;
    let files: Map<string, Blob> | undefined;
    for (const hash of wanted) {
      const key = w.id + hash;
      let file = this.sources.get(key);
      if (!file && typeof msg.path === 'string' && !isBookPath(msg.path)) {
        const candidate = await peerAsset(w.storage, msg.path);
        if (candidate && candidate.size <= LIMIT && await hashOf(candidate) === hash) file = candidate;
      }
      if (!file) {
        if (!files) {
          files = offset === undefined || !msg.path ? await getAssets(w.storage) : new Map();
          if (!msg.path || isBookPath(msg.path)) for (const [path, blob] of await localBookFiles(await books(w), w.storage)) files.set(path, blob);
        }
        for (const [path, blob] of files) {
          if (blob.size <= LIMIT && (isBookPath(path) ? path.slice(6,70) : await hashOf(blob)) === hash) { file = blob; break; }
        }
      }
      if (!file || (offset && offset >= file.size)) {
        if (offset !== undefined) await this.hooks.send(peer, {t:'missing', ws:w.id, hash, offset});
        continue;
      }
      if (offset === undefined && file.size > LEGACY) continue;
      const part = offset === undefined ? file : file.slice(offset, offset + PART);
      if (offset !== undefined && offset + PART < file.size) {
        if (this.sources.size >= 4) this.sources.delete(this.sources.keys().next().value!);
        this.sources.set(key, file);
      } else this.sources.delete(key);
      await this.hooks.send(peer, {t:'asset', ws:w.id, hash, type:file.type, data:await encode(part), offset});
    }
  }
}
