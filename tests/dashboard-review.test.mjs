import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {empty} from './.build/data.mjs';
import {dashboard,visibleWidgets,updateWidget,addWidget,defaultDashboard} from '../src/dashboard.mjs';
import {createTab,moveToTab,weeklyActivity,findWidgets,starters} from '../src/dashboard-review.mjs';

test('every starter preserves Today and creates independent widgets',()=>{
 for(const starter of starters){
  const doc=empty();
  const next=createTab(doc,'new-tab','New',starter.name);
  assert.deepEqual(visibleWidgets(dashboard(next),'today'),visibleWidgets(defaultDashboard(),'today'));
  const added=visibleWidgets(dashboard(next),'new-tab');
  assert.deepEqual(added.map(w=>w.settings.knowledge||(w.settings.weekly&&'weekly')||(w.settings.workdays?'workdays':w.kind)),starter.kinds);
  assert.equal(doc.web.dashboard,undefined);
  assert.throws(()=>createTab(next,'new-tab','Other',starter.name));
 }
 assert.deepEqual(findWidgets('  WeEkLy focus ').map(w=>w.kind),['weekly']);
 assert.equal(findWidgets('missing widget').length,0);
});

test('moving a widget retains a live timer and leaves the destination layout alone',()=>{
 let doc=createTab(empty(),'work','Work','Work');
 const timer={running:true,cycle:'test',mode:'focus',duration:1500,endsAt:Date.now()+1500000,remaining:1500};
 doc=updateWidget(doc,'default-focus',{timer});
 const initial=visibleWidgets(dashboard(doc),'work');
 const next=moveToTab(doc,'default-focus','work');
 const moved=visibleWidgets(dashboard(next),'work');
 assert.deepEqual(moved.slice(0,-1),initial);
 assert.deepEqual(moved.at(-1).timer,timer);
 assert.equal(moved.at(-1).id,'default-focus');
 assert.equal(visibleWidgets(dashboard(next),'today').length,4);
 assert.throws(()=>moveToTab(next,'default-focus','unknown'));
 for(let i=initial.length;i<16;i++)doc=addWidget(doc,'clock',undefined,'work');
 assert.throws(()=>moveToTab(doc,'default-focus','work'),/16 widgets/);
});

test('week comparison crosses years, respects week starts and ignores future days and unchecked habits',()=>{
 const doc=empty(),data=doc.web.dashboard=defaultDashboard();
 data.focusSessions={a:{minutes:25,endedAt:+new Date(2026,11,31,23,59)}};
 data.checks={'habit-read:2027-01-01':true,'habit-break:2027-01-01':false,'habit-read:2027-01-02':true};
 doc.tables.review_logs=[24,26,31].map(day=>({reviewedAtEpochMillis:+new Date(2026,11,day,11)}));
 doc.web.readingProgress={book:{units:{0:'2027-01-01',1:'2027-01-01'}}};
 const {days,previous}=weeklyActivity(doc,'2027-01-01',1);
 assert.equal(days[0].date,'2026-12-28');
 assert.equal(days[3].focus,25);
 assert.equal(days[3].reviews,1);
 assert.equal(days[4].reading,2);
 assert.equal(days[4].habits,1);
 assert.equal(days[5].habits,0);
 assert.equal(previous.length,5);
 assert.equal(previous.reduce((sum,d)=>sum+d.reviews,0),1);
 assert.equal(weeklyActivity(doc,'2027-01-01',0).days[0].date,'2026-12-27');
 assert.equal(weeklyActivity(doc,'2027-01-01',0,-1).previous.length,7);
});
