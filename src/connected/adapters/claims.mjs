// Shared mapping for protocols that use the harness claim → handoff → takeover state machine
// (REMONOOK/1 and RN2). Each adapter still runs its own protocol code; this only translates results.
import {warning,lower} from '../model.mjs';

/** Translates one harness task state into a TaskState plus deterministic warnings. */
export function taskResult(state,{task,url,eventSource}){
 const warnings=[],evidence=state.latest?[eventSource(state.latest)]:[];
 if(state.status==='awaiting takeover'&&state.handoff)
  warnings.push(warning('unacknowledged',`Task ${task}: handoff from ${state.handoff.from} to ${state.handoff.to} awaits TAKEOVER.`,[eventSource(state.handoff)]));
 if(state.status==='blocked')warnings.push(warning('blocked',`Task ${task}: ${state.owner} reported a blocker.`,evidence));
 return {
  task:String(task),url,status:state.status,owner:state.owner||null,paths:state.paths||[],
  snapshot:state.snapshot||null,handoff:state.handoff?{from:state.handoff.from,to:state.handoff.to,pr:state.handoff.pr,head:state.handoff.head}:null,
  warnings,
 };
}

/** Task-level harness warnings (not tied to one event) as warning kinds. */
export function taskWarning(text,task,evidence){
 const kind=/head changed|PR closed or changed|Recheck before continuing/i.test(text)?'head-changed'
  :/PR head unverified/i.test(text)?'partial-data'
  :/24 ?h/i.test(text)?'stale-checkpoint'
  :/^Overlaps /.test(text)?'overlap'
  :/beyond planned scope|base differs/i.test(text)?'overlap'
  :/No valid assignment/i.test(text)?'unacknowledged'
  :'protocol-conflict';
 const message=kind==='partial-data'?'PR head not checked against GitHub in this offline view.':text;
 return warning(kind,`Task ${task}: ${message}`,evidence);
}

/** Questions with no later valid event from their addressee in the same task. */
export function unansweredQuestions(events){
 const out=[];
 for(const [i,q] of events.entries()){
  if(q.kind!=='question')continue;
  const answered=events.slice(i+1).some(e=>e.task===q.task&&q.to.includes(e.from));
  if(!answered)out.push(warning('unanswered-question',`Task ${q.task}: question from ${q.from} to ${q.to.join(', ')} has no reply yet.`,[q.sourceId]));
 }
 return out;
}

/** Declared aliases with their latest report. Assurance is always "declared". */
export function agentsFrom(events){
 const agents=new Map();
 for(const e of events){
  if(!e.from)continue;
  const prior=agents.get(e.from);
  if(!prior||String(e.at)>=String(prior.lastReportedAt))agents.set(e.from,{alias:e.from,lastEventId:e.sourceId,lastReportedAt:e.at,lastKind:e.kind,assurance:'declared'});
 }
 return [...agents.values()].sort((a,b)=>a.alias.localeCompare(b.alias));
}

export const kindOf=k=>lower(k);
