import test from 'node:test';import assert from 'node:assert/strict';
import {empty,withNodes} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {pinnedNotes,pinPresentation,setPinned,cardLabels,cardTagKeys,cardBoard,pinBoards,setBoard,dateChip,foldChecked,moveToEdge,bulkPins,cardPosition,pinBranch,patchPin} from '../src/pinboard.mjs';

const board=()=>withNodes(empty(),[
 bullet('a',{text:'Groceries #pin/Home #todo #errands',position:0}),bullet('a1',{parentId:'a',text:'Milk',taskState:'DONE'}),bullet('a1x',{parentId:'a1',text:'Oat'}),bullet('a2',{parentId:'a',position:1,text:'Bread',taskState:'TODO'}),
 bullet('b',{text:'Launch plan #pin/Work #views',position:1,dueDate:'2026-12-04'}),
 bullet('c',{text:'Ideas #pin #pin/Work',position:2}),
 bullet('d',{text:'Loose #pin',position:3}),
]);
const ids=doc=>pinnedNotes(doc).filter(n=>!pinPresentation(doc,n.id).archived).map(n=>n.id);

test('chips hide #pin, boards and system tags', ()=>{
 const doc=board(),n=id=>doc.tables.bullets.find(x=>x.id===id);
 assert.deepEqual(cardLabels(n('a')).map(t=>t.key),['errands']);
 assert.deepEqual(cardLabels(n('b')).map(t=>t.key),[]);
 assert.equal(cardBoard(n('a')),'home');assert.equal(cardBoard(n('d')),'');
});

test('cardLabels and cardTagKeys include body bullet tags and skip code blocks', ()=>{
 const doc=withNodes(empty(),[
  bullet('p',{text:'Quick note #pin #todo #alpha',position:0}),
  bullet('p1',{parentId:'p',text:'Body #alpha #beta #pin/Work #views',position:0}),
  bullet('p2',{parentId:'p',text:'Code #ignored',codeLanguage:'js',position:1}),
  bullet('p3',{parentId:'p',text:'#gamma #delta #epsilon #zeta',position:2}),
 ]);
 const n=doc.tables.bullets.find(x=>x.id==='p'),rows=pinBranch(doc,'p');
 assert.deepEqual(cardLabels(n,rows).map(t=>t.key),['alpha','beta','gamma','delta']);
 assert.deepEqual(cardTagKeys(n,rows),['alpha','beta','gamma','delta','epsilon','zeta']);
 assert.deepEqual(cardLabels(n).map(t=>t.key),['alpha']);
 assert.deepEqual(cardTagKeys(n),['alpha']);
});

test('boards: listed with counts; moving rewrites the pin tag only', ()=>{
 let doc=board();
 assert.deepEqual(pinBoards(doc).map(b=>[b.label,b.count]),[['Home',1],['Work',2]]);
 doc=setBoard(doc,'d','Side projects');assert.equal(doc.tables.bullets.find(n=>n.id==='d').text,'Loose #pin/Side-projects');
 doc=setBoard(doc,'c','');assert.equal(doc.tables.bullets.find(n=>n.id==='c').text.trim(),'Ideas #pin');
 assert.equal(setBoard(doc,'c',''),doc,'no change when already there');
 doc=patchPin(doc,'a',{archived:true});assert.ok(!pinBoards(doc).some(b=>b.key==='home'),'archived cards do not count');
 assert.deepEqual(pinnedNotes(doc).map(n=>n.id).sort(),['a','b','c','d'],'every card stays pinned');
});

test('date chips: today, overdue, done and later', ()=>{
 const now=new Date(2026,11,5,9);
 assert.deepEqual(dateChip({dueDate:'2026-12-05'},now),{label:'Today',date:'2026-12-05',state:'today'});
 assert.equal(dateChip({dueDate:'2026-12-04'},now).state,'overdue');assert.equal(dateChip({dueDate:'2026-12-04'},now).label,'Yesterday');
 assert.equal(dateChip({dueDate:'2026-12-06'},now).label,'Tomorrow');assert.equal(dateChip({dueDate:'2026-12-10'},now).state,'soon');
 assert.equal(dateChip({dueDate:'2026-12-01',taskState:'DONE'},now).state,'later','done items are never overdue');
 assert.equal(dateChip({dueDate:''},now),null);
});

test('checked top-level items fold to the end with their children', ()=>{
 const doc=board(),f=foldChecked(pinBranch(doc,'a'));
 assert.deepEqual(f.open.map(r=>r.node.id),['a2']);assert.deepEqual(f.checked.map(r=>r.node.id),['a1','a1x']);assert.equal(f.count,1);
});

test('move to top or bottom, and positions', ()=>{
 let doc=board();assert.deepEqual(ids(doc),['a','b','c','d']);
 doc=moveToEdge(doc,'c',true);assert.deepEqual(ids(doc),['c','a','b','d']);assert.equal(cardPosition(doc,'c'),1);
 doc=moveToEdge(doc,'c',false);assert.deepEqual(ids(doc),['a','b','d','c']);assert.equal(cardPosition(doc,'c'),4);
});

test('bulk actions are one change: colour, archive, board, unpin', ()=>{
 let doc=board();
 doc=bulkPins(doc,['a','b'],{kind:'color',color:'blue'});assert.equal(pinPresentation(doc,'a').color,'blue');assert.equal(pinPresentation(doc,'b').color,'blue');
 doc=bulkPins(doc,['a','b'],{kind:'archive'});assert.deepEqual(ids(doc),['c','d']);
 doc=bulkPins(doc,['c','d'],{kind:'board',board:'Later'});assert.deepEqual(pinBoards(doc).map(b=>b.label),['Later']);
 doc=bulkPins(doc,['d'],{kind:'unpin'});assert.ok(!pinnedNotes(doc).some(n=>n.id==='d'));assert.ok(doc.tables.bullets.some(n=>n.id==='d'),'the note is kept');
 assert.throws(()=>bulkPins(doc,['gone'],{kind:'color',color:'red'}),/no longer available/);
});

import {duplicatePin,setChecklist,hasChecklist,uncheckAll,checkedItems,cardReminder,setPinReminder,clearPinReminder,reminderChoices,cardTypes} from '../src/pinboard.mjs';
test('make a copy: next to the original, same colour, fresh ids, original untouched', ()=>{
 let doc=patchPin(board(),'a',{color:'teal'});const n=()=>doc.tables.bullets.length,before=n();let k=0;
 const r=duplicatePin(doc,'a',()=>'copy-'+(k++));doc=r.doc;
 assert.equal(n(),before+4);const copy=doc.tables.bullets.find(x=>x.id===r.id);assert.equal(copy.text,'Groceries #pin/Home #todo #errands');
 assert.deepEqual(pinBranch(doc,r.id).map(x=>x.node.text),['Milk','Oat','Bread']);assert.equal(pinPresentation(doc,r.id).color,'teal');
 assert.deepEqual(ids(doc).slice(0,2),['a',r.id],'placed right after the original');
 assert.equal(doc.tables.bullets.find(x=>x.id==='b').position,2,'later siblings move down');
});
test('checklist tools: show, hide, uncheck, checked items', ()=>{
 let doc=board();assert.equal(hasChecklist(doc,'a'),true);assert.deepEqual(checkedItems(doc,'a'),['a1']);
 doc=uncheckAll(doc,'a');assert.deepEqual(checkedItems(doc,'a'),[]);
 doc=setChecklist(doc,'a',false);assert.equal(hasChecklist(doc,'a'),false);
 doc=setChecklist(doc,'a',true);assert.deepEqual(pinBranch(doc,'a').filter(r=>r.depth===0).map(r=>r.node.taskState),['TODO','TODO']);
 assert.equal(doc.tables.bullets.find(x=>x.id==='a1x').taskState,'NONE','deeper rows are left alone');
});
test('reminders are Calendar reminders for the card', ()=>{
 let doc=setPinReminder(board(),'b',{date:'2026-12-06',time:'08:00'});const r=cardReminder(doc,'b');
 assert.equal(r.title,'Launch plan #views');assert.equal(r.time,'08:00');assert.match(r.notes,/\[\[.*\|b\]\]/);
 doc=setPinReminder(doc,'b',{date:'2026-12-07',time:'18:00'});assert.equal(doc.web.calendarEvents.length,1,'updates in place');
 doc=clearPinReminder(doc,'b');assert.equal(cardReminder(doc,'b'),null);
 const evening=reminderChoices(new Date(2026,11,5,20)),morning=reminderChoices(new Date(2026,11,5,9));
 assert.deepEqual(evening.map(c=>c.label),['Tomorrow','Next week']);assert.equal(morning[0].label,'Later today');assert.equal(morning[0].time,'18:00');
 assert.equal(morning.find(c=>c.label==='Next week').date,'2026-12-07','next Monday');
});
test('card types for filters', ()=>{
 const doc=board();assert.deepEqual(cardTypes(doc,'a'),{list:true,images:false,links:false,reminders:false});
 assert.equal(cardTypes(doc,'b').reminders,true);
});
