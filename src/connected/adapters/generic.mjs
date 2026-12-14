// Generic GitHub adapter: issues, pull requests and plain comments. Always available as the fallback.
// Input is GitHub REST shapes (from a fixture in Slice 1, from the Worker later). No agents are invented.
import {githubUrl,plainSummary} from '../model.mjs';

export const id='generic-github',version='1',label='Generic GitHub',protocol='none',ownershipModel='none',status='supported';

export function detect(){return {confidence:0.25,evidence:['Generic GitHub view is always available.']};}

const iso=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))?s:null;

/**
 * Normalizes one raw repository page set into facts. `retains(comment)` comes from the chosen structured
 * adapter: matching comments are kept whole as raw envelopes; every other comment becomes a bounded summary.
 */
export function normalize(raw,{retains=()=>false,observedAt,access='synthetic'}={}){
 const repo=raw?.repository;
 if(!repo||!Number.isSafeInteger(repo.id)||typeof repo.full_name!=='string')throw Error('Repository metadata is missing.');
 const repoId=String(repo.id),name=repo.full_name,source=(kind,idValue,revision)=>({provider:access==='synthetic'?'fixture':'github',container:repoId,kind,id:String(idValue),revision:revision||'',observedAt,access});
 const items=[],diagnostics=[];
 for(const issue of raw.issues||[]){
  if(issue.pull_request)continue; // pull requests are listed separately
  if(!Number.isSafeInteger(issue.number)){diagnostics.push('Skipped an issue without a number.');continue;}
  items.push({sourceId:'gh:issue:'+repoId+':'+issue.number,repoId,number:issue.number,type:'issue',title:plainSummary(issue.title,200),
   state:issue.state==='closed'?'closed':'open',milestone:issue.milestone?.number??null,createdAt:iso(issue.created_at),updatedAt:iso(issue.updated_at),
   url:githubUrl(name,{number:issue.number}),source:source('issue',issue.number,issue.updated_at)});
 }
 const openPulls=[];
 for(const pull of raw.pulls||[]){
  if(!Number.isSafeInteger(pull.number)){diagnostics.push('Skipped a pull request without a number.');continue;}
  const state=pull.merged_at?'merged':pull.state==='closed'?'closed':'open',head=/^[a-f0-9]{40}$/.test(pull.head?.sha||'')?pull.head.sha:null;
  items.push({sourceId:'gh:pull:'+repoId+':'+pull.number,repoId,number:pull.number,type:'pull',title:plainSummary(pull.title,200),state,
   draft:!!pull.draft,head,createdAt:iso(pull.created_at),updatedAt:iso(pull.updated_at),
   url:githubUrl(name,{number:pull.number}),source:source('pull',pull.number,pull.updated_at)});
  if(state==='open'&&head)openPulls.push({number:pull.number,head:{sha:head}});
 }
 const envelopes=[],plain=[];
 for(const [thread,comments] of Object.entries(raw.comments||{})){
  const task=Number(thread);
  if(!Number.isSafeInteger(task)||task<=0){diagnostics.push('Skipped comments for an invalid thread.');continue;}
  for(const c of comments||[]){
   if(!Number.isSafeInteger(c?.id))continue;
   const sourceId='gh:issue_comment:'+repoId+':'+c.id,url=githubUrl(name,{number:task,commentId:c.id});
   if(typeof c.body==='string'&&retains(c)){
    // Raw envelopes keep exactly what the protocol state machine needs. Bodies beyond the protocol cap are not stored.
    if(c.body.length>6000){diagnostics.push('Comment '+c.id+' is over 6,000 characters and was not stored.');continue;}
    envelopes.push({sourceId,task,id:c.id,body:c.body,user:{login:String(c.user?.login||'')},author_association:String(c.author_association||''),
     created_at:c.created_at,updated_at:c.updated_at,html_url:url});
   }else plain.push({sourceId,revision:c.updated_at||'',protocol:'none',kind:'plain',task:String(task),summary:plainSummary(c.body),
    author:{login:plainSummary(c.user?.login,40),association:String(c.author_association||'')},at:iso(c.created_at),validity:'valid',diagnostics:[],url,source:source('issue_comment',c.id,c.updated_at)});
  }
 }
 return {project:{repoId,displayName:name,defaultBranch:String(repo.default_branch||''),access},items,openPulls,envelopes,plain,diagnostics,observedAt};
}

export function reduceExtras(){return {tasks:[],events:[],flagged:[],warnings:[],agents:[]};}
