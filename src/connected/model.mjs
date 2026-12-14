// Connected Projects: normalized records shared by every adapter (docs/orchestration/CONTRACTS.md).
// Pure module: no network, storage, DOM, clock or randomness. Repository text is untrusted data.

export const VALIDITY=['valid','malformed','rejected','edited','unauthorized','unsupported'];
export const SEVERITY={blocker:0,attention:1,info:2};
export const WARNING_KINDS={
 'unacknowledged':'attention','unanswered-question':'attention','blocked':'blocker','overlap':'attention',
 'stale-review':'attention','stale-checkpoint':'attention','head-changed':'attention','check-failed':'attention',
 'check-unknown':'info','closed-with-open-task':'attention','milestone-due':'info','edited-event':'attention',
 'malformed-event':'info','unauthorized-event':'attention','protocol-conflict':'attention','partial-data':'info',
};
export const SUMMARY_LIMIT=500;

const REPO=/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const positive=n=>Number.isSafeInteger(n)&&n>0;

/** Plain text for display: control characters removed, whitespace collapsed, bounded. */
export function plainSummary(text,max=SUMMARY_LIMIT){
 const clean=String(text??'').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]+/g,' ').replace(/\s+/g,' ').trim();
 return clean.length>max?clean.slice(0,max-1)+'…':clean;
}

/** Source links are built from IDs only, never copied from content. Anything unexpected gives null. */
export function githubUrl(repo,{number,commentId}={}){
 if(typeof repo!=='string'||!REPO.test(repo)||repo.split('/')[1].startsWith('.'))return null;
 const base='https://github.com/'+repo;
 if(number===undefined)return base;
 if(!positive(number))return null;
 if(commentId===undefined)return base+'/issues/'+number;
 return positive(commentId)?base+'/issues/'+number+'#issuecomment-'+commentId:null;
}

/** A stable warning: the key depends only on kind and evidence, so refreshes and replays never duplicate it. */
export function warning(kind,message,evidence=[],severity=WARNING_KINDS[kind]){
 if(!WARNING_KINDS[kind])throw Error('Unknown warning kind '+kind);
 const ids=[...new Set(evidence.map(String))].sort();
 return {key:kind+':'+ids.join(','),kind,severity:severity||'info',message:plainSummary(message,300),evidence:ids};
}

export function sortWarnings(list){
 const unique=new Map();
 for(const w of list)if(!unique.has(w.key))unique.set(w.key,w);
 return [...unique.values()].sort((a,b)=>SEVERITY[a.severity]-SEVERITY[b.severity]||a.key.localeCompare(b.key));
}

/** Maps a harness rejection reason to a validity (CONTRACTS.md, REMONOOK/1 mapping table). */
const REASONS=[
 [/^Unverified contributor/,'unauthorized'],
 [/^Edited event/,'edited'],
 [/^(Competing claim by|Wrong owner for|Acknowledgement by wrong recipient|Unknown reply target|Handoff missing, superseded or addressed elsewhere|PR does not match thread|Claim must match assignment|Invalid assignment|Duplicate event ID)/,'rejected'],
];
export function validityFor(reason){
 for(const [pattern,validity] of REASONS)if(pattern.test(reason))return validity;
 return 'malformed';
}
export const warningKindFor=validity=>({unauthorized:'unauthorized-event',edited:'edited-event',rejected:'protocol-conflict',malformed:'malformed-event'})[validity]||'malformed-event';

/** Splits a harness per-event warning ("Comment 9005 · Unverified contributor" or "e5 · …"). */
export function eventWarning(text){
 const m=/^(?:Comment )?([\w-]+) · (.+)$/.exec(text);
 return m?{id:m[1],reason:m[2]}:null;
}

export const lower=kind=>String(kind||'').toLowerCase();
