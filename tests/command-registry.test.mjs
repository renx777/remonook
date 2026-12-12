import test from 'node:test';
import assert from 'node:assert/strict';
import {blockCommands,commandScore,rankCommands,commandRoute,commandKeys} from '../src/commands.mjs';
const results=query=>rankCommands(blockCommands.map(({label,id})=>({id,score:commandScore(query,label,id)}))).map(hit=>hit.id);
test('exact actions win over AI, partial keywords and spelling corrections',()=>{
 for(const [id,terms] of Object.entries({
  task:['task','checkbox','check box','to-do','todo','to do','chekbox'],
  image:['image','upload image'],page:['page'],media:['youtube','video','youtub','youtbue'],
  question:['flashcard','flashcrad'],color:['colour','color'],template:['template'],
  reminder:['reminder'],pin:['pin'],emoji:['emoji'],h2:['h2'],code:['code']
 }))for(const term of terms)assert.equal(results(term)[0],id,term);
 assert.deepEqual(results('page'),['page']);
 assert.deepEqual(results('photo to notes'),['photo']);
 assert.deepEqual(results('task'),['task']);
 assert.deepEqual(results('zzz'),[]);
 assert.equal(commandScore('AI','Add traits'),0);
 assert.equal(commandScore('AI','Ask AI')>0,true);
 assert.equal(commandScore('checkbox','Turn into task','task')>0,true);
});
test('shared routes preserve existing action namespaces and shortcut keys',()=>{
 assert.equal(new Set(blockCommands.map(c=>c.id)).size,blockCommands.length);
 for(const id of ['question','task','h2','mcq','paragraph','code'])assert.equal(commandRoute(id),'block:'+id);
 for(const id of ['mirror','backlinks','link'])assert.equal(commandRoute(id),'relation:'+id);
 for(const id of ['page','media','pin','emoji','image','reminder','ai-outline','divider'])assert.equal(commandRoute(id),'action:'+id);
 assert.equal(commandKeys('paragraph'),'Ctrl Alt 0');
});

test('slash browsing groups every action once and leads with everyday tools',async()=>{
 const {browseCommands}=await import('../src/commands.mjs');
 assert.deepEqual(browseCommands.map(c=>c.id).sort(),blockCommands.map(c=>c.id).sort());
 assert.deepEqual(browseCommands.slice(0,4).map(c=>c.id),['task','date','image','page']);
 const groups=browseCommands.map(c=>c.group);
 assert.equal(groups.filter((g,i)=>g!==groups[i-1]).length,new Set(groups).size);
});
