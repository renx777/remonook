// Private MCP snapshots stay in memory. No credentials or remote writes here.
import {applyEvent,guardPublication,identity,inbox,overlaps,validateEvent} from './protocol.mjs';
import assignments from './assignments.json' with {type:'json'};

// The RemoNook connector returns bullet text as Markdown, so literal \ * _ ` = < > ~ [ ] # |
// can arrive backslash-escaped (see escapeText in src/ai-markdown.mjs). write_notes reads the
// same escapes back. Undo them before parsing an event, and escape drafts so the stored bullet
// is the literal event line rather than Markdown formatting.
export const unescapeMarkdown=s=>s.replace(/\\([\\*_`=<>~\[\]#|])/g,'$1');
export const escapeMarkdown=s=>s.replace(/[\\*_`=<>~\[\]#|]/g,'\\$&');

export function roster(plan=assignments){
  const ids=new Set();
  const rows=plan.map(task=>{
    if(!identity(task.agent)||!/^\d{4}-\d\d-\d\d-[a-z0-9-]+$/.test(task.change)||ids.has(task.change))
      throw Error('Invalid or duplicate assignment');
    ids.add(task.change);
    validateEvent({task:task.change,from:task.agent,to:'team',kind:'CLAIM',base:'0'.repeat(40),paths:task.paths,next:task.next},task.scope,task.change,true);
    return {...task,task:task.change,owner:task.agent,warnings:[]};
  });
  overlaps(rows);
  return rows.map(({owner,task,...entry})=>entry);
}

function decode(row,payload){
  const {at,text,...header}=payload;
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(at)||!Number.isFinite(Date.parse(at)))throw Error('Expected UTC event time');
  if(typeof text!=='string'||/[\r\n]/.test(text)||text.length>1200)throw Error('Expected a concise single-line summary');
  if(header.task!==undefined)throw Error('Thread identifies the task');
  if(header.kind==='CLAIM')header.paths??=row.plannedPaths;
  return {...validateEvent({...header,task:row.change},text,row.change,true),at};
}

export function deskDraft(change,payload,now=new Date()){
  const task=assignments.find(t=>t.change===change);
  if(!task)throw Error('Unknown assignment');
  const event={...payload,at:now.toISOString().replace(/\.\d+Z$/,'Z')};
  const {kind,from,to}=decode({...task,plannedPaths:task.paths},event);
  if(kind==='ASSIGN'&&(from!=='asta/integration'||to!==task.agent))throw Error('Invalid assignment');
  if(kind==='CLAIM'&&from!==task.agent)throw Error('Claim must match assignment');
  const line='RN2 '+JSON.stringify(event);
  guardPublication(line);
  return '- '+escapeMarkdown(line);
}

// Read one full Session messages export or the entire Agent desk. Only direct
// child events in a registered thread count. Legacy notes remain human context.
export function desk(markdown,{plan=assignments,agent,live,now=Date.now()}={}){
  if(!/^# (?:Session messages|Agent desk) <!-- id=/.test(markdown)||/next_offset/.test(markdown))
    throw Error('Read the complete Session messages or Agent desk export, including all pages.');
  const rows=roster(plan).map(r=>({...r,plannedPaths:r.paths,task:r.change,events:[],paths:[],status:'missing'}));
  const ids=new Set();
  let current;
  const indent=markdown.startsWith('# Agent desk ')?2:0;
  for(const line of markdown.split(/\r?\n/)){
    const bullet=/^( *)- (.*?) <!-- id=([\w-]+) v=\S+ -->$/.exec(line);
    if(!bullet){
      if(/^ *- RN2 /.test(line))throw Error('Missing event metadata. Read the raw MCP Markdown.');
      continue;
    }
    const [,spaces,body,id]=bullet;
    if(spaces.length<indent){current=undefined;continue;}
    if(spaces.length===indent){
      current=rows.find(row=>body.split(' · ')[0]===row.change);
      if(current){
        if(current.thread)throw Error('Duplicate thread '+current.change);
        current.thread=id;
        current.status='unassigned';
      }
      continue;
    }
    if(!current||spaces.length!==indent+2||!body.startsWith('RN2 '))continue;
    try{
      if(ids.has(id))throw Error('Duplicate event ID');
      ids.add(id);
      const e={...decode(current,JSON.parse(unescapeMarkdown(body.slice(4)))),id};
      const prior=current.events.find(event=>event.id===e.reply);
      applyEvent(current,e,prior);
      current.events.push(e);
    }catch(error){
      current.warnings.push(id+' · '+(error instanceof SyntaxError?'Invalid event JSON':error.message));
    }
  }
  for(const row of rows){
    if(row.owner&&row.paths.some(path=>!row.plannedPaths.some(p=>path===p||path.startsWith(p+'/'))))
      row.warnings.push('Claim extends beyond planned scope. Coordinate first.');
    if(!row.assignment)row.warnings.push('No valid assignment in this snapshot.');
    if(row.owner&&now-Date.parse(row.latest.at)>86400000)row.warnings.push('Checkpoint older than 24h. Confirm ownership.');
    if(row.owner&&live&&row.base!==live.main)row.warnings.push('Claim base differs from current main. Inspect the delta.');
    for(const e of [row.owner&&row.snapshot,row.review]){
      if(e&&(!live||live.prs.get(e.pr)?.head.sha!==e.head))row.warnings.push(live?'PR closed or changed. Check the head.':'PR head unverified. Run with --live.');
    }
  }
  overlaps([...rows,...(live?.states||[])]);
  return {
    attention:rows.filter(row=>row.warnings.length).map(row=>row.change),
    source:live?'desk and live GitHub':'desk snapshot only',
    work:rows.map(({events,...row})=>({...row,messages:events.length,
      claimed:events.some(e=>e.kind==='CLAIM'&&e.from===row.agent)})),
    ...(agent?{inbox:inbox(rows,agent)}:{}),
  };
}
