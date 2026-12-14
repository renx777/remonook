// Synthetic Agent desk shaped like RemoNook Development → Agent desk → Session messages, using bundled roster IDs.
import {bullet} from '../../src/domain.mjs';

const SHA='b'.repeat(40);
const rn2=e=>'RN2 '+JSON.stringify(e);
export function workspace({root='Session messages',events=[],extraThreads=[]}={}){
 const rows=[bullet('dev',{text:'RemoNook Development'}),bullet('desk',{text:'Agent desk',parentId:'dev'}),
  bullet('sm',{text:root,parentId:'desk'}),bullet('t-pages',{text:'2026-12-12-pages-advanced · Pages Phase 3',parentId:'sm'}),
  bullet('legacy',{text:'Old notes, not a registered thread',parentId:'sm',position:5})];
 events.forEach((e,i)=>rows.push(bullet('ev'+(i+1),{text:rn2(e),parentId:'t-pages',position:i})));
 extraThreads.forEach((t,i)=>rows.push(bullet('x'+i,{text:t,parentId:'sm',position:10+i})));
 return rows;
}
export const pagesEvents=[
 {at:'2026-12-12T08:00:00Z',from:'asta/integration',to:'opus/pages',kind:'ASSIGN',text:'Pages Phase 3 assigned.'},
 {at:'2026-12-12T08:30:00Z',from:'opus/pages',to:'asta/integration',kind:'ACK',reply:'ev1',text:'Read the *scope* and `paths`.'},
 {at:'2026-12-12T09:00:00Z',from:'opus/pages',to:'team',kind:'CLAIM',base:SHA,next:'Post the design cases.',text:'Claimed on feature/pages-advanced.'},
];

