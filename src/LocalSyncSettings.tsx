// Settings → Desktop → Devices: local sync between this person's devices on the same network,
// and the pairing window shown when another device asks to pair.
import React, { useEffect, useRef, useState } from 'react';
import { desktopInvoke, desktopListen } from './desktop';
import { localSyncStatus, useDeviceActivity, useDeviceNetwork } from './local-sync';
import { localWorkspaces } from './workspaces';
import { FileProgress, ago } from './SyncNow';
import {confirmAction} from './confirm-action';

const message = (e: unknown) => e instanceof Error ? e.message : String(e);

export function LocalSyncSettings() {
  const status = useDeviceNetwork();
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [pairing, setPairing] = useState<{ session: number; name: string } | null>(null), [code, setCode] = useState(''), [address, setAddress] = useState('');
  const [name, setName] = useState<string | null>(null), [incoming, setIncoming] = useState<{ name: string; code: string } | null>(null);
  const [, tick] = useState(0);
  const refresh = () => localSyncStatus().catch(e => setError(message(e)));
  useEffect(() => {
    void refresh();
    const stops = [
      desktopListen('local-sync-paired', () => { setIncoming(null); void refresh(); }),
      desktopListen('local-sync-pair-failed', () => setIncoming(null)),
      desktopListen<{ name: string; code: string }>('local-sync-pair-request', r => setIncoming(r))];
    const clock = setInterval(() => tick(value => value + 1), 30000);
    return () => { clearInterval(clock); for (const s of stops) void s.then(stop => stop()); };
  }, []);
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError(message(e)); } finally { setBusy(false); void refresh(); } };
  const activity = useDeviceActivity();
  const synced = localWorkspaces().filter(w => w.peerSync);
  const workspaces = synced.map(w => ({...w, status:activity(w.id)}));
  return <section className="peer-settings" aria-label="Local sync">
    <h4>Local sync</h4>
    <p className="ai-apps-muted">Share selected workspaces directly with paired devices on the same network. Transfers are encrypted.</p>
    {error && <p className="ai-apps-error" role="alert">{error}</p>}
    <label className="ai-apps-access"><input type="checkbox" aria-label="Local sync on this device" disabled={!status || busy} checked={!!status?.enabled} onChange={e => void act(() => desktopInvoke('local_sync_set', { on: e.target.checked }))} />
      <span><strong>{status?.deviceName || 'This device'}</strong><small>{!status ? 'Checking status…' : status.enabled ? status.address ? status.address + (status.port && status.port !== 47914 ? ':' + status.port : '') : 'Waiting for a network address' : 'Local sync off'}</small></span></label>
    {status && <div className="local-sync-device">
      {name === null
        ? <button type="button" onClick={() => setName(status.deviceName)}>Rename this device</button>
        : <form onSubmit={e => { e.preventDefault(); void act(() => desktopInvoke('local_sync_rename', { name })).then(() => setName(null)); }}>
          <label>Name of this device <input value={name} maxLength={60} autoFocus onChange={e => setName(e.target.value)} /></label>
          <button type="submit" className="primary" disabled={busy || !name.trim()}>Save</button> <button type="button" onClick={() => setName(null)}>Cancel</button>
        </form>}
    </div>}
    {incoming && <div className="local-sync-incoming" role="status">
      <p><strong>{incoming.name}</strong> wants to sync with this device. Type this code on {incoming.name}:</p>
      <p className="local-sync-code">{incoming.code.slice(0, 3)} {incoming.code.slice(3)}</p>
    </div>}
    {status?.enabled && <>
      <h4>Devices <small>{status.peers.filter(p=>p.online).length} of {status.peers.length} online</small></h4>
      {!!status.peers.length && <ul className="peer-rows">{status.peers.map(p => {
        const states = workspaces.flatMap(w=>w.status.peers.filter(row=>row.id===p.id));
        const last = Math.max(0,...states.map(row=>row.at || 0));
        return <li key={p.id}>
          <span className="peer-indicator" data-online={p.online}/>
          <div><strong>{p.name}</strong><small>{p.online ? 'Connected' : 'Offline'}
            {last > 0 && <time dateTime={new Date(last).toISOString()} title={new Date(last).toLocaleString()}> · Notes last matched {ago(last)}</time>}
          </small></div>
          <button type="button" disabled={busy} onClick={async () => { if (await confirmAction({ title: `Stop syncing with ${p.name}?`, message: 'Notes already synced stay on both devices.', confirm: 'Remove', danger: true })) void act(() => desktopInvoke('local_sync_unpair', { id: p.id })); }} aria-label={'Remove ' + p.name}>Remove</button></li>;
        })}</ul>}
      <details className="peer-pair" open={!status.peers.length || !!pairing}>
      <summary>Pair a device</summary>
      {pairing ? <form className="local-sync-pair" onSubmit={e => { e.preventDefault(); void act(async () => { await desktopInvoke('local_sync_pair_finish', { session: pairing.session, code }); setPairing(null); setCode(''); }); }}>
          <p>A 6-digit code is now showing on <strong>{pairing.name}</strong> (in a window on top, and in its Settings → Desktop, or This device on a phone). Type it here.</p>
          <input inputMode="numeric" autoComplete="one-time-code" aria-label="Pairing code" placeholder="123 456" value={code} maxLength={7} autoFocus onChange={e => setCode(e.target.value)} />
          <div><button type="submit" className="primary" disabled={busy || code.replace(/\D/g, '').length !== 6}>{busy ? 'Pairing…' : 'Pair'}</button> <button type="button" onClick={() => { void desktopInvoke('local_sync_pair_cancel', { session: pairing.session }); setPairing(null); setCode(''); }}>Cancel</button></div>
        </form>
        : <>
          <p className="ai-apps-muted">Open RemoNook on the other device and turn on local sync there too. It appears here when it is on the same network.</p>
          {!status.nearby.length ? <p className="ai-apps-muted">Looking for devices…</p>
            : <ul className="ai-apps-list">{status.nearby.map(n => <li key={n.id}><span><strong>{n.name}</strong><small>{n.address}</small></span>
              <button type="button" className="primary" disabled={busy} onClick={() => void act(async () => setPairing(await desktopInvoke('local_sync_pair_start', { target: n.id })))}>Pair</button></li>)}</ul>}
          <details><summary>Not listed? Pair by address</summary>
            <form onSubmit={e => { e.preventDefault(); void act(async () => setPairing(await desktopInvoke('local_sync_pair_start', { target: address.trim() }))); }}>
              <p className="ai-apps-muted">Some networks hide devices from each other. Enter the other device's address, shown in its Settings → Desktop (This device on a phone).</p>
              <input aria-label="Address of the other device" placeholder="192.168.1.20" value={address} onChange={e => setAddress(e.target.value)} />
              <button type="submit" disabled={busy || !address.trim()}>Pair</button>
            </form>
          </details>
        </>}
      </details>
      <h4>Shared workspaces</h4>
      {!workspaces.length ? <p className="ai-apps-muted">Choose <strong>Sync with my devices</strong> in a workspace’s menu to share it.</p>
        : <div className="peer-workspaces">{workspaces.map(w =>
          <details key={w.id}>
            <summary><strong>{w.name}</strong><small>{w.status.label}</small></summary>
            <FileProgress status={w.status}/>
            {w.status.peers.map(p => <div key={p.id} className="peer-match"><span>{p.name}</span>
              <small>{!p.online ? 'Offline' : p.retrying ? 'Retrying' : p.pending ? p.pending + (p.pending === 1 ? ' batch pending' : ' batches pending') : p.confirmed ? 'Notes in sync' : 'Unconfirmed'}
              {!!p.at && <time title={new Date(p.at).toLocaleString()}> · Last matched {ago(p.at)}</time>}</small>
            </div>)}
          </details>)}</div>}
    </>}
  </section>;
}

/** Shown on this device when another one asks to pair: the code to type there. */
export function LocalSyncPairing() {
  const [request, setRequest] = useState<{ name: string; code: string } | null>(null), [result, setResult] = useState('');
  useEffect(() => {
    const stops = [
      desktopListen<{ name: string; code: string }>('local-sync-pair-request', r => { setResult(''); setRequest(r); }),
      desktopListen<{ name: string }>('local-sync-paired', r => { setResult(`Paired with ${r.name}. Turn on “Sync with my devices” for a workspace to share it.`); }),
      desktopListen<{ message: string }>('local-sync-pair-failed', r => { setResult(r.message || 'Pairing did not finish.'); }),
    ];
    return () => { for (const s of stops) void s.then(stop => stop()); };
  }, []);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current; if (!d) return; if (request && !d.open) d.showModal(); if (!request && d.open) d.close(); }, [request]);
  return <dialog ref={box} className="local-sync-request" aria-label="Pair a device" onClose={() => setRequest(null)}>
    {request && <div className="local-sync-request-card">
      {result ? <><p>{result}</p><button type="button" className="primary" onClick={() => setRequest(null)}>Done</button></>
        : <><p><strong>{request.name}</strong> wants to sync with this device.</p>
          <p>Type this code on {request.name}:</p>
          <p className="local-sync-code" aria-live="polite">{request.code.slice(0, 3)} {request.code.slice(3)}</p>
          <p className="ai-apps-muted">If you did not start this, close this window. Nothing is shared without the code.</p>
          <button type="button" onClick={() => setRequest(null)}>Close</button></>}
    </div>}
  </dialog>;
}
