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

// ── Phase 2: custom tracker maths ──
import {addTracker,setTrackerValue,allTrackers,TEMPLATES} from '../src/trackers.mjs';
import {series,periodTotal,goalProgress,streak,barsFor,trendPoints,intensity} from '../src/tracker-stats.mjs';
const NOW='2026-11-01T00:00:00Z';
const make=(key,values,patch={})=>{let d=addTracker({web:{}},{...TEMPLATES.find(t=>t.key===key),...patch},key,NOW);for(const [date,v] of Object.entries(values))d=setTrackerValue(d,date,key,v);return {doc:d,t:allTrackers(d).find(x=>x.id===key)};};

test('totals count Yes days and sum amounts; gaps never count',()=>{
 const gym=make('gym',{'2026-12-01':true,'2026-12-02':false,'2026-12-04':true});
 assert.deepEqual(periodTotal(gym.t,series(gym.doc,gym.t,'2026-12-01','2026-12-07','2026-12-09')),{logged:3,total:2,yes:2,no:1,average:2/3});
 const water=make('water',{'2026-12-01':6,'2026-12-03':9});const total=periodTotal(water.t,series(water.doc,water.t,'2026-12-01','2026-12-31','2026-12-09'));
 assert.equal(total.total,15);assert.equal(total.average,7.5);assert.equal(total.logged,2);
 assert.equal(series(water.doc,water.t,'2026-12-01','2026-12-31','2026-12-09')[20].future,true);
});

test('goal progress follows the goal period, the week start and the days that count',()=>{
 const gym=make('gym',{'2026-12-06':true,'2026-12-07':true,'2026-12-08':true});
 assert.deepEqual([goalProgress(gym.doc,gym.t,'2026-12-09','2026-12-09',1).amount,goalProgress(gym.doc,gym.t,'2026-12-09','2026-12-09',1).met],[2,false],'Monday weeks: Sunday the 6th is last week');
 assert.deepEqual([goalProgress(gym.doc,gym.t,'2026-12-09','2026-12-09',0).amount,goalProgress(gym.doc,gym.t,'2026-12-09','2026-12-09',0).met],[3,true],'Sunday weeks include the 6th');
 const water=make('water',{'2026-12-09':3});const g=goalProgress(water.doc,water.t,'2026-12-09','2026-12-09');assert.equal(g.ratio,3/8);assert.equal(g.per,'day');
 const limit=make('water',{'2026-12-09':3},{goal:{per:'day',comparison:'atMost',value:2}});assert.equal(goalProgress(limit.doc,limit.t,'2026-12-09','2026-12-09').met,false);
 const weekdays=make('gym',{'2026-12-05':true,'2026-12-07':true},{days:[1,2,3,4,5]});assert.equal(goalProgress(weekdays.doc,weekdays.t,'2026-12-09','2026-12-09',0).amount,1,'Saturday does not count');
});

test('streaks count goal periods met; the period in progress never breaks a run',()=>{
 const gym=make('gym',{'2026-11-23':true,'2026-11-25':true,'2026-11-27':true,'2026-11-30':true,'2026-12-02':true,'2026-12-04':true,'2026-12-08':true});
 assert.deepEqual(streak(gym.doc,gym.t,'2026-12-09',1),{current:2,best:2,per:'week'});
 const daily=make('medication',{'2026-12-05':true,'2026-12-06':true,'2026-12-07':true,'2026-12-08':true});
 assert.equal(streak(daily.doc,daily.t,'2026-12-09',1).current,4,'Today not logged yet: the run stands');
 const broken=make('medication',{'2026-12-01':true,'2026-12-02':true,'2026-12-03':true,'2026-12-05':true,'2026-12-09':true});
 assert.deepEqual(streak(broken.doc,broken.t,'2026-12-09',1),{current:1,best:3,per:'day'});
 const weekdays=make('medication',{'2026-12-04':true,'2026-12-07':true,'2026-12-08':true},{days:[1,2,3,4,5]});
 assert.equal(streak(weekdays.doc,weekdays.t,'2026-12-08',1).current,3,'The weekend is skipped, not a break');
 assert.deepEqual(streak({web:{}},{id:'x',type:'yesno',source:'custom'},'2026-12-09'),{current:0,best:0,per:'day'});
});

test('bars follow the period; trends average logged days; intensity follows the goal',()=>{
 const water=make('water',{'2026-12-01':6,'2026-12-02':8,'2026-12-08':2});
 assert.equal(barsFor(water.doc,water.t,'2026-12-09','month','2026-12-09').length,31);
 const weeks=barsFor(water.doc,water.t,'2026-12-09','quarter','2026-12-09',1);assert.ok(weeks.length>=13&&weeks.length<=14);assert.equal(weeks.find(b=>b.start<='2026-12-01'&&b.end>='2026-12-01').total,14);
 const months=barsFor(water.doc,water.t,'2026-12-09','year','2026-12-09');assert.equal(months.length,12);assert.equal(months[11].total,16);
 const trend=trendPoints(water.doc,water.t,'2026-12-02','2026-12-08','2026-12-09');assert.equal(trend[0].avg,7);assert.equal(trend.at(-1).avg,(8+2)/2,'The window ending on the 8th starts on the 2nd');
 assert.equal(intensity(water.t,4,9),0.5,'Against the daily goal of 8');assert.equal(intensity(water.t,null,9),null);assert.equal(intensity(make('gym',{}).t,0,1),0.12);
});

test('comparisons need 10 days in each group, and describe what went together',async()=>{
 const {compareTrackers,comparisonsFor}=await import('../src/tracker-stats.mjs');const {addDaysIso}=await import('../src/tracker-stats.mjs');
 let d={web:{}};d=addTracker(d,TEMPLATES.find(t=>t.key==='gym'),'gym',NOW);d=addTracker(d,TEMPLATES.find(t=>t.key==='sleep'),'sleep',NOW);d=addTracker(d,TEMPLATES.find(t=>t.key==='mood'),'mood',NOW);
 const today='2026-12-10';
 for(let i=0;i<24;i++){const date=addDaysIso(today,-i),gym=i%2===0;d=setTrackerValue(d,date,'gym',gym);d=setTrackerValue(d,date,'sleep',gym?480:360);d=setTrackerValue(d,date,'mood',gym?'option-0':'option-1');}
 const list=allTrackers(d),[gym,sleep,mood]=['gym','sleep','mood'].map(id=>list.find(t=>t.id===id));
 const c=compareTrackers(d,sleep,gym,today);assert.deepEqual(c.counts,[12,12]);assert.deepEqual(c.values,[480,360]);assert.equal(c.kind,'average');assert.match(c.labels[0],/days with Gym/);
 const m=compareTrackers(d,mood,gym,today);assert.equal(m.kind,'answer');assert.equal(m.values[0],1);assert.equal(m.values[1],0);
 const g=compareTrackers(d,gym,sleep,today);assert.equal(g.kind,'share');assert.match(g.labels[0],/8h or more/);assert.deepEqual(g.values,[1,0]);
 assert.equal(compareTrackers(d,sleep,gym,today,14),null,'Fewer than 10 days per group: nothing is shown');
 assert.equal(comparisonsFor(d,sleep,list,today).length,2,'Workdays is skipped while it is off');
});

test('a week crossing a month or year keeps seven days from the chosen week start',async()=>{
 const {periodBounds,datesIn,shiftPeriod}=await import('../src/tracker-stats.mjs');
 const mon=periodBounds('2026-12-31','week',1);assert.deepEqual(mon,{start:'2026-12-28',end:'2027-01-03'});assert.equal(datesIn(mon.start,mon.end).length,7);
 assert.deepEqual(periodBounds('2027-01-01','week',0),{start:'2026-12-27',end:'2027-01-02'});
 assert.equal(shiftPeriod('2026-12-31','week',1),'2027-01-07');assert.equal(shiftPeriod('2026-12-03','week',-1),'2026-11-26');
});
