import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {empty,withNodes} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {addWidget,knowledgeWidgets,validateDashboard} from '../src/dashboard.mjs';
import {memories,pendingReview,reviewStats} from '../src/dashboard-knowledge.mjs';

test('optional widgets round-trip through agenda settings and leave existing widgets in place',()=>{
 let doc=empty();
 for(const item of knowledgeWidgets)doc=addWidget(doc,item.kind,()=>item.kind);
 const saved=JSON.parse(JSON.stringify(doc.web.dashboard));
 validateDashboard(saved);
 assert.equal(Object.keys(saved.widgets).length,10);
 for(const {kind} of knowledgeWidgets){
  assert.equal(saved.widgets[kind].kind,'agenda');
  assert.equal(saved.widgets[kind].settings.knowledge,kind);
 }
 saved.widgets.pins.settings.knowledge='invalid';
 assert.throws(()=>validateDashboard(saved));
});

test('rediscovery respects edit age, traits, tasks and undated highlights, anniversaries use local creation dates',()=>{
 const doc=withNodes(empty(),['old','recent','task','traits','row','highlight'].map(id=>bullet(id,{
  text:id==='traits'?'Traits':'Something worth thinking about '+id,
  parentId:id==='row'?'traits':id==='traits'?'old':null,taskState:id==='task'?'TODO':'NONE'
 })));
 const createdAt=+new Date(2025,11,11,12);
 doc.web.noteTimes=Object.fromEntries(['old','recent','task','traits','row'].map(id=>[id,{createdAt,updatedAt:id==='recent'?+new Date(2026,11,10,12):createdAt}]));
 doc.web.readingHighlights={one:{quote:'A good line',bulletId:'highlight'}};
 assert.deepEqual(memories(doc,'2026-12-11').map(x=>x.id),['old','highlight']);
 assert.deepEqual(memories(doc,'2026-12-11',true).map(x=>x.id),['old','recent']);
 assert.deepEqual(memories(doc,'2026-12-12',true),[]);
});

test('review streak crosses year boundary and estimates require ten usable timings',()=>{
 const logs=Array.from({length:10},(_,i)=>({reviewedAtEpochMillis:+new Date(2026,0,i%2,12),mode:'SPACED',responseTimeMillis:6000}));
 const stats=reviewStats(logs,'2026-01-02',20);
 assert.equal(stats.streak,2);
 assert.deepEqual(stats.counts,[0,0,0,0,5,5,0]);
 assert.equal(stats.minutes,2);
 logs[0].responseTimeMillis=0;
 assert.equal(reviewStats(logs,'2026-01-03',20).minutes,null);
 assert.equal(reviewStats(logs,'2026-01-03',20).streak,0);
 const doc=empty();
 doc.tables.study_sessions=[{cursor:0,queueJson:'["a"]',scope:null}];
 assert.ok(pendingReview(doc));
 doc.tables.study_sessions[0].cursor=1;
 assert.equal(pendingReview(doc),null);
});
