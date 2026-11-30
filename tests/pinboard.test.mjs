import test from 'node:test';import assert from 'node:assert/strict';import 'fake-indexeddb/auto';
import {empty,withNodes,updateBulletContent,save,load,archive,parseArchive,androidBlockers} from './.build/data.mjs';
import {bullet,marks} from '../src/domain.mjs';import {createMirror} from '../src/relations.mjs';
import {pinnedNotes,pinBranch,pinTitle,pinPresentation,setPinned,patchPin,reorderPin,createPinnedNote,reconcilePinEdit,togglePinCheck} from '../src/pinboard.mjs';
import {seed} from '../src/sync-crdt.mjs';import {sharedSnapshotProblem} from '../src/sync-validate.mjs';
import {applyDocument,mergeUpdates,projectBuckets} from '../src/sync-buckets.mjs';
const fixture=()=>withNodes(empty(),[bullet('a',{text:'Alpha 😀',formatting:'0:5:BOLD',kind:'QUESTION'}),bullet('child',{parentId:'a',text:'Child',taskState:'TODO',listType:'ORDERED'}),bullet('nested',{parentId:'child',text:'Deep note'}),bullet('b',{text:'Beta #pin',position:1}),bullet('code',{text:'#pin',codeLanguage:'js',position:2}),bullet('mirror',{position:3})]);
test('pinning includes the entire source branch without duplicating notes, even through mirrors',()=>{
 let doc=fixture();doc=withNodes(doc,createMirror(doc.tables.bullets,'mirror','a').nodes);const before=structuredClone(doc),next=setPinned(doc,'mirror',true);
 assert.deepEqual(pinnedNotes(next).map(n=>n.id).sort(),['a','b']);assert.deepEqual(pinBranch(next,'a').map(r=>[r.node.id,r.depth]),[['child',0],['nested',1]]);
 assert.equal(next.tables.bullets.length,doc.tables.bullets.length);assert.equal(next.tables.bullets.find(n=>n.id==='a').kind,'QUESTION');
 assert.deepEqual(marks(next.tables.bullets.find(n=>n.id==='a').formatting,100),marks('0:5:BOLD',100));assert.deepEqual(doc,before);
 const unpinned=setPinned(next,'a',false);assert.equal(pinTitle(unpinned.tables.bullets.find(n=>n.id==='a')).text.trim(),'Alpha 😀');assert.equal(unpinned.tables.bullets.find(n=>n.id==='child').parentId,'a');
});
test('archive, colour and ordering are presentation only; re-pinning restores a card',()=>{
 let doc=setPinned(fixture(),'a',true);const nodes=doc.tables.bullets;
 doc=patchPin(doc,'a',{archived:true,color:'yellow'});assert.equal(doc.tables.bullets,nodes);assert.equal(pinPresentation(doc,'a').archived,true);
 doc=setPinned(setPinned(doc,'a',false),'a',true);assert.equal(pinPresentation(doc,'a').archived,false);assert.equal(pinPresentation(doc,'a').color,'yellow');
 const before=doc.tables.bullets.map(n=>[n.id,n.parentId,n.position]);doc=reorderPin(doc,'a','b',true);assert.equal(pinnedNotes(doc).at(-1).id,'a');assert.deepEqual(doc.tables.bullets.map(n=>[n.id,n.parentId,n.position]),before);
});
test('manual #pin transitions activate the same card and reset its archive state',()=>{
 const before=fixture(),typed=updateBulletContent(before,'a',{text:'Alpha 😀 #pin',formatting:'0:5:BOLD'}),pinned=reconcilePinEdit(before,typed,'a');
 assert.equal(pinnedNotes(pinned)[0].id,'a');let archived=patchPin(pinned,'a',{archived:true});
 const removed=updateBulletContent(archived,'a',{text:'Alpha 😀',formatting:'0:5:BOLD'});const added=updateBulletContent(removed,'a',{text:'Alpha 😀 #pin',formatting:'0:5:BOLD'});
 assert.equal(pinPresentation(reconcilePinEdit(removed,added,'a'),'a').archived,false);
 const plain=updateBulletContent(before,'a',{text:'Ordinary typing',formatting:''});assert.equal(reconcilePinEdit(before,plain,'a'),plain);
});
test('new cards go to Inbox once; empty and conflicting retries preserve content',()=>{
 let seq=0;const draft={id:'capture',title:'Shopping',body:'Milk\n[x] Bread',checklist:true};const {doc,id}=createPinnedNote(fixture(),draft,()=>`new-${seq++}`);
 assert.equal(id,'capture');assert.equal(doc.tables.bullets.find(n=>n.id===id).parentId,'quick-capture-inbox');
 assert.deepEqual(pinBranch(doc,id).map(r=>[r.node.text,r.node.taskState]),[['Milk','TODO'],['Bread','DONE']]);
 assert.equal(createPinnedNote(doc,draft).doc,doc);assert.throws(()=>createPinnedNote(doc,{...draft,body:'New draft'}),/draft has changed/);
 assert.throws(()=>createPinnedNote(fixture(),{id:'blank'}),/Add some text/);
});
test('task and tag checklists update their original child and preserve unrelated metadata',()=>{
 let doc=setPinned(fixture(),'a',true);doc=withNodes(doc,[...doc.tables.bullets,bullet('tag-item',{parentId:'a',position:1,text:'Read #todo',formatting:'0:4:BOLD'})]);
 doc=togglePinCheck(doc,'child');assert.equal(doc.tables.bullets.find(n=>n.id==='child').taskState,'DONE');
 doc=togglePinCheck(doc,'tag-item');assert.equal(doc.tables.bullets.find(n=>n.id==='tag-item').text,'Read #done');assert.equal(doc.tables.bullets.find(n=>n.id==='tag-item').taskState,'NONE');
 assert.equal(doc.tables.bullets.find(n=>n.id==='a').kind,'QUESTION');assert.equal(doc.tables.bullets.find(n=>n.id==='child').listType,'ORDERED');
});
test('presentation survives save and full backups; stale sources and invalid colours cannot erase notes',async()=>{
 let doc=patchPin(setPinned(fixture(),'a',true),'a',{color:'purple',archived:true});await save(await load(),doc,'pinboard fixture');
 assert.deepEqual((await load()).web.pinboard,doc.web.pinboard);const restored=await parseArchive(await archive(doc,new Map()));assert.deepEqual(restored.doc.web.pinboard,doc.web.pinboard);
 assert(androidBlockers(doc).some(reason=>reason.includes('Pinboard')));assert.throws(()=>patchPin(doc,'missing',{archived:true}),/no longer available/);assert.throws(()=>patchPin(doc,'a',{color:'invented'}),/supported card/);
 const y=seed(doc,[]);assert.equal(sharedSnapshotProblem(y),'');y.destroy();
});
test('offline text, child insertion and presentation changes merge through sync v3 in either delivery order',()=>{
 const doc=setPinned(fixture(),'a',true),base=applyDocument(new Map(),empty(),doc,{clientID:100}).states;
 const a=patchPin({...doc,tables:{...doc.tables,bullets:doc.tables.bullets.map(n=>n.id==='child'?{...n,text:'Edited on device A'}:n)}},'a',{color:'green'});
 const b=patchPin({...doc,tables:{...doc.tables,bullets:[...doc.tables.bullets,bullet('new-child',{parentId:'a',position:9,text:'Added on device B'})]}},'a',{archived:true});
 const ua=applyDocument(base,doc,a,{clientID:101}).updates,ub=applyDocument(base,doc,b,{clientID:102}).updates;
 const left=projectBuckets(mergeUpdates(mergeUpdates(base,ua),ub)).doc,right=projectBuckets(mergeUpdates(mergeUpdates(base,ub),ua)).doc;
 assert.deepEqual(left,right);assert.equal(left.tables.bullets.find(n=>n.id==='child').text,'Edited on device A');assert(left.tables.bullets.some(n=>n.id==='new-child'));assert.equal(pinPresentation(left,'a').color,'green');assert.equal(pinPresentation(left,'a').archived,true);
});
test('draft colours and pin choice preserve Inbox content, formatted checklists and subsequent typing',async()=>{
 const {editPinDraft,formatPinDraft}=await import('../src/pinboard.mjs');
 let draft={id:'styled',title:'Travel checklist',body:'Tea\n[x] Bread',checklist:true,pinned:false,color:'blue'};
 draft=formatPinDraft(draft,0,draft.body.length,'BOLD');draft=editPinDraft(draft,draft.body+' and fruit');
 let sequence=0;const {doc}=createPinnedNote(fixture(),draft,()=>`styled-${sequence++}`);
 assert.equal(pinnedNotes(doc).some(n=>n.id==='styled'),false);assert.equal(doc.tables.bullets.find(n=>n.id==='styled').parentId,'quick-capture-inbox');assert.equal(pinPresentation(doc,'styled').color,'blue');
 const children=pinBranch(doc,'styled').map(r=>r.node);assert.equal(children[0].text,'Tea');assert.equal(children[1].text,'Bread and fruit');assert.equal(children[1].taskState,'DONE');assert(marks(children[0].formatting,3).some(m=>m.style==='BOLD'));assert(marks(children[1].formatting,children[1].text.length).some(m=>m.style==='BOLD'));
 assert.equal(createPinnedNote(doc,draft).doc,doc);assert.throws(()=>createPinnedNote(doc,{...draft,color:'red'}),/draft has changed/);assert.throws(()=>createPinnedNote(doc,{...draft,pinned:true}),/draft has changed/);assert.throws(()=>createPinnedNote(doc,{...draft,bodyFormatting:''}),/draft has changed/);
});
