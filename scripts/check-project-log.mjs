import {promisify} from 'node:util';
import {execFile} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root='docs/project/';
const handover=root+'HANDOVER.md';
const record=/^docs\/project\/changes\/(\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
const fields=['Scope','Cases','Decision','Verification','Follow-up','Dashboard'];

export function validateLog(files,read){
  const errors=[];
  const changed=files.filter(f=>record.test(f));
  const needsLog=files.some(f=>!f.startsWith(root)&&f!=='docs/ENVIRONMENTS.md');
  if(needsLog&&!changed.length)errors.push('Add or update a dated change record. See docs/project/TEMPLATE.md.');
  if(needsLog&&!files.includes(handover))errors.push('Update '+handover);
  for(const file of changed){
    const id=file.match(record)[1];
    const content=read(file);
    if(!content.startsWith('# '+id+'\n'))errors.push(file+' must start with its change ID.');
    const sections=new Map(content.split(/^## /m).slice(1).map(part=>{
      const [name,...lines]=part.split('\n');
      return [name.trim(),lines.join('\n').trim()];
    }));
    for(const name of fields){
      const body=sections.get(name);
      if(!body||body.startsWith('<')||/^(?:todo|tbd|n\/a)$/i.test(body))errors.push(file+' needs '+name);
    }
    if(!/^(Verified|Pending)\b.{5,}/.test(sections.get('Dashboard')||''))errors.push(file+' needs a dashboard status and evidence or retry action.');
    if(needsLog&&!read(handover).includes(id))errors.push('Link '+id+' from '+handover);
  }
  return errors;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const ref=process.argv[2]||'origin/main';
  const run=promisify(execFile);
  const git=async(...args)=>(await run('git',args,{encoding:'utf8',maxBuffer:16*1024*1024})).stdout;
  const base=(await git('merge-base',ref,'HEAD')).trim();
  const paths=async args=>(await git(...args)).split('\0').filter(Boolean);
  const changed=await paths(['diff','--no-renames','--diff-filter=ACMT','--name-only','-z',base,'--']);
  const removed=await paths(['diff','--no-renames','--diff-filter=D','--name-only','-z',base,'--']);
  const added=await paths(['ls-files','--others','--exclude-standard','-z']);
  const files=[...new Set([...changed,...added,...removed.filter(f=>!f.startsWith(root))])];
  const errors=validateLog(files,file=>readFileSync(file,'utf8'));
  for(const file of removed)if(record.test(file)||file===handover)errors.push('Preserve project history in '+file);
  if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
  else console.log('Project log check passed for '+files.length+' changed paths.');
}
