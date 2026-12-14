// RN2 adapter: replays the private Agent desk with harness/desk.mjs, unchanged. The desk is notes in the
// account that holds it, so no network is involved and nothing is stored. desk() returns task state and
// per-bullet warnings only; per-event records need a harness export (decision F4), so `events` stays empty.
import {desk} from '../../../harness/desk.mjs';
import {index} from '../../domain.mjs';
import {plainSummary,validityFor,warningKindFor,eventWarning,warning} from '../model.mjs';
import {taskResult,taskWarning} from './claims.mjs';

export const id='rn2',version='1',label='RN2 (Agent desk)',protocol='RN2',ownershipModel='claim-handoff-takeover',status='supported';

export function detect({files={}}={}){
 const text=files['harness/ADOPTION.md']||files['harness/README.md']||'';
 return /\bRN2\b/.test(text)?{confidence:0.5,evidence:['The repository documents an RN2 desk. Its events live in the account that holds the desk.']}:{confidence:0,evidence:[]};
}

/**
 * Joins read_page results into one complete snapshot. read_page reports further pages only in
 * structured.next_offset, so desk()'s own text check cannot see a truncated read (risk R13).
 */
export function deskSnapshot(pages){
 if(!Array.isArray(pages)||!pages.length)throw Error('No desk pages were read.');
 const last=pages[pages.length-1];
 if(last?.structured?.next_offset!==null&&last?.structured?.next_offset!==undefined)throw Error('The desk read is incomplete. Read every page before replaying it.');
 const parts=pages.map((page,i)=>{
  const lines=String(page.text||'').split('\n').filter(line=>!/^…more: call read_page again/.test(line));
  if(i===0)return lines;
  // Later pages repeat the "# Title <!-- id= -->" heading and its Path line.
  while(lines.length&&(/^# /.test(lines[0])||/^Path: /.test(lines[0])||!lines[0].trim()))lines.shift();
  return lines;
 });
 return parts.flat().join('\n').replace(/\n{3,}/g,'\n\n');
}

/** The desk title a bullet carries, ignoring simple formatting, or null. */
export function deskTitle(text){
 const plain=String(text||'').replace(/<[^>]*>/g,'').replace(/[*_~`]/g,'').replace(/\s+/g,' ').trim();
 return plain==='Session messages'||plain==='Agent desk'?plain:null;
}

/**
 * Preferred in-app source: builds the snapshot desk() expects straight from the outline, using each bullet's
 * raw text. read_page escapes Markdown characters (\* \_ \`), which turns an RN2 line that mentions them into
 * invalid JSON (risk R15), and it pages (R13). Reading the outline avoids both.
 */
export function deskFromOutline(nodes,rootId){
 const idx=index(nodes),root=idx.byId.get(rootId);
 if(!root)throw Error('The Agent desk is not in this workspace.');
 const title=deskTitle(root.text);
 if(!title)throw Error('Choose the Session messages or Agent desk bullet.');
 const lines=['# '+title+' <!-- id='+root.id+' v=1 -->'],single=text=>String(text||'').replace(/\s*\n\s*/g,' ');
 const walk=(parent,depth)=>{for(const n of idx.children.get(parent)||[]){
  if(n.deleted)continue;
  lines.push('  '.repeat(depth)+'- '+single(n.text)+' <!-- id='+n.id+' v=1 -->');
  if(depth<3)walk(n.id,depth+1);
 }};
 walk(root.id,0);
 return lines.join('\n')+'\n';
}

/** Reads every page with a read_page-compatible function: read({offset}) → {text, structured:{next_offset}}. */
export function readDesk(read,{maxPages=50}={}){
 const pages=[];let offset=0;
 for(let i=0;i<maxPages;i++){
  const page=read({offset});pages.push(page);
  const next=page?.structured?.next_offset;
  if(next===null||next===undefined)return deskSnapshot(pages);
  if(!(next>offset))throw Error('The desk read did not advance.');
  offset=next;
 }
 throw Error('The desk is larger than this preview reads.');
}

export function reduceExtras(facts,{now}={}){
 const source=facts.desk;
 if(!source?.markdown||!Array.isArray(source.plan))return {tasks:[],events:[],flagged:[],warnings:[warning('partial-data','No desk snapshot was supplied.')],agents:[]};
 let report;
 try{report=desk(source.markdown,{plan:source.plan,now});}
 catch(error){return {tasks:[],events:[],flagged:[],warnings:[warning('partial-data','The desk could not be read: '+error.message)],agents:[]};}
 const sourceOf=e=>'rn2:'+e.id,tasks=[],flagged=[],warnings=[];
 for(const row of report.work){
  const state={...row,status:row.status,latest:row.latest,handoff:row.handoff};
  const result=taskResult(state,{task:row.change,url:null,eventSource:sourceOf});
  for(const text of row.warnings){
   const hit=eventWarning(text);
   if(hit&&!/^(PR|Claim|Checkpoint|No valid|Overlaps)/.test(text)){
    const validity=validityFor(hit.reason);
    flagged.push({sourceId:'rn2:'+hit.id,revision:'',protocol,kind:'plain',task:row.change,summary:'Desk bullet '+hit.id,at:null,validity,diagnostics:[hit.reason],url:null});
    warnings.push(warning(warningKindFor(validity),`Task ${row.change}, desk bullet ${hit.id}: ${hit.reason}`,['rn2:'+hit.id]));
   }else result.warnings.push(taskWarning(text,row.change,row.latest?[sourceOf(row.latest)]:[]));
  }
  tasks.push({...result,messages:row.messages,agent:row.agent,branch:row.branch,scope:plainSummary(row.scope,300)});
  warnings.push(...result.warnings);
 }
 const agents=report.work.filter(r=>r.owner||r.agent).map(r=>({alias:r.owner||r.agent,lastEventId:r.latest?sourceOf(r.latest):null,lastReportedAt:r.latest?.at??null,lastKind:r.latest?.kind?.toLowerCase()??null,assurance:'declared'}));
 return {tasks,events:[],flagged,warnings,agents,inbox:[]};
}
