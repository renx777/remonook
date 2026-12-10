import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateTrackers,addTracker,updateTracker,archiveTracker,setTrackerValue,setTrackerView,allTrackers,valueOn,viewsFor,TEMPLATES,fmtValue,fmtGoal,trackersData} from '../src/trackers.mjs';
import {addDailyTracker,setDailyTracker} from '../src/daily-trackers.mjs';
import {applyDocument,mergeUpdates,projectBuckets} from '../src/sync-buckets.mjs';
import {empty,androidBlockers,archive,parseArchive} from './.build/data.mjs';

const NOW='2026-12-01T09:00:00.000Z';
const withGym=()=>addTracker(empty(),TEMPLATES.find(t=>t.key==='gym'),'gym',NOW);

test('every template creates a valid tracker, and each type takes only its own values',()=>{
 let doc=empty();for(const t of TEMPLATES)doc=addTracker(doc,t,t.key,NOW);
 validateTrackers(doc.web.trackers);assert.equal(Object.keys(trackersData(doc).definitions).length,TEMPLATES.length);
 doc=setTrackerValue(doc,'2026-12-02','gym',true);doc=setTrackerValue(doc,'2026-12-02','water',6);doc=setTrackerValue(doc,'2026-12-02','sleep',450);doc=setTrackerValue(doc,'2026-12-02','mood','option-0');
 for(const [id,bad] of [['gym','yes'],['water',-1],['water',Infinity],['sleep',12.5],['sleep',2000],['mood','option-9'],['water','6']])assert.throws(()=>setTrackerValue(doc,'2026-12-02',id,bad),/Invalid value/);
 assert.throws(()=>setTrackerValue(doc,'2026-02-30','gym',true),/Invalid date/);
 doc=setTrackerValue(doc,'2026-12-02','water',null);assert.equal(valueOn(doc,allTrackers(doc).find(t=>t.id==='water'),'2026-12-02'),null,'Clearing leaves a gap');
});

test('validation rejects malformed definitions and tolerates entries for unknown trackers (merge safety)',()=>{
 const base=withGym().web.trackers;
 validateTrackers({...base,entries:{'2026-12-01':{someone_elses:'x'}}});
 for(const bad of [{...base,version:2},{...base,definitions:[]},{...base,entries:{'nope':{}}},{...base,views:{gym:'pie'}},
  {...base,definitions:{gym:{...base.definitions.gym,type:'scale'}}},{...base,definitions:{gym:{...base.definitions.gym,label:''}}},
  {...base,definitions:{gym:{...base.definitions.gym,goal:{per:'year',comparison:'atLeast',value:1}}}},{...base,definitions:{gym:{...base.definitions.gym,days:[]}}},
  {...base,definitions:{gym:{...base.definitions.gym,options:{a:'A',b:'B'}}}},{...base,definitions:{other:{...base.definitions.gym}}},
  {...base,entries:{'2026-12-01':{gym:3}}}])assert.throws(()=>validateTrackers(bad));
 const many={};for(let i=0;i<41;i++)many['t'+i]={...base.definitions.gym,id:'t'+i};assert.throws(()=>validateTrackers({...base,definitions:many}),/up to 40/);
 assert.throws(()=>addTracker(empty(),{type:'choice',label:'Mood',options:['A','a']}),/different name/);
 assert.throws(()=>addTracker(empty(),{type:'choice',label:'Mood',options:['A']}),/2–8 options/);
});

test('the type is fixed, names stay unique, answered options keep their keys, archive keeps history',()=>{
 let doc=addTracker(withGym(),{type:'choice',label:'Mood',options:['Great','Okay','Low']},'mood',NOW);
 doc=setTrackerValue(doc,'2026-12-01','mood','option-2');doc=setTrackerValue(doc,'2026-12-01','gym',true);
 assert.throws(()=>updateTracker(doc,'gym',{type:'number',label:'Gym'}),/type can't change/);
 assert.throws(()=>addTracker(doc,{type:'yesno',label:'gym'}),/already exists/);
 doc=updateTracker(doc,'mood',{label:'Mood',options:['Great','Fine','Low']});assert.equal(trackersData(doc).definitions.mood.options['option-1'],'Fine');
 assert.throws(()=>updateTracker(doc,'mood',{label:'Mood',options:['Great','Fine']}),/renamed but not removed/);
 doc=archiveTracker(doc,'gym');assert.equal(allTrackers(doc).find(t=>t.id==='gym').enabled,false);assert.equal(trackersData(doc).entries['2026-12-01'].gym,true,'History is kept');
 assert.throws(()=>setTrackerValue(doc,'2026-12-02','gym',true),/Restore/);
 doc=archiveTracker(doc,'gym',false);assert.equal(allTrackers(doc).find(t=>t.id==='gym').enabled,true);
 doc=addTracker(archiveTracker(doc,'gym'),{type:'yesno',label:'Gym'},'gym2',NOW);assert.ok(trackersData(doc).definitions.gym2,'An archived name can be reused');
});

test('existing daily trackers appear through the adapter and stay byte-identical',()=>{
 let doc=addDailyTracker(empty(),'Energy',['High','Low'],'energy');doc=setDailyTracker(doc,'2026-12-01','energy','option-0');
 const before=JSON.stringify(doc.web.dailyTrackers);
 doc=addTracker(doc,TEMPLATES[0],'gym',NOW);doc=setTrackerValue(doc,'2026-12-01','gym',true);doc=setTrackerView(doc,'energy','month');doc=setTrackerView(doc,'gym','streak');doc=archiveTracker(doc,'gym');
 assert.equal(JSON.stringify(doc.web.dailyTrackers),before,'web.dailyTrackers is never written');
 const list=allTrackers(doc),energy=list.find(t=>t.id==='energy');
 assert.deepEqual(list.map(t=>t.id),['energy','gym'],'Daily trackers first');
 assert.equal(energy.source,'daily');assert.equal(energy.type,'choice');assert.equal(energy.view,'month');assert.equal(valueOn(doc,energy,'2026-12-01'),'option-0');
 assert.equal(list.find(t=>t.id==='gym').view,'streak');
 assert.throws(()=>setTrackerView(doc,'energy','ring'),/Invalid view/);assert.throws(()=>setTrackerView(doc,'missing','month'),/not found/);
 assert.throws(()=>addTracker(doc,{type:'yesno',label:'energy'}),/already exists/,'Names are unique across both kinds');
});

test('views suit the type; values and goals read naturally',()=>{
 assert.deepEqual(viewsFor({type:'choice'}),['breakdown','heatmap','month']);
 assert.deepEqual(viewsFor({type:'yesno'}),['heatmap','month','streak','bars']);
 assert.deepEqual(viewsFor({type:'duration',goal:{}}),['bars','trend','heatmap','ring','streak']);
 const water=TEMPLATES.find(t=>t.key==='water'),sleep=TEMPLATES.find(t=>t.key==='sleep'),gym=TEMPLATES.find(t=>t.key==='gym'),med=TEMPLATES.find(t=>t.key==='medication');
 assert.equal(fmtValue(water,6),'6 glasses');assert.equal(fmtValue(sleep,440),'7h 20m');assert.equal(fmtValue(gym,true),'Yes');
 assert.equal(fmtGoal(water),'8 glasses a day');assert.equal(fmtGoal(sleep),'7h a day');assert.equal(fmtGoal(gym),'3× a week');assert.equal(fmtGoal(med),'Every day');
});

test('tracker entries merge per day across devices, survive backups and block legacy Android export',async()=>{
 const base=withGym();const {states:seeded}=applyDocument(new Map(),null,base,{clientID:1});
 const a=setTrackerValue(base,'2026-12-01','gym',true),b=setTrackerValue(base,'2026-12-02','gym',false);
 const ua=applyDocument(seeded,base,a,{clientID:2}).updates,ub=applyDocument(seeded,base,b,{clientID:3}).updates;
 for(const order of [[ua,ub],[ub,ua]]){let states=seeded;for(const u of order)states=mergeUpdates(states,u);const merged=projectBuckets(states).doc;
  assert.deepEqual(merged.web.trackers.entries,{'2026-12-01':{gym:true},'2026-12-02':{gym:false}});validateTrackers(merged.web.trackers);}
 const restored=await parseArchive(await archive(a,new Map()));assert.deepEqual(restored.doc.web.trackers,a.web.trackers);
 assert.ok(androidBlockers(a).some(s=>s.startsWith('Trackers')));
});

test('a tracker reminder is a Calendar reminder: daily or per counting weekday, replaced on edit, removed on archive, ticked off by a check-in',async()=>{
 const {syncTrackerReminders}=await import('../src/trackers.mjs');const {occurrenceComplete,eventOnDate}=await import('../src/calendar-events.mjs');
 let n=0;const ids=()=>'r'+(++n);
 let doc=addTracker(empty(),{...TEMPLATES.find(t=>t.key==='water')},'water',NOW);
 doc=syncTrackerReminders(updateTracker(doc,'water',{...TEMPLATES.find(t=>t.key==='water'),remind:'09:00'}),'water','2026-12-10',ids);
 let events=doc.web.calendarEvents;assert.equal(events.length,1);assert.equal(events[0].title,'Log Water');assert.equal(events[0].daily,true);assert.equal(events[0].time,'09:00');
 assert.deepEqual(trackersData(doc).definitions.water.reminderIds,[events[0].id]);
 doc=updateTracker(doc,'water',{...TEMPLATES.find(t=>t.key==='water'),remind:'08:15',days:[1,3,5]});
 events=doc.web.calendarEvents;assert.equal(events.length,3,'One weekly reminder per counting day; the old one is gone');assert.ok(events.every(e=>e.repeat==='weekly'&&e.time==='08:15'));
 assert.deepEqual(events.map(e=>new Date(e.date+'T12:00:00Z').getUTCDay()).sort(),[1,3,5]);
 const monday=events.find(e=>new Date(e.date+'T12:00:00Z').getUTCDay()===1).date;
 doc=setTrackerValue(doc,monday,'water',4);const mon=doc.web.calendarEvents.find(e=>eventOnDate(e,monday));assert.equal(occurrenceComplete(mon,monday),true,'Logging ticks off the day’s reminder');
 doc=archiveTracker(doc,'water');assert.equal(doc.web.calendarEvents.length,0);assert.equal(trackersData(doc).definitions.water.remind,'08:15','The time is kept for a restore');
 doc=archiveTracker(doc,'water',false);assert.equal(doc.web.calendarEvents.length,3);
 doc=updateTracker(doc,'water',{...TEMPLATES.find(t=>t.key==='water'),days:[1,3,5]});assert.equal(doc.web.calendarEvents.length,0);assert.equal(trackersData(doc).definitions.water.reminderIds,undefined);
 assert.throws(()=>validateTrackers({...doc.web.trackers,definitions:{water:{...trackersData(doc).definitions.water,remind:'25:00'}}}),/reminder time/);
});

test('templates follow the workspace accent: no stored colour, and a chosen hue can be cleared back to the accent',()=>{
 assert.ok(TEMPLATES.every(t=>!('color' in t)),'Templates set no colour');
 let doc=addTracker(empty(),TEMPLATES.find(t=>t.key==='gym'),'gym',NOW);assert.equal(trackersData(doc).definitions.gym.color,undefined);validateTrackers(doc.web.trackers);
 doc=updateTracker(doc,'gym',{...TEMPLATES.find(t=>t.key==='gym'),color:'rose'});assert.equal(trackersData(doc).definitions.gym.color,'rose');
 doc=updateTracker(doc,'gym',{...TEMPLATES.find(t=>t.key==='gym'),color:undefined});assert.equal(trackersData(doc).definitions.gym.color,undefined,'Back to the accent');
});
