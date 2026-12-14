import test from 'node:test';
import assert from 'node:assert/strict';
import {bullet} from '../src/domain.mjs';
import {createDeskReader,defaultDesk,findDesks,liveDeskFacts,scanWorkspace} from '../src/connected/sources/desk-outline.mjs';
import {reduce} from '../src/connected/reducer.mjs';
import {workspace,pagesEvents} from './fixtures/connected-desk.mjs';

const NOW=Date.parse('2026-12-13T12:00:00Z');
test('desks are found by title, ignoring simple formatting', () => {
 const nodes=workspace();
 // The usual layout (Agent desk → Session messages) is one desk: the innermost is offered, so no choice is needed.
 assert.deepEqual(findDesks(nodes).map(d=>[d.id,d.title,d.path]),[['sm','Session messages','RemoNook Development › Agent desk']]);
 assert.deepEqual(findDesks(nodes.map(n=>n.id==='sm'?{...n,text:'Threads'}:n)).map(d=>d.id),['desk']);
 assert.deepEqual(findDesks([...nodes,bullet('b',{text:'**Session messages**'})]).map(d=>d.id),['b','sm'],'a separate desk elsewhere is a real choice');
 assert.deepEqual(findDesks([bullet('a',{text:'Groceries'})]),[],'an account without a desk sees nothing');
 assert.deepEqual(findDesks(null),[]);
});

test('the default desk is the stored choice, the only desk, or the only desk with threads', () => {
 const nodes=[...workspace({events:pagesEvents}),bullet('empty',{text:'Session messages'})];
 const desks=findDesks(nodes);
 assert.deepEqual(desks.map(d=>[d.id,d.threads]),[['empty',0],['sm',2]]);
 assert.equal(defaultDesk(desks),'sm','an empty desk never displaces the real one');
 assert.equal(defaultDesk(desks,'empty'),'empty','a choice made on this device wins');
 assert.equal(defaultDesk(desks,'gone'),'sm','a stale choice is ignored');
 assert.equal(defaultDesk([{id:'a',threads:1},{id:'b',threads:3}]),'','two real desks need a choice');
 assert.equal(defaultDesk([{id:'a',threads:0}]),'a');
 assert.equal(defaultDesk([]),'');
});

test('the live desk replays with the bundled roster, from either desk bullet', () => {
 const nodes=workspace({events:pagesEvents});
 for(const root of ['sm','desk']){
  const {facts,error}=liveDeskFacts(nodes,root,{observedAt:'2026-12-13T12:00:00Z'});
  assert.equal(error,'',root);
  assert.equal(error,'');
  assert.equal(facts.project.access,'private');
  const s=reduce(facts,{now:NOW});
  const pages=s.tasks.find(t=>t.task==='2026-12-12-pages-advanced');
  assert.equal(pages.status,'active',root);
  assert.equal(pages.owner,'opus/pages');
  assert.equal(pages.messages,3,'the ACK with Markdown characters is not lost (R15)');
  assert.ok(s.tasks.some(t=>t.status==='missing'),'roster rows without a thread are reported, not hidden');
 }
});

test('staleness follows the clock and unregistered threads are ignored', () => {
 const nodes=workspace({events:pagesEvents,extraThreads:['2099-01-01-unknown · Not in the roster']});
 const {facts}=liveDeskFacts(nodes,'sm',{observedAt:'2026-12-13T12:00:00Z'});
 const soon=Date.parse('2026-12-12T12:00:00Z');
 assert.ok(!reduce(facts,{now:soon}).warnings.some(w=>w.kind==='stale-checkpoint'));
 assert.ok(reduce(facts,{now:soon+3*86400000}).warnings.some(w=>w.kind==='stale-checkpoint'));
 assert.ok(!reduce(facts,{now:NOW}).tasks.some(t=>t.task.startsWith('2099')));
});

test('a removed or wrong desk bullet gives an honest error', () => {
 assert.match(liveDeskFacts(workspace(),'gone').error,/not in this workspace/);
 assert.match(liveDeskFacts(workspace(),'t-pages').error,/Session messages or Agent desk/);
 // A desk in Trash (itself or a parent) is neither offered nor read.
 const trashed=workspace({events:pagesEvents}).map(n=>n.id==='desk'?{...n,deleted:true}:n);
 assert.deepEqual(findDesks(trashed),[]);
 assert.match(liveDeskFacts(trashed,'sm').error,/in Trash/);
});

test('reading the live desk never changes the notes', () => {
 const nodes=workspace({events:pagesEvents});
 const before=JSON.stringify(nodes);
 for(const n of nodes)Object.freeze(n);
 Object.freeze(nodes);
 const {facts,error}=liveDeskFacts(nodes,'sm');
 assert.equal(error,'');
 reduce(facts,{now:NOW});
 assert.equal(JSON.stringify(nodes),before);
});

test('a large desk in a large workspace replays quickly, and edits elsewhere reuse the last replay', () => {
 const many=[...pagesEvents,...Array.from({length:5000},(_,i)=>({at:'2026-12-12T10:00:00Z',from:'opus/pages',to:'team',kind:'CHECKPOINT',next:'Continue '+i+'.',text:'Progress '+i+'.'}))];
 const others=Array.from({length:100000},(_,i)=>bullet('n'+i,{text:'Note '+i,parentId:i%10?'n'+(i-i%10):null,position:i%10}));
 let nodes=[...workspace({events:many}),...others];
 const read=createDeskReader(),observedAt='2026-12-13T12:00:00Z';
 // First open: one scan, finding the desk, one replay.
 let started=performance.now();
 let scan=scanWorkspace(nodes);
 const [desk]=findDesks(nodes,scan);
 const first=read(nodes,desk.id,{observedAt,scan});
 const s=reduce(first.facts,{now:NOW});
 const firstMs=performance.now()-started;
 assert.equal(desk.id,'sm');
 assert.equal(s.tasks.find(t=>t.task==='2026-12-12-pages-advanced').messages,5003);
 assert.ok(firstMs<3000,'advisory budget; first read took '+Math.round(firstMs)+' ms');
 // An edit outside the desk: the scan runs again, the replay does not.
 nodes=nodes.map(n=>n.id==='n5'?{...n,text:'Edited'}:n);
 started=performance.now();
 scan=scanWorkspace(nodes);
 findDesks(nodes,scan);
 const again=read(nodes,'sm',{observedAt,scan});
 const editMs=performance.now()-started;
 assert.equal(again,first,'the previous replay is reused');
 assert.ok(editMs<1000,'advisory budget; an unrelated edit took '+Math.round(editMs)+' ms');
 // An edit inside the desk is replayed.
 nodes=nodes.map(n=>n.id==='ev5'?{...n,text:'RN2 '+JSON.stringify({at:'2026-12-12T11:00:00Z',from:'opus/pages',to:'team',kind:'BLOCKED',next:'Wait.',text:'Blocked.'})}:n);
 const changed=read(nodes,'sm',{observedAt});
 assert.notEqual(changed,first);
 assert.equal(reduce(changed.facts,{now:NOW}).tasks.find(t=>t.task==='2026-12-12-pages-advanced').messages,5003);
});
