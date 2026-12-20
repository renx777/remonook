import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Icon } from './icons';
import { useDeviceActivity } from './local-sync';
import { activeLocalWorkspace } from './workspaces';
import type { describeSync } from './local-activity';
import './sync-now.css';

type Signal = { get: () => { status: string; error: string; at?: number }; subscribe: (fn: () => void) => () => void };

export function ago(at: number, now = Date.now()) {
  if (!at) return 'not yet';
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Cloud sync for a signed-in account. */
export function CloudSyncNow({ signal, onSync, compact = false }: { signal: Signal; onSync: () => Promise<unknown> | void; compact?: boolean }) {
  const state = useSyncExternalStore(signal.subscribe, signal.get, signal.get);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(v => v + 1), 30000); return () => clearInterval(t); }, []);
  const syncing = state.status === 'Syncing…' || state.status === 'Connecting…';
  const ok = state.status === 'Synced' && !state.error;
  const label = state.error ? 'Not synced' : ok ? 'Synced' : syncing ? 'Syncing…' : 'Changes waiting';
  return <div className={`sync-now${compact ? ' is-compact' : ''}`} data-state={state.error ? 'error' : ok ? 'ok' : 'pending'}>
    <div className="sync-now-line"><Icon name={ok ? 'check' : 'refresh'} size={14} /><span>{label}</span><small>{state.at ? ago(state.at) : ''}</small></div>
    {state.error && <p className="sync-now-error">{state.error}</p>}
    <button type="button" disabled={syncing} onClick={() => void onSync()}><Icon name="refresh" size={14} />{syncing ? 'Syncing…' : 'Sync now'}</button>
  </div>;
}

export const openDevices = () => window.dispatchEvent(new CustomEvent('remo-open-settings', {detail:'desktop'}));

export function FileProgress({status}: {status: ReturnType<typeof describeSync>}) {
  const {files, percent, fileLabel} = status;
  if (!files.count) return null;
  return <div className="peer-files">
    <span>{fileLabel}</span><small>{percent}% of pending files by size</small>
    <progress aria-label="Saved portions of pending files" max={100} value={percent}/>
  </div>;
}

export function DeviceSyncNow({onManage = openDevices}: {onManage?: () => void}) {
  const activity = useDeviceActivity();
  const workspace = activeLocalWorkspace();
  if (!workspace?.peerSync) return null;
  const status = activity(workspace.id);
  return <div className="sync-now" data-state={status.state}>
    <div className="sync-now-line"><Icon name={status.state === 'ok' ? 'check' : 'refresh'} size={14}/>
      <span>{status.files.count && status.label === status.fileLabel ? 'Local sync' : status.label}</span>
      {!!status.peers.length && <small>{status.online}/{status.peers.length} online</small>}
    </div>
    <FileProgress status={status}/>
    <button type="button" onClick={onManage}>Manage devices</button>
  </div>;
}
