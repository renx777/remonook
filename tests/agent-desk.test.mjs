import {readiness} from '../harness/readiness.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {desk,deskDraft,roster,escapeMarkdown,unescapeMarkdown} from '../harness/desk.mjs';
import {parseMarkdown,inlineMarkdown} from '../src/ai-markdown.mjs';
import {parse,format} from '../harness/protocol.mjs';

const plan=roster();
const [integration,pages,perf]=plan;
const now=Date.parse('2026-12-12T12:00:00Z');
const head='e'.repeat(40);
const live={prs:new Map([[23,{head:{sha:head}}]]),main:head,states:[]};
const line=(text,id)=>text+' <!-- id='+id+' v=one -->';
const root=line('# Session messages','root');
const thread=t=>line('- '+t.change+' · '+t.agent,t.agent.split('/')[0]);
const event=(id,kind,from,to,extra={})=>line('  - RN2 '+JSON.stringify({
  at:'2026-12-12T11:00:00Z',text:kind,kind,from,to,...extra
}),id);
const assign=t=>event('offer','ASSIGN',integration.agent,t.agent);
const claim=t=>event('claim','CLAIM',t.agent,'team',{base:head,next:'Implement'});
const report=(lines,options={})=>desk([root,thread(pages),assign(pages),...lines].join('\n'),{plan:[pages],now,live,...options});

test('three independent assignments cover the intended roles without path conflicts',()=>{
  assert.deepEqual(plan.map(t=>t.agent),['asta/integration','opus/pages','sol/performance']);
  assert.ok(plan.every(t=>!t.warnings.length));
  assert.throws(()=>roster([pages,pages]));
  assert.ok(roster([pages,{...perf,paths:['src']}]).every(r=>r.warnings.length));
});
test('only the intended recipient can acknowledge and claim, with bullet IDs for replies',()=>{
  const initial=report([],{agent:pages.agent});
  assert.equal(initial.inbox[0].id,'offer');
  assert.equal(initial.work[0].status,'assigned');
  assert.equal(initial.work[0].owner,undefined);
  const ack=event('yes','ACK',pages.agent,integration.agent,{reply:'offer'});
  const accepted=report([ack],{agent:pages.agent});
  assert.equal(accepted.work[0].status,'acknowledged');
  assert.deepEqual(accepted.inbox,[]);
  const active=report([ack,claim(pages),claim(perf)]).work[0];
  assert.equal(active.owner,pages.agent);
  assert.deepEqual(active.paths,pages.paths);
  assert.equal(active.warnings.length,1);
});
test('private checkpoint, handoff and exact takeover maintain continuity',()=>{
  const lines=[claim(pages),event('progress','CHECKPOINT',pages.agent,integration.agent,{next:'Verify'}),
    event('transfer','HANDOFF',pages.agent,integration.agent,{pr:23,head,tests:'passed',risk:'mobile',next:'Review'})];
  const offered=report(lines).work[0];
  assert.equal(offered.status,'awaiting takeover');
  assert.equal(offered.owner,pages.agent);
  assert.ok(report(lines,{live:undefined}).work[0].warnings.length);
  const accept=event('take','TAKEOVER',integration.agent,pages.agent,{pr:23,head,reply:'transfer'});
  assert.equal(report([...lines,accept]).work[0].owner,integration.agent);
  assert.equal(report([...lines,accept,event('finish','RELEASE',integration.agent,'team')]).work[0].status,'released');
});
test('live scope and stale base warnings, truncated data and malformed events',()=>{
  const other={task:77,owner:perf.agent,paths:['src'],warnings:[]};
  const result=report([claim(pages),line('  - RN2 {','bad')],{live:{...live,main:'f'.repeat(40),states:[other]}});
  assert.equal(result.work[0].warnings.length,3);
  assert.throws(()=>report(['next_offset: 200']));
  assert.throws(()=>report([thread(pages)]));
  assert.throws(()=>report(['  - RN2 {}']));
  assert.throws(()=>format({task:1,kind:'ASSIGN',from:integration.agent,to:pages.agent},'Private only'));
  assert.throws(()=>parse('REMONOOK/1 {}',2));
});

test('draft stays offline, round-trips and rejects unintended ownership and secrets',()=>{
  const payload={kind:'CLAIM',from:pages.agent,to:'team',text:'Isolated branch',base:head,next:'Review'};
  const draft=deskDraft(pages.change,payload,new Date(now));
  assert.equal(report([line('  '+draft,'claimed')]).work[0].owner,pages.agent);
  assert.throws(()=>deskDraft(perf.change,payload));
  assert.throws(()=>deskDraft(pages.change,{...payload,text:'password=example'}));
  assert.throws(()=>deskDraft(pages.change,{...payload,text:'First\nSecond'}));
  assert.ok(report([line('  '+deskDraft(pages.change,{...payload,paths:['src']}),'wide')]).attention.length);
});

test('integration recognizes a delivered branch without inventing an acknowledgement', () => {
  const row = report([]);
  const merged = {number:213, branch:pages.branch, base:'main', merged:true, inMain:true, head};
  const result = readiness(row, [merged], {main:head, staging:{branch:'main', commit:head}}, now);
  assert.equal(result.tasks[0].status, 'merged');
  assert.equal(result.tasks[0].acknowledged, false);
  assert.equal(result.attention, true);
  assert.deepEqual(result.missingAdoption, [pages.agent]);
  assert.ok(!JSON.stringify(result).includes('ASSIGN'));
});

test('readiness detects stale invitations, conflicting files, drafts and missing evidence', () => {
  const work = [pages, perf].map(t => ({...t, assignment:{at:'2026-12-10T00:00:00Z'}, status:'assigned'}));
  const pulls = work.map((t, i) => ({branch:t.branch, number:i+1, head, state:'open',
    base:'main', draft:true, mergeable:false, files:['shared.txt'], checks:[]}));
  const result = readiness({work}, pulls, {main:head}, now);
  assert.equal(result.attention, true);
  assert.match(result.warnings.join(' '), /shared.txt/);
  assert.match(result.warnings.join(' '), /staging/);
  for (const task of result.tasks) {
    assert.match(task.issues.join(' '), /24 hours/);
    assert.ok(task.issues.includes('Draft PR.'));
    assert.match(task.issues.join(' '), /Required checks/);
  }
});

test('only an accepted claim and assignment acknowledgement survive release as adoption evidence', () => {
  const ack = event('ack', 'ACK', pages.agent, integration.agent, {reply:'offer'});
  const release = event('release', 'RELEASE', pages.agent, 'team');
  const missing = lines => readiness(report(lines), [], {main:head}, now).missingAdoption;
  assert.deepEqual(missing([ack]), [pages.agent]);
  assert.deepEqual(missing([claim(pages), release]), [pages.agent]);
  assert.deepEqual(missing([ack, event('fake','CLAIM',perf.agent,'team',{base:head,next:'work'})]), [pages.agent]);
  assert.deepEqual(missing([ack, claim(pages), release]), []);
});

test('unregistered branches still participate in overlap checks and report verified delivery', () => {
  const pulls = [1,2,3].map(number => ({number, branch:'extra/'+number, state:'open', files:['shared','shared']}));
  pulls.push({number:4, branch:'merged', state:'closed', merged:true, base:'main', inMain:true});
  const {warnings} = readiness(report([]), pulls, {main:head}, now);
  assert.equal(warnings.filter(w => w.includes('both change shared')).length, 3);
  assert.ok(warnings.includes('Unmatched PR 4 already integrated on main.'));
});

test('events whose text uses Markdown characters survive the connector round trip',()=>{
  const text='Fix *bold*, snake_case_ and `code` in C:\\temp with "quotes" ==x== [[link]] #tag |a|';
  const payload={kind:'CLAIM',from:pages.agent,to:'team',text,base:head,next:'Review'};
  const draft=deskDraft(pages.change,payload,new Date(now));
  // write_notes parses the draft as Markdown: the stored bullet must be the literal event line.
  const [stored]=parseMarkdown(draft);
  assert.equal(stored.formatting,'');
  assert.equal(JSON.parse(stored.text.slice(4)).text,text);
  // read_page escapes the stored text again (escapeText in src/ai-markdown.mjs).
  const read=inlineMarkdown(stored.text);
  assert.notEqual(read,stored.text);
  const result=report([line('  - '+read,'escaped')]);
  assert.deepEqual(result.work[0].warnings,[]);
  assert.equal(result.work[0].owner,pages.agent);
  assert.equal(result.work[0].latest.text,text);
});
test('connector-escaped events written before this fix still parse',()=>{
  const event={at:'2026-12-12T11:00:00Z',text:'Use `desk` and *care* on a_b_ \\ "q"',kind:'CLAIM',from:pages.agent,to:'team',base:head,next:'Implement'};
  const escaped=inlineMarkdown('RN2 '+JSON.stringify(event));
  const result=report([line('  - '+escaped,'legacy')]);
  assert.ok(!result.work[0].warnings.some(w=>w.includes('Invalid event JSON')));
  assert.equal(result.work[0].latest.text,event.text);
  assert.equal(result.work[0].owner,pages.agent);
});
test('Markdown escaping is exactly reversible',()=>{
  for(const s of ['plain','\\','\\\\*','a\\*b','*_`=<>~[]#|','\\n "x"']){
    assert.equal(unescapeMarkdown(escapeMarkdown(s)),s);
    assert.equal(unescapeMarkdown(inlineMarkdown(s)),s);
  }
});
