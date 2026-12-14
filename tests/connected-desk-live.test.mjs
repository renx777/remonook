import test from 'node:test';
import assert from 'node:assert/strict';
import {bullet} from '../src/domain.mjs';
import {findDesks,liveDeskFacts} from '../src/connected/sources/desk-outline.mjs';
import {reduce} from '../src/connected/reducer.mjs';
import {workspace,pagesEvents} from './fixtures/connected-desk.mjs';

const NOW=Date.parse('2026-12-13T12:00:00Z');
test('desks are found by title, ignoring simple formatting', () => {
 const nodes=workspace();
 assert.deepEqual(findDesks(nodes).map(d=>[d.id,d.title]),[['desk','Agent desk'],['sm','Session messages']]);
 assert.equal(findDesks([...nodes,bullet('b',{text:'**Session messages**'})]).length,3);
 assert.deepEqual(findDesks([bullet('a',{text:'Groceries'})]),[],'an account without a desk sees nothing');
 assert.deepEqual(findDesks(null),[]);
});

test('the live desk replays with the bundled roster, from either desk bullet', () => {
 const nodes=workspace({events:pagesEvents});
 for(const root of ['sm','desk']){
  const {facts,error}=liveDeskFacts(nodes,root,{observedAt:'2026-12-13T12:00:00Z'});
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
 reduce(liveDeskFacts(nodes,'sm').facts,{now:NOW});
 assert.equal(JSON.stringify(nodes),before);
});

test('a large desk replays quickly', () => {
 const many=[...pagesEvents,...Array.from({length:5000},(_,i)=>({at:'2026-12-12T10:00:00Z',from:'opus/pages',to:'team',kind:'CHECKPOINT',next:'Continue '+i+'.',text:'Progress '+i+'.'}))];
 const nodes=workspace({events:many});
 const started=performance.now();
 const s=reduce(liveDeskFacts(nodes,'sm').facts,{now:NOW});
 const elapsed=performance.now()-started;
 assert.equal(s.tasks.find(t=>t.task==='2026-12-12-pages-advanced').messages,5003);
 assert.ok(elapsed<3000,'advisory budget; took '+Math.round(elapsed)+' ms');
});
