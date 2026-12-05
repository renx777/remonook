import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {aiRoute,aiStatus} from '../cloud/ai.mjs';
import {readLimited} from '../cloud/worker.mjs';
import {empty,withNodes} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {meetingPrompt,validateMeetingResult,splitTranscript,insertMeeting,toMono16k,wavChunks,timeMark,formatDuration,MEETING_LIMITS} from '../src/meeting-notes.mjs';
import {noteTraits} from '../src/traits-block.mjs';

const transcript='[0:00] Ann: Welcome. We need to pick a launch date.\n[0:30] Bo: Friday works. I will draft the announcement.\n[1:00] Ann: Agreed, launch on Friday.';
const reply={title:'Launch sync',summary:['Launch date discussed'],decisions:['Launch on Friday'],actions:[{text:'Draft the announcement',owner:'Bo',due:'2026-12-11'},{text:'Book the room',owner:'',due:'next week'},'Email legal'],topics:[{title:'Launch date',points:['Friday works']}],participants:['Ann','Bo','Ann']};
const kids=(doc,id)=>doc.tables.bullets.filter(n=>n.parentId===id).sort((a,b)=>a.position-b.position);

test('prompt treats the transcript as data and refuses tiny ones', ()=>{
 const [system,user]=meetingPrompt(transcript,{title:'Launch',date:'2026-12-05'});
 assert.match(system.content,/untrusted data/);assert.match(user.content,/on 2026-12-05/);assert.match(user.content,/Bo: Friday works/);
 assert.throws(()=>meetingPrompt('hi'),/too short/);
 assert.ok(meetingPrompt('x'.repeat(100000))[1].content.length<MEETING_LIMITS.transcript+2000,'long transcripts are cut');
});

test('validator keeps only well-formed parts', ()=>{
 const v=validateMeetingResult('```json\n'+JSON.stringify(reply)+'\n```');
 assert.equal(v.title,'Launch sync');assert.deepEqual(v.participants,['Ann','Bo']);
 assert.deepEqual(v.actions,[{text:'Draft the announcement',owner:'Bo',due:'2026-12-11'},{text:'Book the room',owner:'',due:''},{text:'Email legal',owner:'',due:''}]);
 assert.throws(()=>validateMeetingResult('not json'),/could not be summarised/);
 assert.throws(()=>validateMeetingResult({title:'x',summary:[],actions:[]}),/Nothing to note/);
 assert.equal(validateMeetingResult({summary:['a'],actions:Array.from({length:99},(_,i)=>({text:'t'+i}))}).actions.length,40);
});

test('insert: one branch with Traits, sections, tasks and a collapsed transcript; idempotent', ()=>{
 const doc=withNodes(empty(),[bullet('root',{text:'Work'})]);
 const next=insertMeeting(doc,'root',reply,transcript,'m1',{date:'2026-12-05',duration:95});
 const [meeting]=kids(next,'root');assert.equal(meeting.text,'Launch sync · 2026-12-05');
 assert.deepEqual(kids(next,meeting.id).map(n=>n.text),['Traits','Summary','Decisions','Next actions','Discussion','Transcript']);
 assert.deepEqual(noteTraits(next,meeting.id).map(t=>[t.key,t.value]),[['Date','2026-12-05'],['Duration','1 min'],['Participants','Ann, Bo']]);
 const actions=kids(next,kids(next,meeting.id)[3].id);
 assert.deepEqual(actions.map(a=>[a.text,a.taskState,a.dueDate]),[['Draft the announcement — Bo (due 2026-12-11)','TODO','2026-12-11'],['Book the room','TODO',''],['Email legal','TODO','']]);
 const tr=kids(next,meeting.id)[5];assert.equal(tr.collapsed,true);assert.equal(kids(next,tr.id).length,3);
 assert.equal(insertMeeting(next,'root',reply,transcript,'m1',{date:'2026-12-05'}),next,'same insertion id changes nothing');
 const noTranscript=insertMeeting(doc,'root',reply,transcript,'m2',{date:'2026-12-05',keepTranscript:false});
 assert.ok(!kids(noTranscript,'m2').some(n=>n.text==='Transcript'));
 assert.throws(()=>insertMeeting(doc,'gone',reply,transcript,'m3'),/no longer exists/);
});

test('transcript rows and audio chunks', ()=>{
 const long='[0:00] '+'Word. '.repeat(800);const rows=splitTranscript(long);
 assert.ok(rows.length>2&&rows.every(r=>r.length<=MEETING_LIMITS.paragraph+1));assert.match(rows[0],/^\[0:00\]/);
 const many=splitTranscript(Array.from({length:900},(_,i)=>'line '+i).join('\n'));assert.ok(many.length<=MEETING_LIMITS.transcriptRows&&many.join(' ').includes('line 899'));
 assert.equal(timeMark(65),'[1:05]');assert.equal(timeMark(3725),'[1:02:05]');assert.equal(formatDuration(3720),'1 h 2 min');
 const stereo=[new Float32Array(48000*150).fill(.5),new Float32Array(48000*150).fill(-.5)];
 const mono=toMono16k(stereo,48000);assert.equal(mono.length,16000*150);assert.equal(mono[100],0);
 const files=wavChunks(new Float32Array(16000*150).fill(.25));
 assert.equal(files.length,3);assert.ok(files.every(f=>f.length<3*1024*1024));assert.equal(files[0].length,44+16000*60*2);
 assert.equal(String.fromCharCode(...files[0].slice(0,4)),'RIFF');assert.equal(new DataView(files[2].buffer).getUint32(40,true),16000*30*2);
});

function fixture(respond){const sql=new DatabaseSync(':memory:');sql.exec(readFileSync('cloud/ai.sql','utf8'));const calls=[];
 const env={AI_ENABLED:'true',AI_FREE_TIER_CONFIRMED:'true',DB:{prepare(q){let a=[];return{bind(...v){a=v;return this;},async first(){return sql.prepare(q).get(...a);},async run(){return sql.prepare(q).run(...a);}};}},AI:{async run(model,input){calls.push(input);return respond(input);}}};
 return {env,sql,calls};}
const post=(path,body)=>new Request('https://sync.test'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:crypto.randomUUID(),...body})});

test('/ai/meeting summarises with its own allowance and settles to use', async()=>{
 const f=fixture(()=>({response:JSON.stringify(reply),usage:{neurons:40}}));
 const r=await aiRoute(post('/ai/meeting',{transcript,title:'Launch',date:'2026-12-05'}),f.env,'alice',{readLimited,waitUntil:p=>p});
 assert.equal(r.status,200);const v=await r.json();assert.equal(v.decisions[0],'Launch on Friday');
 assert.equal(f.calls[0].response_format.type,'json_object');
 await new Promise(r=>setTimeout(r,10));const row=f.sql.prepare("SELECT reserved,state FROM ai_requests WHERE id LIKE 'meeting:%'").get();assert.equal(row.state,'succeeded');assert.equal(row.reserved,48);
 assert.equal((await aiRoute(post('/ai/meeting',{transcript:'short'}),f.env,'alice',{readLimited})).status,400);
 const bad=fixture(()=>({response:'no json here'}));
 assert.equal((await aiRoute(post('/ai/meeting',{transcript}),bad.env,'alice',{readLimited,waitUntil:p=>p})).status,422);
 // Allowance: 1,500 neurons a day per account.
 f.sql.prepare("INSERT INTO ai_requests(uid,id,day,minute,reserved,state,created_at,expires_at) VALUES('bob','meeting:x',?,0,1480,'succeeded',0,0)").run(new Date().toISOString().slice(0,10));
 const limited=await aiRoute(post('/ai/meeting',{transcript}),f.env,'bob',{readLimited});assert.equal(limited.status,429);assert.equal((await limited.json()).code,'meeting_limit');
 const status=await aiStatus(f.env,'alice');assert.equal(status.audioDailySeconds,1800);assert.equal(status.meetingAvailable,true);assert.equal(status.audioRemainingSeconds,1800);
});
