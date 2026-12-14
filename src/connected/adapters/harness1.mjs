// HARNESS/1 placeholder. Its canonical specification is outside this repository (decision F3), so this
// adapter reports detection evidence and never guesses message semantics.
import {warning} from '../model.mjs';

export const id='harness-1',version='0',label='HARNESS/1',protocol='HARNESS/1',ownershipModel='declared-owner',status='unsupported';

export const retains=()=>false;

export function detect({files={},sampleComments=[]}={}){
 const evidence=[];let confidence=0;
 for(const [path,text] of Object.entries(files))if(typeof text==='string'&&/HARNESS\/1/.test(text)){evidence.push(path+' mentions HARNESS/1.');confidence=0.5;}
 if(sampleComments.some(c=>/^\s*HARNESS\/1\b/.test(c?.body||''))){evidence.push('Recent comments start with HARNESS/1.');confidence=0.75;}
 return {confidence,evidence};
}

export function reduceExtras(){
 return {tasks:[],events:[],flagged:[],agents:[],inbox:[],
  warnings:[warning('partial-data','HARNESS/1 is not supported yet. Showing the generic GitHub view.')]};
}
