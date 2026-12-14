import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collect,reduce} from '../src/connected/reducer.mjs';
import {deskSnapshot,readDesk,deskFromOutline} from '../src/connected/adapters/rn2.mjs';
import {readTool} from '../src/mcp-tools.mjs';
import {bullet} from '../src/domain.mjs';
import {desk} from '../harness/desk.mjs';

const repo=JSON.parse(readFileSync(new URL('../docs/orchestration/fixtures/example-repo.json',import.meta.url),'utf8'));
const deskFixture=JSON.parse(readFileSync(new URL('../docs/orchestration/fixtures/rn2-desk.json',import.meta.url),'utf8'));
const NOW=Date.parse('2026-01-05T18:00:00Z');
const facts=()=>collect(repo,{adapter:'remonook-1',observedAt:'2026-01-05T18:00:00Z'});
const deepFreeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))deepFreeze(v);}return o;};
function shuffle(list,seed){const out=[...list];let s=seed;for(let i=out.length-1;i>0;i--){s=(s*1103515245+12345)%2147483648;const j=s%(i+1);[out[i],out[j]]=[out[j],out[i]];}return out;}

test('replay in any order, and repeated reduces, give identical state', () => {
 const base=facts(),expected=reduce(base,{now:NOW,alias:'reviewer/demo'});
 for(const seed of [1,7,42,99]){
  const shuffled={...base,items:shuffle(base.items,seed),envelopes:shuffle(base.envelopes,seed),plain:shuffle(base.plain,seed),openPulls:shuffle(base.openPulls,seed)};
  assert.deepEqual(reduce(shuffled,{now:NOW,alias:'reviewer/demo'}),expected,'seed '+seed);
 }
 // overlaps() appends warnings in place; a second reduce must not see the first one's states.
 assert.deepEqual(reduce(base,{now:NOW,alias:'reviewer/demo'}),expected);
});

test('reduce never mutates its facts', () => {
 const frozen=deepFreeze(facts());
 assert.doesNotThrow(()=>reduce(frozen,{now:NOW}));
});

test('ownership state is recomputed from now, so staleness appears offline', () => {
 const fresh=reduce(facts(),{now:NOW}),later=reduce(facts(),{now:NOW+3*86400000});
 assert.ok(!fresh.warnings.some(w=>w.kind==='stale-checkpoint'));
 assert.ok(later.warnings.some(w=>w.kind==='stale-checkpoint'));
 assert.throws(()=>reduce(facts(),{}),/explicit time/);
});

test('only open pull requests reach assess, so a closed PR is reported', () => {
 const head='1'.repeat(40);
 const closed={...repo,pulls:[{...repo.pulls[0],state:'closed',head:{...repo.pulls[0].head,sha:head}}]};
 const f=collect(closed,{adapter:'remonook-1'});
 assert.equal(f.openPulls.length,0);
 assert.ok(reduce(f,{now:NOW}).warnings.some(w=>w.kind==='head-changed'));
 const open={...repo,pulls:[{...repo.pulls[0],head:{...repo.pulls[0].head,sha:head}}]};
 assert.ok(!reduce(collect(open,{adapter:'remonook-1'}),{now:NOW}).warnings.some(w=>w.kind==='head-changed'),'matching open head is not flagged');
});

test('warning keys are stable and sorted by severity', () => {
 const s=reduce(facts(),{now:NOW});
 assert.equal(new Set(s.warnings.map(w=>w.key)).size,s.warnings.length);
 const order={blocker:0,attention:1,info:2};
 for(let i=1;i<s.warnings.length;i++)assert.ok(order[s.warnings[i-1].severity]<=order[s.warnings[i].severity]);
});

test('only envelope comments are kept whole; plain comments are bounded summaries', () => {
 const f=facts();
 assert.equal(f.envelopes.length,7);
 assert.ok(f.envelopes.every(e=>/^remonook\//i.test(e.body)));
 assert.equal(f.plain.length,1);
 assert.ok(f.plain[0].summary.length<=500);
 assert.equal(collect(repo,{adapter:'generic-github'}).envelopes.length,0,'the generic adapter keeps no raw bodies');
});

// RN2: in-app reads report further pages only in structured.next_offset (risk R13).
function deskDoc(events){
 const rows=[bullet('root',{text:'Session messages'}),bullet('t1',{text:'2026-01-05-demo-feature · Demo feature',parentId:'root'})];
 events.forEach((e,i)=>rows.push(bullet('e'+(i+1),{text:'RN2 '+JSON.stringify(e),parentId:'t1',position:i})));
 return {tables:{bullets:rows},web:{},revision:1};
}
const event=(i,extra)=>({at:`2026-01-05T08:${String(i%60).padStart(2,'0')}:00Z`,from:'writer/demo',to:'asta/integration',kind:'QUESTION',text:'Question '+i+'.',...extra});

test('a desk larger than one page is read completely', () => {
 const events=[{at:'2026-01-05T08:00:00Z',from:'asta/integration',to:'writer/demo',kind:'ASSIGN',text:'Assigned.'},...Array.from({length:450},(_, i)=>event(i+1))];
 const doc=deskDoc(events),read=({offset})=>readTool(doc,'read_page',{id:'root',offset,max_bullets:400});
 const first=read({offset:0});
 assert.notEqual(first.structured.next_offset,null,'the fixture needs more than one page');
 assert.ok(!first.text.includes('next_offset'),'desk()\'s own guard cannot see the truncation');
 assert.throws(()=>deskSnapshot([first]),/incomplete/);
 const markdown=readDesk(read);
 assert.equal((markdown.match(/^# /gm)||[]).length,1,'repeated headings are removed');
 const report=desk(markdown,{plan:deskFixture.plan,now:Date.parse('2026-01-05T13:00:00Z')});
 assert.equal(report.work[0].messages,451,'no event is lost');
});

test('the shipped RN2 fixture replays through read_page output too', () => {
 const lines=deskFixture.markdown.trim().split('\n').slice(1).filter(l=>l.startsWith('  - RN2 '));
 const doc=deskDoc(lines.map(l=>JSON.parse(l.slice(8).replace(/ <!--.*$/,''))));
 const markdown=readDesk(({offset})=>readTool(doc,'read_page',{id:'root',offset,max_bullets:400}));
 const s=reduce(collect(null,{adapter:'rn2',desk:{plan:deskFixture.plan,markdown}}),{now:Date.parse('2026-01-05T13:00:00Z')});
 assert.equal(s.tasks[0].status,'awaiting takeover');
 assert.equal(s.tasks[0].messages,4);
});

test('reading the desk from the outline keeps Markdown characters that read_page escapes', () => {
 const events=[{at:'2026-01-05T08:00:00Z',from:'asta/integration',to:'writer/demo',kind:'ASSIGN',text:'Assigned.'},
  {at:'2026-01-05T08:10:00Z',from:'writer/demo',to:'asta/integration',kind:'ACK',reply:'e1',text:'Read *bold* and _x_ in `code`.'}];
 const doc=deskDoc(events),now=Date.parse('2026-01-05T13:00:00Z');
 const viaOutline=desk(deskFromOutline(doc.tables.bullets,'root'),{plan:deskFixture.plan,now});
 assert.equal(viaOutline.work[0].status,'acknowledged');
 assert.equal(viaOutline.work[0].messages,2);
 // read_page escapes \* \_ \` inside the JSON, which desk() then rejects (risk R15).
 const viaReadPage=desk(readDesk(({offset})=>readTool(doc,'read_page',{id:'root',offset})),{plan:deskFixture.plan,now});
 assert.equal(viaReadPage.work[0].messages,1);
 assert.ok(viaReadPage.work[0].warnings.some(w=>/Invalid event JSON/.test(w)));
 assert.throws(()=>deskFromOutline(doc.tables.bullets,'t1'),/Session messages/);
});
