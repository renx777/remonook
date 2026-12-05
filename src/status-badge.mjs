// The small label on a collection cover (top right): what a Status Trait says, in three kinds.
//   done   ✓  Watched, Finished, Read, Done, Completed
//   queue  🔖 Watchlist, To watch, Plan to watch, To read, Planned, Wishlist
//   active ▶  Watching, Reading, Playing, In progress
// Other values show no label. The label keeps the person's own wording.
import {isWatchedStatus} from './lookup-progress.mjs';

const DONE=new Set(['watched','finished','read','done','completed','complete','played','listened','seen']);
const QUEUE=new Set(['watchlist','to watch','plan to watch','want to watch','to read','want to read','planned','wishlist','backlog','to play','to listen','queued','up next','later']);
const ACTIVE=new Set(['watching','reading','playing','listening','in progress','started','ongoing']);

/** {kind:'done'|'queue'|'active', label} for a Status value, or null. */
export function statusBadge(value){
 const label=String(value??'').trim().replace(/\s+/g,' ').slice(0,24);if(!label)return null;
 const key=label.toLocaleLowerCase();
 if(DONE.has(key)||isWatchedStatus(key))return {kind:'done',label};
 if(QUEUE.has(key))return {kind:'queue',label};
 if(ACTIVE.has(key))return {kind:'active',label};
 return null;
}
