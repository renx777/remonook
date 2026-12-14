// Connected Projects reducer: one pure function from facts to ProjectState. Nothing it returns is stored.
// Protocol state is recomputed here on every call, so staleness follows `now` and replays converge.
import * as generic from './adapters/generic.mjs';
import * as remonook1 from './adapters/remonook1.mjs';
import * as rn2 from './adapters/rn2.mjs';
import * as harness1 from './adapters/harness1.mjs';
import {sortWarnings,warning} from './model.mjs';

/** Static registry. Adapters are never discovered from repository content. */
export const ADAPTERS=[generic,remonook1,rn2,harness1];
export const adapterById=id=>ADAPTERS.find(a=>a.id===id)||null;

/** Ranks adapters by detection evidence. Generic GitHub is always offered; the user may choose any. */
export function detectAdapters(input){
 return ADAPTERS.map(a=>({id:a.id,label:a.label,status:a.status,...a.detect(input)}))
  .sort((a,b)=>b.confidence-a.confidence||ADAPTERS.findIndex(x=>x.id===a.id)-ADAPTERS.findIndex(x=>x.id===b.id));
}

/**
 * Raw repository pages → facts, keeping whole envelope comments only for the chosen adapter.
 * @param {any} raw GitHub REST pages, or null for a desk-only source
 * @param {{adapter?:string,observedAt?:string,access?:string,desk?:{plan:any[],markdown:string}}} [options]
 */
export function collect(raw,{adapter='generic-github',observedAt,access,desk}={}){
 const chosen=adapterById(adapter);
 if(!chosen)throw Error('Unknown adapter '+adapter);
 const facts=raw?generic.normalize(raw,{retains:chosen.retains||(()=>false),observedAt,access}):
  {project:{repoId:'',displayName:'',defaultBranch:'',access:access||'synthetic'},items:[],openPulls:[],envelopes:[],plain:[],diagnostics:[],observedAt};
 return {...facts,adapter:chosen.id,...(desk?{desk}:{})};
}

const byOrder=(a,b)=>String(a.at||'').localeCompare(String(b.at||''))||a.sourceId.localeCompare(b.sourceId);

/** @param {any} facts @param {{now:number,alias?:string}} options */
export function reduce(facts,{now,alias}={now:NaN}){
 if(!Number.isFinite(now))throw Error('reduce needs an explicit time.');
 const adapter=adapterById(facts.adapter)||generic;
 // Copies keep the caller's facts untouched, whatever the adapter does with them.
 const input={...facts,items:facts.items.map(i=>({...i})),openPulls:facts.openPulls.map(p=>({...p,head:{...p.head}})),
  envelopes:[...facts.envelopes].sort((a,b)=>a.id-b.id).map(e=>({...e,user:{...e.user}}))};
 const extra=adapter.reduceExtras(input,{now,alias});
 const issues=facts.items.filter(i=>i.type==='issue'),pulls=facts.items.filter(i=>i.type==='pull');
 const warnings=[...extra.warnings];
 if(facts.diagnostics?.length)warnings.push(warning('partial-data',facts.diagnostics.length+' source record'+(facts.diagnostics.length===1?' was':'s were')+' skipped.'));
 const items=[...facts.items].sort((a,b)=>a.type.localeCompare(b.type)||a.number-b.number);
 return {
  project:facts.project,adapter:{id:adapter.id,label:adapter.label,status:adapter.status},
  counts:{openIssues:issues.filter(i=>i.state==='open').length,closedIssues:issues.filter(i=>i.state==='closed').length,
   openPulls:pulls.filter(i=>i.state==='open').length,tasks:extra.tasks.length,
   awaitingTakeover:extra.tasks.filter(t=>t.status==='awaiting takeover').length,blocked:extra.tasks.filter(t=>t.status==='blocked').length,
   flagged:extra.flagged.length},
  items,tasks:extra.tasks,agents:extra.agents,
  events:[...extra.events].sort(byOrder),flagged:[...extra.flagged].sort((a,b)=>a.sourceId.localeCompare(b.sourceId)),
  context:[...(facts.plain||[])].sort(byOrder),
  inbox:extra.inbox||[],warnings:sortWarnings(warnings),
  freshness:{observedAt:facts.observedAt||null,access:facts.project.access},
 };
}
