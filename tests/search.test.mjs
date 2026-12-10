import {test} from 'node:test';import assert from 'node:assert/strict';import {bullet} from '../src/domain.mjs';import {dateRange,searchMatcher,collectLabels} from '../src/search.mjs';import {internalLink} from '../src/relations.mjs';
const now=Date.parse('2026-10-23T12:00:00Z');
const nodes=[bullet('root',{text:'Physics'}),bullet('exam',{text:'Practice #imp @Atharva',parentId:'root',dueDate:'2026-10-25',taskState:'TODO',formatting:'0:8:BOLD'}),bullet('done',{text:'Practice #done @Ambar',taskState:'DONE',dueDate:'2026-10-22'}),bullet('ref',{text:internalLink({id:'root',text:'Physics #fake'})}),bullet('image',{text:'Diagram'}),bullet('code',{text:'#imp @Nobody',codeLanguage:'python'}),bullet('journal-2026-10-23',{text:'Daily'}),bullet('daily',{text:'Journal entry',parentId:'journal-2026-10-23'})];
const matches=searchMatcher(nodes,[{bulletId:'image'}],{exam:{createdAt:now-3*86400000,updatedAt:now-3600000}},now),find=q=>nodes.filter(n=>matches(n,q)).map(n=>n.id);
test('typed search composes exact tags, mentions, phrases, AND, exclusions and OR',()=>{assert.deepEqual(find('Practice #imp -#done @atharva'),['exam']);assert.deepEqual(find('#done OR has:image'),['done','image']);assert.deepEqual(find('"Practice #done"'),['done']);assert.deepEqual(collectLabels(nodes,'#'),['#done','#imp']);assert.deepEqual(collectLabels(nodes,'@'),['@Ambar','@Atharva']);assert.deepEqual(find('#fake'),[]);});
test('date search supports relative periods, comparisons, ranges, weekdays and daily-note ancestry',()=>{assert.deepEqual(dateRange('this week','2026-10-23'),['2026-10-19','2026-10-25']);assert.deepEqual(dateRange('last month','2026-10-23'),['2026-09-01','2026-09-30']);assert.deepEqual(find('is:todo date:"this week"'),['exam']);assert.deepEqual(find('date-before:today'),['done']);assert.deepEqual(find('date-after:today'),['exam']);assert.ok(find('today').includes('daily'));assert.deepEqual(find('day-of-week:sunday'),['exam']);assert.deepEqual(find('date:2026-10-24..2026-10-26'),['exam']);});
test('state, metadata, attachment and formatting filters use recorded facts',()=>{assert.deepEqual(find('is:complete'),['done']);assert.deepEqual(find('is:backlinks'),['root']);assert.deepEqual(find('has:image'),['image']);assert.deepEqual(find('has:code'),['code']);assert.deepEqual(find('text:bold'),['exam']);assert.deepEqual(find('changed:1d created:7d'),['exam']);assert.deepEqual(find('is:shared'),[]);assert.deepEqual(find('changed:invalid'),[]);});

test('numeric references are searchable without appearing in tag suggestions', () => {
  const lessons = [bullet('lesson', {text:'Lecture #10 #course/2'}), bullet('other', {text:'A different lecture'})];
  const matches = searchMatcher(lessons);
  assert.equal(matches(lessons[0], '#10'), true);
  assert.equal(matches(lessons[1], '#10'), false);
  assert.deepEqual(collectLabels(lessons), ['#course/2']);
});
