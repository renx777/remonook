import test from 'node:test';
import assert from 'node:assert/strict';
import {assess,format,guardPublication,inbox,nextSteps,overlaps,parse} from '../harness/protocol.mjs';

const head='a'.repeat(40),base='b'.repeat(40);
const first='writer/one',second='editor/two';
const claim={kind:'CLAIM',base,paths:['src/pages'],next:'Test links'};
const handoff={kind:'HANDOFF',pr:11,head,to:second,tests:'Guest passed',risk:'Mobile pending',next:'Check touch'};
const takeover={kind:'TAKEOVER',pr:11,head,from:second,reply:2};
const stamp='2026-12-12T08:00:00Z';
const comment=(id,e)=>({id,created_at:stamp,updated_at:stamp,author_association:'OWNER',
  body:format({task:10,from:first,to:'team',...e},'Example')});
const run=(events,sha=head,time=stamp)=>assess({number:10},events,new Map([[11,{head:{sha}}]]),Date.parse(time));
const start=comment(1,claim),pass=comment(2,handoff),accept=comment(3,takeover);

test('directed handoff retains paths and the exact accepted commit across sessions',()=>{
  const pending=run([pass,start]);
  assert.equal(pending.owner,first);
  assert.equal(pending.status,'awaiting takeover');
  assert.equal(inbox([pending],second)[0].id,2);
  const active=run([accept,start,pass]);
  assert.equal(active.owner,second);
  assert.deepEqual(active.paths,claim.paths);
  assert.deepEqual(active.snapshot,{pr:11,head});
  assert.ok(!inbox([active],second).some(e=>e.id===2));
  assert.equal(run([start,pass,accept,comment(4,{kind:'RELEASE',from:second})]).status,'released');
});
test('competing claims, wrong recipient, changed commit and withdrawn handoff fail closed',()=>{
  for(const events of [
    [start,comment(2,{...claim,from:second})],
    [start,pass,comment(3,{...takeover,from:'other/session'})],
    [start,pass,comment(3,{...takeover,head:base})],
    [start,pass,comment(3,{kind:'CHECKPOINT',next:'More work'}),comment(4,takeover)]
  ]){
    const s=run(events);
    assert.equal(s.owner,first);
    assert.equal(s.warnings.length,1);
  }
});
test('stale handoffs and reviews are flagged, inactivity never releases ownership',()=>{
  const state=run([start,pass,comment(4,{kind:'REVIEW',pr:11,head})],base,'2026-12-14T08:00:00Z');
  assert.equal(state.warnings.length,3);
  assert.equal(state.owner,first);
  assert.ok(nextSteps(state,{dirty:true},null).some(x=>x.includes('worktree')));
});
test('ignore plain comments and flag malformed, edited, untrusted or misrouted events',()=>{
  const s=run([{body:'plain'}, {...start,body:' REMONOOK/1 {}'}, {...start,updated_at:'later'},
    {...start,author_association:'NONE'},comment(5,{...claim,task:90})]);
  assert.equal(s.events.length,0);
  assert.equal(s.warnings.length,4);
  assert.throws(()=>parse('REMONOOK/1 {}',1));
  assert.throws(()=>comment(7,{...claim,paths:['../file']}));
  assert.throws(()=>comment(7,{...handoff,tests:''}));
  assert.throws(()=>guardPublication('password=example'));
});
test('ACK is scoped to its recipient and blockers preserve task state',()=>{
  const ask=comment(2,{kind:'QUESTION',to:second});
  const blocked=comment(3,{kind:'BLOCKED',next:'Await clarification'});
  const ack=comment(4,{kind:'ACK',reply:2,from:second,to:first});
  const s=run([start,ask,blocked,ack]);
  assert.equal(s.status,'blocked');
  assert.ok(!inbox([s],second).some(e=>e.id===2));
  assert.ok(!inbox([run([ask])],'editor/three').length);
});
test('file and directory overlap is segment aware',()=>{
  const other=(task,path)=>({task,owner:second,paths:[path],warnings:[]});
  const states=overlaps([run([start]),other(20,'src/pages/toolbar.ts'),other(21,'src/pages2')]);
  assert.deepEqual(states.map(s=>s.warnings.length),[1,1,0]);
});
