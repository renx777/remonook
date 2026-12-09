import {test} from 'node:test';
import assert from 'node:assert/strict';
import {periodBounds,shiftPeriod,datesIn,monthCells,weekdayLetters,trackerList,choiceStats,choiceChange,optionShades} from '../src/tracker-stats.mjs';

const doc=(definitions,entries={})=>({web:{dailyTrackers:{definitions,entries}}});
const mood={id:'mood',label:'Mood',enabled:true,options:{great:'Great',okay:'Okay',low:'Low'}};

test('period ranges follow the chosen week start and calendar quarters',()=>{
 assert.deepEqual(periodBounds('2026-12-09','week',1),{start:'2026-12-07',end:'2026-12-13'});
 assert.deepEqual(periodBounds('2026-12-09','week',0),{start:'2026-12-06',end:'2026-12-12'});
 assert.deepEqual(periodBounds('2026-12-06','week',1),{start:'2026-11-30',end:'2026-12-06'});
 assert.deepEqual(periodBounds('2026-12-09','month'),{start:'2026-12-01',end:'2026-12-31'});
 assert.deepEqual(periodBounds('2028-02-10','month'),{start:'2028-02-01',end:'2028-02-29'});
 assert.deepEqual(periodBounds('2026-12-09','quarter'),{start:'2026-10-01',end:'2026-12-31'});
 assert.deepEqual(periodBounds('2026-12-09','year'),{start:'2026-01-01',end:'2026-12-31'});
 assert.equal(periodBounds(shiftPeriod('2026-12-09','quarter',-1),'quarter').start,'2026-07-01');
 assert.equal(periodBounds(shiftPeriod('2026-12-31','month',1),'month').start,'2027-01-01');
 assert.equal(periodBounds(shiftPeriod('2026-12-09','week',1),'week',1).start,'2026-12-14');
 assert.equal(datesIn('2026-12-30','2027-01-02').length,4);
});

test('month cells are whole weeks starting on the chosen weekday',()=>{
 const monday=monthCells('2026-12-09',1),sunday=monthCells('2026-12-09',0);
 assert.equal(monday[0].date,'2026-11-30');assert.equal(monday.length%7,0);assert.equal(monday.at(-1).date,'2027-01-03');
 assert.equal(sunday[0].date,'2026-11-29');assert.equal(sunday.length%7,0);
 assert.equal(monday.filter(c=>c.inMonth).length,31);
 assert.equal(weekdayLetters(1,'en-US')[0],'M');assert.equal(weekdayLetters(0,'en-US')[0],'S');
});

test('choice stats count answers, keep unlogged days as gaps and ignore unknown values',()=>{
 const d=doc({mood},{'2026-12-01':{mood:'great'},'2026-12-02':{mood:'great'},'2026-12-03':{mood:'low'},'2026-12-04':{mood:'gone'},'2026-12-20':{mood:'okay'}});
 const s=choiceStats(d,'mood','2026-12-01','2026-12-31','2026-12-09');
 assert.equal(s.logged,4);assert.equal(s.open,6,'Dec 4 (unknown value) to Dec 9 are open; future days are not');
 assert.deepEqual(s.options.map(o=>o.count),[2,1,1]);assert.equal(s.top.label,'Great');
 assert.equal(s.days.length,31);assert.equal(s.days[3].option,null);assert.equal(s.days[0].option,0);assert.equal(s.days[30].future,true);
 assert.equal(choiceStats(d,'missing','2026-12-01','2026-12-31','2026-12-09'),null);
 assert.equal(choiceStats(doc({mood}),'mood','2026-12-01','2026-12-07','2026-12-09').top,null,'No answers, no top answer');
});

test('change against the previous period needs enough logged days in both',()=>{
 const entries={};for(let i=1;i<=6;i++)entries[`2026-11-0${i}`]={mood:i<4?'great':'low'};for(let i=1;i<=5;i++)entries[`2026-12-0${i}`]={mood:'great'};
 const d=doc({mood},entries),now=choiceStats(d,'mood','2026-12-01','2026-12-31','2026-12-09'),before=choiceStats(d,'mood','2026-11-01','2026-11-30','2026-12-09');
 assert.deepEqual(choiceChange(now,before),{label:'Great',now:100,before:50,enough:true});
 const thin=choiceStats(d,'mood','2026-12-01','2026-12-02','2026-12-09');assert.equal(choiceChange(thin,before).enough,false);
});

test('tracker list keeps turned-off trackers with history as past trackers',()=>{
 const d=doc({mood,energy:{id:'energy',label:'Energy',enabled:false,options:{a:'A',b:'B'}},sleep:{id:'sleep',label:'Sleep',enabled:false,options:{a:'A',b:'B'}}},{'2026-12-01':{energy:'a'}});
 const {active,past}=trackerList(d);
 assert.deepEqual(active.map(t=>t.id),['mood']);assert.deepEqual(past.map(t=>t.id),['energy']);
 assert.equal(optionShades(3).length,3);assert.notEqual(optionShades(2)[0],optionShades(2)[1]);
});
