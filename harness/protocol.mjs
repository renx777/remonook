// Shared, unprivileged metadata. Never evaluate message content.
export const prefix='REMONOOK/1 ';
const kinds=['CLAIM','CHECKPOINT','QUESTION','ACK','BLOCKED','HANDOFF','TAKEOVER','REVIEW','RELEASE'];
const fields=['task','kind','from','to','paths','reply','pr','head','tests','risk','next','base'];
const positive=n=>Number.isSafeInteger(n)&&n>0;
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const line=(s,max=500)=>typeof s==='string'&&s.trim()&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
export const identity=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_-]{0,31}\/[a-z0-9][a-z0-9_-]{0,39}$/.test(s);
function requireField(ok,message){
  if(!ok)throw Error(message);
}

export function parse(body,task){
  requireField(typeof body==='string'&&body.startsWith(prefix),'Expected '+prefix+'header');
  const cut=body.indexOf('\n');
  requireField(cut>0&&body.length<=6000,'Expected a header and concise summary');
  const e=JSON.parse(body.slice(prefix.length,cut));
  return validateEvent(e,body.slice(cut+1).trim(),task);
}

export function validateEvent(e,text,task,desk=false){
  requireField(e&&typeof e==='object'&&Object.keys(e).every(k=>fields.includes(k)),'Unknown field');
  requireField((desk||positive(e.task))&&e.task===task,'Wrong task thread');
  requireField((kinds.includes(e.kind)||(desk&&e.kind==='ASSIGN'))&&identity(e.from)&&(identity(e.to)||e.to==='team'),'Invalid kind or address');
  requireField(typeof text==='string'&&text.trim()&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text),'Missing or invalid summary');
  if(e.reply!==undefined||['ACK','TAKEOVER'].includes(e.kind))requireField(desk?typeof e.reply==='string'&&/^[a-zA-Z0-9_-]+$/.test(e.reply):positive(e.reply),'Expected a reply ID');
  if(e.pr!==undefined||e.head!==undefined||['HANDOFF','TAKEOVER','REVIEW'].includes(e.kind))
    requireField(positive(e.pr)&&sha(e.head),'Supply PR number and full reviewed head SHA');
  if(e.base!==undefined||e.kind==='CLAIM')requireField(sha(e.base),'Supply full base SHA');
  if(e.paths!==undefined||e.kind==='CLAIM')requireField(Array.isArray(e.paths)&&e.paths.length>0&&e.paths.length<=40&&
    e.paths.every(p=>line(p,240)&&!p.startsWith('/')&&!p.includes('\\')&&p.split('/').every(s=>s&&s!=='.'&&s!=='..')),
    'Supply repository-relative files or directories');
  for(const key of ['risk','tests','next']){
    if(e[key]!==undefined||e.kind==='HANDOFF'||(key==='next'&&['CLAIM','BLOCKED','CHECKPOINT'].includes(e.kind)))
      requireField(line(e[key]),'Supply '+key);
  }
  if(e.kind==='HANDOFF')requireField(identity(e.to)&&e.from!==e.to,'Name a different receiving session');
  return {...e,text};
}

export function format(header,text){
  const body=prefix+JSON.stringify(header)+'\n\n'+text;
  parse(body,header.task);
  return body;
}

export function guardPublication(body){
  // Only a coarse guard. Human review is still required before public posting.
  if(/github_pat_|gh[pousr]_|rnk_|AIza[\w-]{20}|sk-[\w-]{12}|-----BEGIN .*PRIVATE KEY|bearer\s+\S+|(?:password|secret|token|api[_ -]?key)\s*[:=]|[\w.+-]+@[\w.-]+\.\w+/i.test(body))
    throw Error('Possible private data. Review and redact before sharing.');
}

export function applyEvent(state,e,prior){
  if(e.reply)requireField(prior,'Unknown reply target');
  if(e.kind==='ASSIGN'){
    requireField(!state.assignment&&e.to===state.agent&&e.from==='asta/integration','Invalid assignment');
    state.assignment=e;
    state.status='assigned';
  }else if(e.kind==='CLAIM'){
    if(state.agent)requireField(state.assignment&&e.from===state.agent,'Claim must match assignment');
    requireField(!state.owner,'Competing claim by '+e.from);
    state.owner=e.from;state.paths=e.paths;state.base=e.base;state.status='active';
    state.handoff=null;
  }else if(e.kind==='TAKEOVER'){
    requireField(prior===state.handoff&&prior?.to===e.from&&prior.pr===e.pr&&prior.head===e.head,'Handoff missing, superseded or addressed elsewhere');
    (prior.acks??=[]).push(e.from);
    state.owner=e.from;state.status='active';state.handoff=null;
  }else if(e.kind==='ACK'){
    requireField(prior.to===e.from||prior.to==='team','Acknowledgement by wrong recipient');
    (prior.acks??=[]).push(e.from);
    if(prior===state.assignment&&state.status==='assigned')state.status='acknowledged';
  }else if(['CHECKPOINT','BLOCKED','HANDOFF','RELEASE'].includes(e.kind)){
    requireField(state.owner===e.from,'Wrong owner for '+e.kind);
    state.handoff=e.kind==='HANDOFF'?e:null;
    if(e.kind==='RELEASE'){state.owner=null;state.paths=[];state.status='released';}
    else state.status={CHECKPOINT:'active',BLOCKED:'blocked',HANDOFF:'awaiting takeover'}[e.kind];
  }
  if(!['ACK','REVIEW','QUESTION'].includes(e.kind)){
    state.latest=e;
    if(e.pr||e.kind==='CLAIM')state.snapshot=e.pr?{pr:e.pr,head:e.head}:null;
  }
  if(e.kind==='REVIEW')state.review=e;
}

export function assess(item,comments,prs,now=Date.now()){
  const state={task:item.number,title:item.title,url:item.html_url,status:'unclaimed',events:[],warnings:[],paths:[]};
  const byId=new Map();
  for(const c of [...comments].sort((a,b)=>a.id-b.id)){
    if(!/^\s*remonook\//i.test(c.body||''))continue;
    try{
      const e={...parse(c.body,item.number),id:c.id,at:c.created_at,url:c.html_url,author:c.user?.login};
      requireField(['OWNER','MEMBER','COLLABORATOR'].includes(c.author_association),'Unverified contributor');
      requireField(c.updated_at===c.created_at,'Edited event, recheck thread');
      const prior=byId.get(e.reply);
      if(item.pull_request&&e.pr)requireField(e.pr===item.number,'PR does not match thread');
      applyEvent(state,e,prior);
      byId.set(c.id,e);state.events.push(e);
    }catch(err){state.warnings.push('Comment '+c.id+' · '+(err instanceof SyntaxError?'Invalid JSON':err.message));}
  }
  if(state.owner&&now-Date.parse(state.latest.at)>86400000)state.warnings.push('No checkpoint for 24h. Confirm ownership.');
  for(const [label,event] of [['Work',state.owner&&state.snapshot],['Review',state.review]]){
    if(event&&prs.get(event.pr)?.head.sha!==event.head)state.warnings.push(label+' head changed or PR closed. Recheck before continuing.');
  }
  return state;
}

export function overlaps(states){
  const active=states.filter(s=>s.owner);
  for(const [i,a] of active.entries())for(const b of active.slice(i+1)){
    const path=a.paths.find(p=>b.paths.some(q=>p===q||p.startsWith(q+'/')||q.startsWith(p+'/')));
    if(path){
      a.warnings.push('Overlaps #'+b.task+' at '+path);
      b.warnings.push('Overlaps #'+a.task+' at '+path);
    }
  }
  return states;
}

export function inbox(states,agent){
  requireField(identity(agent),'Use provider/session');
  return states.flatMap(s=>s.events).filter(e=>(e.to===agent||e.to==='team')&&e.from!==agent&&!e.acks?.includes(agent)&&e.kind!=='ACK')
    .sort((a,b)=>typeof a.id==='string'?Date.parse(b.at)-Date.parse(a.at):b.id-a.id);
}

export function nextSteps(state,local,pull){
  const steps=[];
  if(local.dirty)steps.push('Keep uncommitted work intact. Use a separate worktree.');
  if(!local.staging?.commit)steps.push('Staging marker unavailable. Check deployment before any release.');
  else if(!local.stagingMatchesMain)steps.push('Staging differs from main. Coordinate before merging or deploying.');
  if(state.warnings.length)steps.push('Resolve coordination warnings before assuming ownership.');
  if(pull){
    if(pull.state!=='open')steps.push('PR closed. Check merge history and successors.');
    if(!pull.matchesCheckout)steps.push('Inspect the exact PR head in an isolated checkout before editing.');
    if(pull.checks.some(c=>!['success','neutral','skipped'].includes(c.result)))steps.push('Check pending or unsuccessful jobs.');
    if(!pull.checks.some(c=>c.result==='success'))steps.push('No passing checks observed. Verify CI separately.');
  }
  if(state.status==='blocked')steps.push('Resolve the blocker or request an explicit handoff.');
  if(state.status==='awaiting takeover')steps.push('Only '+state.handoff.to+' should acknowledge the handoff with TAKEOVER after checking authorization and SHA.');
  if(state.status==='active')steps.push('Coordinate with '+state.owner+' before editing this scope.');
  if(!state.owner)steps.push('Check the test Agent desk and legacy discussions. No active structured claim was observed.');
  return steps;
}
