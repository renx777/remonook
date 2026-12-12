import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {empty} from './.build/data.mjs';
import {dashboardDay,captureItem} from '../src/dashboard-day.mjs';
import {completeCalendarEvent} from '../src/calendar-events.mjs';
import {updateTask} from '../src/tasks.mjs';
import {addWidget,dashboard,validateDashboard} from '../src/dashboard.mjs';
const today='2026-12-11';
const add=(doc,kind,text,id,extra={})=>captureItem(doc,{kind,text,date:today,time:'',target:'',...extra},today,id).doc;
test('plan combines timed events and tasks, excludes future and undated, and separates overdue',()=>{
 let doc=add(empty(),'task','Read today at 2pm','read');
 doc=add(doc,'reminder','Lunch','lunch',{time:'12:30'});
 doc=add(doc,'task','Shop tomorrow','shop');
 doc=add(doc,'task','Draft','draft');
 doc=add(doc,'task','Call today','call');
 doc=updateTask(doc,'draft',{dueDate:'2026-12-10'});
 doc=add(doc,'task','Later','later');
 const data=dashboardDay(doc,today);
 assert.deepEqual(data.timed.map(r=>r.title),['Lunch','Read']);
 assert.deepEqual(data.overdue.map(r=>r.title),['Draft']);
 assert.deepEqual(data.anytime.map(r=>r.title),['Call']);
 assert.equal(data.rows.length,5);
 assert.equal(dashboardDay(completeCalendarEvent(doc,'lunch',today),today).timed.length,1);
});
test('capture files a scheduled task in the chosen note and rejects deleted destinations',()=>{
 const doc=add(empty(),'note','Books','books',{target:':root:'});
 const saved=add(doc,'task','Read tomorrow at 8pm #books','book',{target:'books'});
 const t=saved.tables.bullets.find(n=>n.id==='book');
 assert.equal(t.parentId,'books');assert.equal(t.taskStartTime,'20:00');assert.equal(t.scheduledDate,'2026-12-12');
 assert.throws(()=>add(doc,'note','Keep this','item',{target:'deleted'}),/destination/);
 assert.throws(()=>add(doc,'reminder','a'.repeat(161),'r'),/160/);
});
test('Workdays uses a compatible calendar widget and keeps the default agenda intact',()=>{
 const value=dashboard(addWidget(empty(),'workdays',()=> 'work'));
 validateDashboard(value);assert.equal(value.widgets.work.kind,'agenda');assert.equal(value.widgets.work.settings.workdays,true);
 assert.equal(value.widgets['default-agenda'].settings.workdays,undefined);
});
