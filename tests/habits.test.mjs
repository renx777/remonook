import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateTrackers,addTracker,updateTracker,setTrackerValue,allTrackers,trackersData,setTrackerNote,noteOn,notesFor,habitSettings,setHabitSettings,moveDashboardHabits,addYesNoHabit,dashboardHabitTrackerId,TEMPLATES} from '../src/trackers.mjs';
import {streak,freeDates} from '../src/tracker-stats.mjs';
import {changeDashboard,dashboard,toggleHabit} from '../src/dashboard.mjs';
import {applyDocument,mergeUpdates,projectBuckets} from '../src/sync-buckets.mjs';
import {empty} from './.build/data.mjs';

const NOW='2026-12-01T09:00:00.000Z';
const run=()=>addTracker(empty(),{type:'yesno',label:'Morning run',icon:'🏃',why:'Start the day with energy'},'run',NOW);

test('icon and reason are kept on a habit, checked, and survive edits',()=>{
 let doc=run();const d=trackersData(doc).definitions.run;
 assert.equal(d.icon,'🏃');assert.equal(d.why,'Start the day with energy');
 doc=updateTracker(doc,'run',{label:'Run',icon:'🚴',why:''});
 assert.equal(trackersData(doc).definitions.run.icon,'🚴');assert.equal(trackersData(doc).definitions.run.why,undefined);
 const base=doc.web.trackers;
 assert.throws(()=>validateTrackers({...base,definitions:{run:{...base.definitions.run,icon:'x'.repeat(17)}}}),/shorter icon/);
 assert.throws(()=>validateTrackers({...base,definitions:{run:{...base.definitions.run,why:'x'.repeat(81)}}}),/80 characters/);
});

test('notes on a habit day are written, listed newest first, cleared and validated',()=>{
 let doc=run();
 doc=setTrackerNote(doc,'2026-12-02','run','Rain, short loop');doc=setTrackerNote(doc,'2026-12-05','run','  Best pace yet ');
 assert.equal(noteOn(doc,'run','2026-12-05'),'Best pace yet');
 assert.deepEqual(notesFor(doc,'run').map(n=>n.date),['2026-12-05','2026-12-02']);
 doc=setTrackerNote(doc,'2026-12-02','run','');assert.equal(trackersData(doc).notes['2026-12-02'],undefined,'An empty note removes the day');
 assert.throws(()=>setTrackerNote(doc,'2026-12-02','run','x'.repeat(501)),/500 characters/);
 assert.throws(()=>setTrackerNote(doc,'2026-12-02','nobody','hi'),/not found/);
 assert.throws(()=>validateTrackers({...doc.web.trackers,notes:{'bad-date':{run:'x'}}}));
 assert.throws(()=>validateTrackers({...doc.web.trackers,notes:{'2026-12-01':{run:5}}}));
});

test('habit settings default to free days on and asking each time, and reject unknown values',()=>{
 let doc=run();assert.deepEqual(habitSettings(doc),{freeDays:true,dashboardHabits:'ask',look:'glass'});
 doc=setHabitSettings(doc,{freeDays:false,dashboardHabits:'auto'});assert.deepEqual(habitSettings(doc),{freeDays:false,dashboardHabits:'auto',look:'glass'});
 doc=setHabitSettings(doc,{look:'tonal'});assert.equal(habitSettings(doc).look,'tonal');
 assert.throws(()=>setHabitSettings(doc,{look:'neon'}),/Invalid habit setting/);
 assert.throws(()=>setHabitSettings(doc,{dashboardHabits:'sometimes'}),/Invalid habit setting/);
 assert.throws(()=>setHabitSettings(doc,{freeDays:'yes'}),/Invalid habit setting/);
});

test('Workdays leave and holidays keep a daily streak, and only when Workdays is on',()=>{
 let doc=run();for(const d of ['2026-12-01','2026-12-02','2026-12-04','2026-12-05'])doc=setTrackerValue(doc,d,'run',true);
 const t=allTrackers(doc).find(x=>x.id==='run'),today='2026-12-05';
 assert.equal(streak(doc,t,today).current,2,'A missed day breaks the run');
 const off={...doc,web:{...doc.web,workdays:{enabled:true,holidays:{'2026-12-03':'Founders day'},entries:{}}}};
 const free=freeDates(off,'2026-11-01','2026-12-31',today);assert.ok(free.has('2026-12-03'));
 assert.equal(streak(off,t,today,1,free).current,4,'A holiday is skipped, not broken');
 assert.equal(freeDates({...off,web:{...off.web,workdays:{...off.web.workdays,enabled:false}}},'2026-11-01','2026-12-31',today).size,0);
});

test('Dashboard habits move into trackers with their history, once, and stay restorable',()=>{
 let doc=changeDashboard(empty(),d=>d);
 doc=toggleHabit(doc,'habit-read','2026-12-01');doc=toggleHabit(doc,'habit-read','2026-12-02');doc=toggleHabit(doc,'habit-break','2026-12-02');doc=toggleHabit(doc,'habit-break','2026-12-02');
 const {doc:moved,moved:count}=moveDashboardHabits(doc,NOW);assert.equal(count,2);
 const id=dashboardHabitTrackerId('habit-read'),value=trackersData(moved);
 assert.equal(value.definitions[id].label,'Read for 10 minutes');assert.equal(value.definitions[id].type,'yesno');
 assert.equal(value.entries['2026-12-01'][id],true);assert.equal(value.entries['2026-12-02'][id],true);
 assert.equal(value.entries['2026-12-02'][dashboardHabitTrackerId('habit-break')],undefined,'An unticked check is not history');
 assert.ok(Object.values(dashboard(moved).habits).every(h=>h.archived),'Moved habits are archived on the Dashboard, not deleted');
 validateTrackers(moved.web.trackers);
 const again=moveDashboardHabits(moved,NOW);assert.equal(again.moved,0);
 // Two devices moving the same habit end with one tracker.
 const {states:seeded}=applyDocument(new Map(),null,doc,{clientID:1});
 const ua=applyDocument(seeded,doc,moved,{clientID:2}).updates,ub=applyDocument(seeded,doc,moveDashboardHabits(doc,NOW).doc,{clientID:3}).updates;
 const merged=projectBuckets(mergeUpdates(mergeUpdates(seeded,ua),ub)).doc;
 assert.equal(Object.keys(trackersData(merged).definitions).length,2);validateTrackers(merged.web.trackers);
});

test('a name already used gets a number when a Dashboard habit is added as a habit',()=>{
 let doc=addTracker(empty(),TEMPLATES.find(t=>t.key==='gym'),'gym',NOW);
 doc=addYesNoHabit(doc,'Gym','g2',NOW);assert.equal(trackersData(doc).definitions.g2.label,'Gym (2)');
 assert.throws(()=>addYesNoHabit(doc,'  '),/name/);
});

test('notes on two devices for different days merge',()=>{
 const base=run(),a=setTrackerNote(base,'2026-12-01','run','A'),b=setTrackerNote(base,'2026-12-02','run','B');
 const {states:seeded}=applyDocument(new Map(),null,base,{clientID:1});
 const ua=applyDocument(seeded,base,a,{clientID:2}).updates,ub=applyDocument(seeded,base,b,{clientID:3}).updates;
 const merged=projectBuckets(mergeUpdates(mergeUpdates(seeded,ua),ub)).doc;
 assert.equal(noteOn(merged,'run','2026-12-01'),'A');assert.equal(noteOn(merged,'run','2026-12-02'),'B');
});
