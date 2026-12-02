// Run after npm test (which prepares the data module). No account/database writes.
import {performance} from 'node:perf_hooks';
import {empty,updateBulletContent} from '../tests/.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {installSuperStarter,superMembers,superFields} from '../src/supertags.mjs';
let doc=empty();doc={...doc,tables:{...doc.tables,bullets:Array.from({length:50000},(_,i)=>bullet('bench-'+i,{position:i,text:i%100===0?'Movie '+i+' #movie':'Note '+i}))}};
const configured=installSuperStarter(doc,'movie');
const measure=(label,fn)=>{const start=performance.now(),result=fn();console.log(label+': '+(performance.now()-start).toFixed(2)+' ms');return result;};
const members=measure('50,000 bullets: first tag query',()=>superMembers(configured.doc,configured.id));
measure('50,000 bullets: cached tag query',()=>superMembers(configured.doc,configured.id));
measure('500 matching notes: field projections',()=>members.forEach(n=>superFields(configured.doc,n.id)));
for(const [label,base]of [['ordinary workspace',doc],['supertag workspace',configured.doc]]){let next=base;const timings=[];for(let i=0;i<40;i++){const start=performance.now();next=updateBulletContent(next,'bench-1',{text:'Typing '+i,formatting:''});timings.push(performance.now()-start);}timings.sort((a,b)=>a-b);console.log(label+' content edits: median '+timings[20].toFixed(2)+' ms; p95 '+timings[38].toFixed(2)+' ms');}
