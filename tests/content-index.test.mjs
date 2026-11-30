import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,withNodes,updateBulletContent,contentIndex,contentEditChanges,syncListProgress} from './.build/content-edit-harness.mjs';
import {bullet} from '../src/domain.mjs';
import {createMirror} from '../src/relations.mjs';
import {mergeList} from '../src/lookup-progress.mjs';
import {noteTrait} from '../src/traits-block.mjs';

test('content slots survive repeated source/mirror edits and undo; structural changes build new slots',()=>{
 let nodes=[bullet('root',{text:'Notebook'}),bullet('a',{parentId:'root',text:'Source'}),bullet('mirror')];
 nodes=createMirror(nodes,'mirror','a').nodes;
 const initial=withNodes(empty(),nodes),lookup=contentIndex(initial.tables.bullets);
 let doc=initial;
 for(const id of ['a','mirror','a']){
  const next=updateBulletContent(doc,id,{text:'Edited '+id,formatting:''});
  assert.equal(contentIndex(next.tables.bullets),lookup);
  assert.deepEqual(contentEditChanges(doc.tables.bullets,next.tables.bullets).map(n=>n.id).sort(),['a','mirror']);
  assert.equal(next.tables.bullets.find(n=>n.id==='a').text,'Edited '+id);
  assert.equal(next.tables.bullets.find(n=>n.id==='mirror').text,'Edited '+id);
  doc=next;
 }
 assert.equal(initial.tables.bullets.find(n=>n.id==='a').text,'Source');
 const undoEdit=updateBulletContent(initial,'a',{text:'After undo',formatting:''});
 assert.equal(undoEdit.tables.bullets.find(n=>n.id==='mirror').text,'After undo');
 const reordered=withNodes(doc,[bullet('new',{text:'First',position:0}),...doc.tables.bullets.map(n=>({...n,position:n.position+1}))].reverse());
 assert.notEqual(contentIndex(reordered.tables.bullets),lookup);
 const changed=updateBulletContent(reordered,'a',{text:'Still correct',formatting:''});
 assert.equal(changed.tables.bullets.find(n=>n.id==='a').text,'Still correct');
 assert.equal(changed.tables.bullets.find(n=>n.id==='new').text,'First');
 assert.equal(contentEditChanges(initial.tables.bullets,changed.tables.bullets),undefined,'Hints apply only to the exact source/target pair');
});

test('progress fast path matches generic recount for text/formatting, container renames and old snapshots',t=>{
 t.mock.method(Date,'now',()=>123456789);
 let seq=0;const make=()=>'progress-'+seq++;
 const base=withNodes(empty(),[bullet('c',{text:'Shows #TVSearch'}),bullet('show',{parentId:'c',text:'My show'}),bullet('plain',{text:'Ordinary note'})]);
 let doc=mergeList(base,'show','tv',[{name:'Season 1',items:[{text:'Episode 1'},{text:'Episode 2'}]}],make).doc;
 const container=doc.tables.bullets.find(n=>n.text==='Season 1'),item=doc.tables.bullets.find(n=>n.text==='Episode 1');
 for(const [id,text] of [['plain','Typing'],[item.id,'Episode with notes'],[container.id,'Other title'],[container.id,'Season 2']]){
  const next=updateBulletContent(doc,id,{text,formatting:''});
  assert(contentEditChanges(doc.tables.bullets,next.tables.bullets));
  const generic={...next,tables:{...next.tables,bullets:next.tables.bullets.slice()}};
  const fast=syncListProgress(doc,next,make),slow=syncListProgress(doc,generic,make);
  assert.deepEqual(fast,slow);
  assert.equal(noteTrait(fast,'show','Watched'),id===container.id&&text==='Other title'?'0/0':'0/2');
  doc=fast;
 }
});
