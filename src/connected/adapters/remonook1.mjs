// REMONOOK/1 adapter: wraps harness/protocol.mjs unchanged. Ownership state is recomputed from the stored
// raw envelope comments on every reduce and never stored (docs/orchestration/CONTRACTS.md).
import {assess,overlaps,inbox,prefix} from '../../../harness/protocol.mjs';
import {plainSummary,validityFor,warningKindFor,eventWarning,warning,githubUrl} from '../model.mjs';
import {taskResult,taskWarning,unansweredQuestions,agentsFrom,kindOf} from './claims.mjs';

export const id='remonook-1',version='1',label='REMONOOK/1',protocol='REMONOOK/1',ownershipModel='claim-handoff-takeover',status='supported';

/** The same test assess() applies before parsing: these comments are kept whole. */
export const retains=comment=>/^\s*remonook\//i.test(comment?.body||'');

export function detect({files={},sampleComments=[]}={}){
 const evidence=[];let confidence=0;
 for(const path of ['AGENTS.md','harness/PROTOCOL.md'])if(typeof files[path]==='string'&&files[path].includes('REMONOOK/1')){evidence.push(path+' mentions REMONOOK/1.');confidence=0.5;}
 const envelopes=sampleComments.filter(retains).length;
 if(envelopes){evidence.push(envelopes+' recent comment'+(envelopes===1?'':'s')+' carry a REMONOOK/1 envelope.');confidence=Math.min(1,Math.max(confidence,0.5)+0.25*(envelopes>=3?2:1));}
 return {confidence,evidence};
}

const bodyText=body=>{const cut=body.indexOf('\n');return cut>0?body.slice(cut+1):body.slice(prefix.length);};

export function reduceExtras(facts,{now,alias}={}){
 const repo=facts.project.displayName,repoId=facts.project.repoId;
 const items=new Map(facts.items.map(i=>[i.number,i]));
 const prs=new Map(facts.openPulls.map(p=>[p.number,p])); // open pull requests only, so "PR closed" can be raised
 const byTask=new Map();
 for(const e of facts.envelopes){if(!byTask.has(e.task))byTask.set(e.task,[]);byTask.get(e.task).push(e);}
 const sourceOf=e=>'gh:issue_comment:'+repoId+':'+e.id;
 const states=[],flagged=[],warnings=[];
 for(const task of [...byTask.keys()].sort((a,b)=>a-b)){
  const item=items.get(task),comments=[...byTask.get(task)].sort((a,b)=>a.id-b.id);
  // Fresh objects every call: assess() and overlaps() mutate the states they build.
  const issue={number:task,title:item?.title||'',html_url:githubUrl(repo,{number:task}),...(item?.type==='pull'?{pull_request:{}}:{})};
  const state=assess(issue,comments.map(c=>({...c,user:{...c.user}})),prs,now);
  states.push(state);
  for(const text of state.warnings){
   const hit=eventWarning(text),comment=hit&&comments.find(c=>String(c.id)===hit.id);
   if(!comment)continue;
   const validity=validityFor(hit.reason);
   flagged.push({sourceId:sourceOf(comment),revision:comment.updated_at,protocol,kind:'plain',task:String(task),summary:plainSummary(bodyText(comment.body)),
    author:{login:comment.user.login,association:comment.author_association},at:comment.created_at,validity,diagnostics:[hit.reason],url:comment.html_url});
   warnings.push(warning(warningKindFor(validity),`Task ${task}, comment ${comment.id}: ${hit.reason}`,[sourceOf(comment)]));
  }
 }
 overlaps(states);
 const events=[],tasks=[];
 for(const state of states){
  const task=state.task;
  for(const e of state.events)events.push({sourceId:sourceOf(e),revision:e.at,protocol,kind:kindOf(e.kind),rawKind:e.kind,task:String(task),
   from:e.from,to:[e.to],...(e.reply?{replyTo:'gh:issue_comment:'+repoId+':'+e.reply}:{}),...(e.pr?{pr:e.pr,head:e.head}:{}),
   ...(e.base?{base:e.base,paths:e.paths}:{}),fields:Object.fromEntries(['tests','risk','next'].filter(k=>e[k]).map(k=>[k,plainSummary(e[k])])),
   summary:plainSummary(e.text),author:{login:e.author,association:''},at:e.at,validity:'valid',diagnostics:[],url:e.url});
  const result=taskResult(state,{task,url:state.url,eventSource:sourceOf});
  for(const text of state.warnings)if(!eventWarning(text))result.warnings.push(taskWarning(text,task,state.latest?[sourceOf(state.latest)]:[]));
  tasks.push(result);warnings.push(...result.warnings);
 }
 events.sort((a,b)=>a.at.localeCompare(b.at)||a.sourceId.localeCompare(b.sourceId));
 warnings.push(...unansweredQuestions(events));
 const box=alias?inbox(states,alias).map(e=>sourceOf(e)):[];
 return {tasks,events,flagged,warnings,agents:agentsFrom(events),inbox:box};
}
