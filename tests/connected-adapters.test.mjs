import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assess} from '../harness/protocol.mjs';
import {collect,reduce,detectAdapters,ADAPTERS} from '../src/connected/reducer.mjs';
import {validityFor} from '../src/connected/model.mjs';

const repo=JSON.parse(readFileSync(new URL('../docs/orchestration/fixtures/example-repo.json',import.meta.url),'utf8'));
const deskFixture=JSON.parse(readFileSync(new URL('../docs/orchestration/fixtures/rn2-desk.json',import.meta.url),'utf8'));
const NOW=Date.parse('2026-01-05T18:00:00Z');
const SHA='a'.repeat(40),HEAD='1'.repeat(40);
const envelope=(id,header,text='Summary.',extra={})=>({id,user:{login:'demo-owner'},author_association:'OWNER',created_at:`2026-01-05T0${id%10}:00:00Z`,updated_at:`2026-01-05T0${id%10}:00:00Z`,
 body:'REMONOOK/1 '+JSON.stringify(header)+'\n\n'+text,html_url:'https://github.com/example-org/example-repo/issues/12#issuecomment-'+id,...extra});
const withComments=(comments,pulls=repo.pulls)=>({...repo,pulls,comments:{12:comments}});

test('REMONOOK/1 fixture matches the documented oracle', () => {
 const s=reduce(collect(repo,{adapter:'remonook-1',observedAt:'2026-01-05T18:00:00Z'}),{now:NOW,alias:'reviewer/demo'});
 assert.deepEqual(s.tasks.map(t=>[t.task,t.status,t.owner]),[['12','awaiting takeover','writer/demo']]);
 assert.deepEqual(s.events.map(e=>e.rawKind),['CLAIM','CHECKPOINT','HANDOFF','QUESTION']);
 assert.deepEqual(s.flagged.map(e=>[e.sourceId.split(':').pop(),e.validity]),[['9005','unauthorized'],['9006','edited'],['9007','malformed']]);
 assert.deepEqual(s.inbox.map(id=>id.split(':').pop()),['9003','9002','9001']);
 const kinds=s.warnings.map(w=>w.kind);
 for(const kind of ['unacknowledged','head-changed','unanswered-question','unauthorized-event','edited-event','malformed-event'])assert.ok(kinds.includes(kind),kind);
 // The hostile comment is not an envelope: it stays plain context and never becomes an event.
 assert.equal(s.context.length,1);
 assert.equal(s.counts.openIssues,1,'PR duplicates are not counted as issues');
 assert.equal(s.counts.openPulls,1);
 assert.deepEqual(s.agents.map(a=>[a.alias,a.assurance]),[['reviewer/demo','declared'],['writer/demo','declared']]);
});

test('REMONOOK/1 task state matches assess() exactly (parity)', () => {
 const scenarios=[
  repo.comments[12],
  [envelope(1,{task:12,kind:'CLAIM',from:'a/one',to:'team',base:SHA,paths:['src/x'],next:'Go.'})],
  [envelope(1,{task:12,kind:'CLAIM',from:'a/one',to:'team',base:SHA,paths:['src/x'],next:'Go.'}),
   envelope(2,{task:12,kind:'CLAIM',from:'b/two',to:'team',base:SHA,paths:['src/x'],next:'Go.'})],
  [envelope(1,{task:12,kind:'CLAIM',from:'a/one',to:'team',base:SHA,paths:['src/x'],next:'Go.'}),
   envelope(2,{task:12,kind:'BLOCKED',from:'a/one',to:'team',next:'Wait for review.'})],
  [envelope(1,{task:12,kind:'CLAIM',from:'a/one',to:'team',base:SHA,paths:['src/x'],next:'Go.'}),
   envelope(2,{task:12,kind:'RELEASE',from:'a/one',to:'team'})],
 ];
 for(const comments of scenarios){
  const s=reduce(collect(withComments(comments),{adapter:'remonook-1'}),{now:NOW});
  const prs=new Map(repo.pulls.filter(p=>p.state==='open').map(p=>[p.number,p]));
  const direct=assess({number:12,title:'Example parser'},comments,prs,NOW);
  assert.equal(s.tasks[0].status,direct.status);
  assert.equal(s.tasks[0].owner,direct.owner??null);
  assert.equal(s.events.length,direct.events.length);
 }
});

test('a competing claim is rejected, not malformed', () => {
 const s=reduce(collect(withComments([
  envelope(1,{task:12,kind:'CLAIM',from:'a/one',to:'team',base:SHA,paths:['src/x'],next:'Go.'}),
  envelope(2,{task:12,kind:'CLAIM',from:'b/two',to:'team',base:SHA,paths:['src/x'],next:'Go.'}),
 ]),{adapter:'remonook-1'}),{now:NOW});
 assert.equal(s.tasks[0].owner,'a/one');
 assert.deepEqual(s.flagged.map(e=>e.validity),['rejected']);
 assert.ok(s.warnings.some(w=>w.kind==='protocol-conflict'&&/Competing claim by b\/two/.test(w.message)));
});

test('validity table is pinned to the harness wording', () => {
 const table={
  'Unverified contributor':'unauthorized','Edited event, recheck thread':'edited','Invalid JSON':'malformed',
  'Competing claim by b/two':'rejected','Wrong owner for CHECKPOINT':'rejected','Acknowledgement by wrong recipient':'rejected',
  'Unknown reply target':'rejected','Handoff missing, superseded or addressed elsewhere':'rejected','PR does not match thread':'rejected',
  'Claim must match assignment':'rejected','Invalid assignment':'rejected','Duplicate event ID':'rejected',
  'Expected REMONOOK/1 header':'malformed','Unknown field':'malformed','Wrong task thread':'malformed','Supply full base SHA':'malformed',
 };
 for(const [reason,validity] of Object.entries(table))assert.equal(validityFor(reason),validity,reason);
 // The harness still uses these exact phrases.
 const source=readFileSync(new URL('../harness/protocol.mjs',import.meta.url),'utf8');
 for(const phrase of ['Unverified contributor','Edited event, recheck thread','Competing claim by','Wrong owner for','Acknowledgement by wrong recipient','Unknown reply target','Handoff missing, superseded or addressed elsewhere','PR does not match thread','Claim must match assignment'])
  assert.ok(source.includes(phrase),phrase);
});

test('RN2 fixture matches the documented oracle and stays task-state only', () => {
 const s=reduce(collect(null,{adapter:'rn2',desk:deskFixture}),{now:Date.parse('2026-01-05T13:00:00Z')});
 assert.deepEqual(s.tasks.map(t=>[t.task,t.status,t.owner,t.messages]),[['2026-01-05-demo-feature','awaiting takeover','writer/demo',4]]);
 assert.deepEqual(s.flagged.map(e=>[e.sourceId,e.validity]),[['rn2:e5','rejected']]);
 assert.equal(s.events.length,0,'per-event desk records need a harness export first');
 assert.ok(s.warnings.some(w=>w.kind==='partial-data'&&/offline/.test(w.message)));
 assert.ok(s.warnings.some(w=>w.kind==='unacknowledged'));
});

test('RN2 reports a missing or unreadable desk honestly', () => {
 assert.equal(reduce(collect(null,{adapter:'rn2'}),{now:NOW}).warnings[0].kind,'partial-data');
 const s=reduce(collect(null,{adapter:'rn2',desk:{plan:deskFixture.plan,markdown:'not a desk'}}),{now:NOW});
 assert.match(s.warnings[0].message,/could not be read/);
});

test('HARNESS/1 is detected but never parsed', () => {
 const d=detectAdapters({files:{'harness/PROTOCOL.md':'Uses HARNESS/1 envelopes'},sampleComments:[{body:'HARNESS/1 {"kind":"ASSIGN"}'}]});
 assert.equal(d.find(a=>a.id==='harness-1').confidence,0.75);
 const s=reduce(collect(repo,{adapter:'harness-1'}),{now:NOW});
 assert.equal(s.adapter.status,'unsupported');
 assert.equal(s.tasks.length,0);
 assert.equal(s.context.length,8,'every comment stays plain context');
 assert.match(s.warnings[0].message,/not supported yet/);
});

test('detection ranks by evidence and always offers generic GitHub', () => {
 const none=detectAdapters({files:{},sampleComments:[]});
 assert.equal(none[0].id,'generic-github');
 assert.equal(none.length,ADAPTERS.length);
 const files={'AGENTS.md':'REMONOOK/1 rules'};
 assert.equal(detectAdapters({files,sampleComments:[]})[0].confidence,0.5,'a file alone tops out at 0.5');
 assert.equal(detectAdapters({files,sampleComments:repo.comments[12]})[0].id,'remonook-1');
});

test('generic GitHub keeps every comment as plain context and invents no agents', () => {
 const s=reduce(collect(repo,{adapter:'generic-github'}),{now:NOW});
 assert.equal(s.tasks.length,0);
 assert.equal(s.agents.length,0);
 assert.equal(s.context.length,8);
 assert.ok(s.context.every(e=>e.summary.length<=500&&e.kind==='plain'));
});
