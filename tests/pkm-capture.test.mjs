import test from 'node:test';
import assert from 'node:assert/strict';
import {splitTranscript,structureTranscript,applyVoiceItems} from '../src/voice-capture.mjs';
import {queryOf,queryResults} from '../src/query-block.mjs';
import {searchMatcher} from '../src/search.mjs';
import {localGraph} from '../src/local-graph.mjs';
import {newToken,tokenFromRecipient,captureText,htmlToText,receiveEmail,inboxEmailRoute} from '../cloud/inbox-email.mjs';
import {empty} from './.build/data.mjs';
import {INBOX_ID} from '../src/inbox.mjs';

const today='2026-12-10',b=(id,parentId,text,extra={})=>({id,parentId,text,position:0,taskState:'NONE',...extra});
let n=0;const uuid=()=>'id-'+(++n);

test('voice capture splits a ramble and sorts it into tasks, events and notes', () => {
  assert.deepEqual(splitTranscript('Buy milk. Then call mum; and also water plants'), ['Buy milk','call mum','water plants']);
  const items=structureTranscript('Buy milk tomorrow. Remind me to call the dentist Friday at 3pm. Meeting with Sara next Monday at 10am. Idea: the new logo could use a warmer orange. Pay rent by the 15th, high priority.',today,uuid);
  assert.equal(items.length,5);
  assert.equal(items[0].kind,'task');assert.equal(items[0].date,'2026-12-11');
  assert.equal(items[1].kind,'event');assert.equal(items[1].time,'15:00');
  assert.equal(items[2].kind,'event');assert.equal(items[2].date,'2026-12-21');
  assert.equal(items[3].kind,'note');
  assert.equal(items[4].kind,'task');assert.equal(items[4].priority,3);
});

test('voice capture adds every item in one change', () => {
  const items=structureTranscript('Buy milk tomorrow. Remind me to call the dentist Friday at 3pm. Idea: warmer orange.',today,uuid);
  const {doc,counts}=applyVoiceItems(empty(),items,today,uuid);
  assert.deepEqual(counts,{task:1,event:1,note:1});
  assert.ok(doc.tables.bullets.some(x=>x.text.startsWith('Buy milk')&&x.taskState==='TODO'));
  assert.ok(doc.tables.bullets.some(x=>x.parentId===INBOX_ID&&/warmer orange/.test(x.text)));
  assert.equal(applyVoiceItems(empty(),[],today,uuid).counts.task,0);
});

test('query blocks read their search and list matches without themselves', () => {
  assert.equal(queryOf('#query is:todo #work'),'is:todo #work');
  assert.equal(queryOf('#query'),'');
  assert.equal(queryOf('#queryable notes'),null);
  assert.equal(queryOf('Plain'),null);
  const nodes=[b('q',null,'#query is:todo'),b('q1','q','is:todo child',{taskState:'TODO'}),b('p',null,'Project'),b('t1','p','Write report',{taskState:'TODO'}),b('t2','p','Done thing',{taskState:'DONE'}),b('q2',null,'#query is:todo',{taskState:'TODO'})];
  for(let i=0;i<30;i++)nodes.push(b('x'+i,'p','Task '+i,{taskState:'TODO'}));
  const r=queryResults(nodes,'q','is:todo',searchMatcher(nodes));
  assert.equal(r.total,31);assert.equal(r.items.length,20);
  assert.ok(!r.items.some(i=>['q','q1','q2'].includes(i.id)));
  assert.equal(r.items[0].path,'Project');
  assert.equal(queryResults(nodes,'q','',searchMatcher(nodes)).total,0);
});

test('local graph links, backlinks, tags and a second hop', () => {
  const nodes=[b('a',null,'Alpha #proj'),b('a1','a','see [[Beta|b]]'),b('b',null,'Beta'),b('c',null,'Gamma links [[Beta|b]]'),b('d',null,'Delta [[Alpha|a]]'),b('e',null,'Echo')];
  const g=localGraph(nodes,'a');
  const by=Object.fromEntries(g.nodes.map(x=>[x.id,x]));
  assert.equal(by.a.kind,'center');assert.equal(by.b.depth,1);assert.equal(by.d.depth,1);
  assert.equal(by['tag:#proj'].kind,'tag');assert.equal(by.c.depth,2);
  assert.ok(!by.e);
  assert.ok(g.edges.some(e=>e.from==='b'&&e.to==='c'||e.from==='c'&&e.to==='b'));
  for(const x of g.nodes){assert.ok(Math.abs(x.x)<=1&&Math.abs(x.y)<=1);}
  const many=[b('m',null,'Hub'),...Array.from({length:60},(_,i)=>b('n'+i,null,`[[Hub|m]] ${i}`))];
  assert.equal(localGraph(many,'m',{limit:24}).nodes.length,25);
  assert.deepEqual(localGraph(nodes,'missing'),{nodes:[],edges:[]});
});

test('email addresses are random, scoped to the domain and case-insensitive', () => {
  const t=newToken();assert.match(t,/^[a-z2-7]{16}$/);assert.notEqual(newToken(),t);
  assert.equal(tokenFromRecipient(`IN-${t.toUpperCase()}@Inbox.Example.com`,'inbox.example.com'),t);
  assert.equal(tokenFromRecipient(`in-${t}+news@inbox.example.com`,'inbox.example.com'),t);
  assert.equal(tokenFromRecipient(`in-${t}@other.com`,'inbox.example.com'),null);
  assert.equal(tokenFromRecipient('hello@inbox.example.com','inbox.example.com'),null);
});

test('email text keeps subject and body and drops quotes and signatures', () => {
  const text=captureText({subject:'  Book flights ',text:'Look at May dates.\n\n> old quoted\nOn Mon, 1 Dec 2026 at 10:00 Sam wrote:\n> more\n',from:{name:'Sam',address:'sam@example.com'}});
  assert.equal(text,'Book flights\n\nLook at May dates.\n\nFrom: Sam <sam@example.com>');
  assert.equal(captureText({subject:'',html:'<p>Hi&nbsp;there</p><script>x()</script><ul><li>one</li></ul>'}),'(no subject)\n\nHi there\n- one');
  assert.equal(htmlToText('a<br>b'),'a\nb');
  assert.ok(captureText({subject:'x',text:'y'.repeat(30000)}).length<=20000);
});

function fakeEnv(){
  const store=new Map();
  return {store,env:{INBOX_EMAIL_DOMAIN:'inbox.example.com',FILES:{
    get:async k=>store.has(k)?{text:async()=>store.get(k)}:null,
    put:async(k,v)=>{store.set(k,v);},
    delete:async k=>{for(const x of [k].flat())store.delete(x);}}}};
}
const req=method=>new Request('https://sync.test/inbox-email',{method});

test('email address route creates, rotates and turns off the address', async () => {
  const {env,store}=fakeEnv();
  assert.equal((await (await inboxEmailRoute(req('GET'),env,'u1')).json()).address,null);
  const first=(await (await inboxEmailRoute(req('POST'),env,'u1')).json()).address;
  assert.match(first,/^in-[a-z2-7]{16}@inbox\.example\.com$/);
  const second=(await (await inboxEmailRoute(req('POST'),env,'u1')).json()).address;
  assert.notEqual(first,second);
  assert.equal([...store.keys()].filter(k=>k.startsWith('inbox-email/token/')).length,1);
  assert.equal((await (await inboxEmailRoute(req('DELETE'),env,'u1')).json()).address,null);
  assert.equal(store.size,0);
  await assert.rejects(inboxEmailRoute(req('GET'),{FILES:env.FILES},'u1'),e=>e.status===503);
});

test('incoming mail becomes one Inbox capture, once', async () => {
  const {env}=fakeEnv();
  const address=(await (await inboxEmailRoute(req('POST'),env,'u1')).json()).address;
  let doc=empty();const journal=new Set();
  const commit=async(_env,uid,{operationId,change})=>{assert.equal(uid,'u1');if(journal.has(operationId))return {replayed:true};journal.add(operationId);doc=change(doc).doc;return {revision:1};};
  const parse=async()=>({subject:'Call plumber',text:'Leak under sink',from:{address:'me@example.com'},messageId:'<m1@example.com>'});
  const message=to=>{const m={to,rawSize:100,raw:new Blob(['raw']).stream(),rejected:'',setReject(r){m.rejected=r;}};return m;};
  assert.equal((await receiveEmail(message(address),env,{},{parse,commit})).status,'added');
  assert.equal((await receiveEmail(message(address),env,{},{parse,commit})).status,'duplicate');
  const captures=doc.tables.bullets.filter(x=>x.parentId===INBOX_ID);
  assert.equal(captures.length,1);assert.equal(captures[0].text,'Call plumber\n\nLeak under sink\n\nFrom: me@example.com');
  const unknown=message('in-aaaaaaaaaaaaaaaa@inbox.example.com');
  assert.equal((await receiveEmail(unknown,env,{},{parse,commit})).status,'rejected');assert.ok(unknown.rejected);
  const big=message(address);big.rawSize=300*1024;
  assert.equal((await receiveEmail(big,env,{},{parse,commit})).status,'too-large');
  await inboxEmailRoute(req('POST'),env,'u1');
  assert.equal((await receiveEmail(message(address),env,{},{parse,commit})).status,'rejected','an old address stops working after rotation');
});
