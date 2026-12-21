import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {empty} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {saveCalendarEvent} from '../src/calendar-events.mjs';
import {startInboxCapture,processInbox} from '../src/inbox.mjs';
import {addWidget,dashboard,defaultDashboard,updateWidget,validateDashboard,widgetLayout,widgetVariant} from '../src/dashboard.mjs';
import {countdownItems,dayGlance,inboxQueue,monthOverview,normalizeQuery,runDashboardQuery} from '../src/dashboard-phase5.mjs';

test('Phase 5 widgets persist as agenda variants, support multiple live queries, and validate strictly',()=>{
  let doc={...empty(),web:{...empty().web,dashboard:defaultDashboard()}};
  doc=addWidget(doc,'countdowns',()=>'cd-1');
  doc=addWidget(doc,'inbox',()=>'in-1');
  doc=addWidget(doc,'query',()=>'q-1');
  doc=addWidget(doc,'query',()=>'q-2');
  doc=addWidget(doc,'month',()=>'mo-1');
  doc=updateWidget(doc,'q-1',{settings:{variant:'query',query:'is:todo',queryLimit:5}});
  doc=updateWidget(doc,'q-2',{settings:{variant:'query',query:'#project',queryLimit:20}});
  const data=dashboard(doc);
  for(const [id,v] of [['cd-1','countdowns'],['in-1','inbox'],['q-1','query'],['q-2','query'],['mo-1','month']]){
    assert.equal(data.widgets[id].kind,'agenda');
    assert.equal(widgetVariant(data.widgets[id]),v);
  }
  assert.equal(data.widgets['q-1'].settings.query,'is:todo');
  assert.equal(data.widgets['q-2'].settings.query,'#project');
  const layout=widgetLayout([data.widgets['mo-1']],'lg');
  assert.equal(layout[0].h,9);

  const bad=structuredClone(data);bad.widgets['q-1'].settings.variant='nope';
  assert.throws(()=>validateDashboard(bad),/variant/);
  const badLimit=structuredClone(data);badLimit.widgets['q-1'].settings.queryLimit=99;
  assert.throws(()=>validateDashboard(badLimit),/limit/);
});

test('countdownItems computes overdue, today, soon and calm urgency bands with progress',()=>{
  let doc=empty();
  doc=saveCalendarEvent(doc,{title:'Late bill',kind:'bill',date:'2026-12-18',time:'',repeat:'none',leadDays:30,countdown:true,notes:''},()=>'c1');
  doc=saveCalendarEvent(doc,{title:'Today launch',kind:'target',date:'2026-12-21',time:'',repeat:'none',leadDays:30,countdown:true,notes:''},()=>'c2');
  doc=saveCalendarEvent(doc,{title:'Final exam',kind:'exam',date:'2026-12-26',time:'',repeat:'none',leadDays:30,countdown:true,notes:''},()=>'c3');
  doc=saveCalendarEvent(doc,{title:'Regular note',kind:'other',date:'2026-12-22',time:'',repeat:'none',leadDays:30,countdown:false,notes:''},()=>'c4');
  const out=countdownItems(doc,'2026-12-21');
  assert.equal(out.items.length,3);
  assert.equal(out.overdueCount,1);
  assert.equal(out.upcomingCount,2);
  assert.equal(out.hero.title,'Today launch');
  assert.equal(out.items[0].urgency,'overdue');
  assert.equal(out.items[2].urgency,'soon');
  assert.ok(out.items[2].progress>0 && out.items[2].progress<1);
});

test('inboxQueue reflects live captures, tasks, reminders and nested notes',()=>{
  let doc=empty();
  doc=startInboxCapture(doc,'cap-1','Read Clean Architecture').doc;
  doc=startInboxCapture(doc,'cap-2','Book flight').doc;
  doc=processInbox(doc,'cap-1',{kind:'task'});
  doc=processInbox(doc,'cap-2',{kind:'schedule',date:'2026-12-23',time:'10:00'});
  doc={...doc,tables:{...doc.tables,bullets:[...doc.tables.bullets,bullet('child-1',{parentId:'cap-1',text:'Chapter 1'})]}};
  const q=inboxQueue(doc);
  assert.equal(q.total,2);
  assert.equal(q.items[0].isTask,true);
  assert.equal(q.items[0].childrenCount,1);
  assert.equal(q.items[1].hasReminder,true);
});

test('runDashboardQuery strips #query prefix and matches search syntax with tag suggestions',()=>{
  const doc=empty();
  doc.tables.bullets=[
    bullet('n1',{text:'Ship dashboard #project',taskState:'TODO'}),
    bullet('n2',{text:'Buy coffee #errands',taskState:'DONE'}),
    bullet('n3',{text:'Design notes #project',taskState:'NONE'}),
    bullet('body-1',{text:'Hidden page body #project',pageRole:'body'}),
  ];
  assert.equal(normalizeQuery('#query is:todo #project'),'is:todo #project');
  const allProj=runDashboardQuery(doc,'#query #project',10);
  assert.equal(allProj.total,2,'skips pageRole body');
  assert.ok(allProj.topTags.includes('#project'));
  const openTasks=runDashboardQuery(doc,'is:todo',10);
  assert.equal(openTasks.total,1);
  assert.equal(openTasks.items[0].id,'n1');
});

test('monthOverview and dayGlance honor week start and aggregate activity signals',()=>{
  let doc={...empty(),web:{...empty().web,dashboard:defaultDashboard()}};
  doc.tables.bullets=[
    bullet('t1',{text:'Prepare slides',taskState:'TODO',dueDate:'2026-12-21'}),
    bullet('journal-2026-12-21',{text:'December 21, 2026',journalDate:'2026-12-21'}),
  ];
  doc=saveCalendarEvent(doc,{title:'Demo day',kind:'target',date:'2026-12-21',time:'15:00',repeat:'none',leadDays:30,countdown:true,notes:''},()=>'ev1');
  doc.web.dashboard.checks['habit-read:2026-12-21']=true;
  doc.web.dashboard.focusSessions['s1']={id:'s1',endedAt:+new Date(2026,11,21,11,0),minutes:25};

  const mon=monthOverview(doc,2026,12,1,'2026-12-21');
  assert.equal(mon.cells[0].date,'2026-11-30','December 2026 starts on Tuesday so Monday grid leads with Nov 30');
  const cell=mon.cells.find(c=>c.date==='2026-12-21');
  assert.equal(cell.tasks,1);
  assert.equal(cell.deadlines,1);
  assert.equal(cell.events,1);
  assert.equal(cell.countdowns,1);
  assert.equal(cell.habits,1);
  assert.equal(cell.focusMinutes,25);
  assert.equal(cell.journalId,'journal-2026-12-21');
  assert.equal(mon.activeDays,1);

  const sun=monthOverview(doc,2026,12,0,'2026-12-21');
  assert.equal(sun.cells[0].date,'2026-11-29');

  const glance=dayGlance(doc,'2026-12-21','2026-12-21');
  assert.equal(glance.isToday,true);
  assert.equal(glance.tasks.length,1);
  assert.equal(glance.events.length,1);
  assert.equal(glance.focusMinutes,25);
  assert.equal(glance.habits,1);
});
