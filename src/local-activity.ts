// Presentation is based on confirmed note vectors and receiver-side file jobs.
// A connection, a button press or one batch receipt never confirms a workspace.
export type Network = { enabled: boolean; peers: { id: string; name: string; online: boolean }[] };
export type PeerProgress = { confirmed: boolean; pending: number; retrying: boolean; at: number };
export type Files = { count: number; active: number; bytes: number; total: number };
type Source = {
  saveStatus?: (ws: string) => string | undefined;
  progress: (ws: string, peer: string) => PeerProgress;
  transfers: { progress: (ws: string) => Files };
};
export function describeSync(ws: string, network: Network | null, source: Source | null, failed = false) {
  const peers = (network?.peers ?? []).map(p => ({...p, ...source?.progress(ws, p.id)}));
  const online = peers.filter(p => p.online);
  const pending = peers.reduce((sum,p) => sum + (p.pending || 0), 0);
  const files = source?.transfers.progress(ws) ?? { count:0, active:0, bytes:0, total:0 };
  const percent = files.total ? Math.floor(files.bytes * 100 / files.total) : 0;
  const fileLabel = files.count ? (files.active ? 'Downloading' : 'Waiting for') + ' ' + files.count +
    (files.count === 1 ? ' file' : ' files') : '';
  const result = (label: string, state: 'ok'|'pending'|'local'|'error') =>
    ({ label, state, files, fileLabel, percent, peers, pending, online: online.length });
  const save = source?.saveStatus?.(ws);
  if (save === 'Storage unavailable' || save === 'Changes not saved') return result(save, 'error');
  if (save === 'Saving…') return result(save, 'pending');
  if (failed) return result('Status unavailable', 'error');
  if (!network) return result('Checking devices…', 'local');
  if (!network.enabled) return result('Local sync off', 'local');
  if (!peers.length) return result('Pair a device', 'local');
  if (online.some(p => p.retrying)) return result('Retrying sync…', 'pending');
  if (pending) return result('Sending changes…', 'pending');
  if (files.count) return result(fileLabel, 'pending');
  if (!online.length) return result('Devices offline', 'local');
  if (online.some(p => !p.confirmed)) return result('Awaiting confirmation', 'pending');
  if (online.length < peers.length) return result(online.length + ' of ' + peers.length + ' online', 'local');
  return result('Notes in sync', 'ok');
}
