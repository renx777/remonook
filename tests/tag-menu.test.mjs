import test from 'node:test';import assert from 'node:assert/strict';
import {tagIndex,tagMenu,tagsInText,isTagQuery,SYSTEM_TAGS,systemTag,sanitizeTagSettings} from '../src/tags.mjs';
const idx=tagIndex([{id:'a',text:'Plan #work #views',updatedAt:9},{id:'b',text:'Book #reading/books',updatedAt:5},{id:'c',text:'old #archive',updatedAt:1}]);
const show=list=>list.map(t=>`${t.kind}:${t.label}`);

test('just #: pinned first (even unused), then recent, then unused system tags; capped',()=>{
 const menu=tagMenu(idx,'',sanitizeTagSettings({work:{pinned:true},ideas:{pinned:true}}));
 assert.deepEqual(show(menu).slice(0,4),['pinned:ideas','pinned:work','system:views','used:reading']);
 assert.ok(menu.length<=8);assert.ok(menu.slice(4).every(t=>t.kind!=='pinned'));
});

test('typing ranks by match, pinned first within a level, and keeps system badges and wording',()=>{
 assert.deepEqual(show(tagMenu(idx,'mov',{})),['system:MovieSearch']);
 const views=tagMenu(idx,'views',{})[0];assert.equal(views.kind,'system');assert.equal(views.count,1);assert.match(views.about,/collection/);
 const r=tagMenu(idx,'re',sanitizeTagSettings({review:{pinned:true}}));
 assert.equal(r[0].label,'review','a pinned system tag ranks first');assert.equal(r[0].kind,'pinned');assert.match(r[0].about,/flashcard/);
 assert.equal(systemTag('#moviesearch').label,'MovieSearch','inserted in its proper form');
});

test('system suggestions can be hidden; tags already in notes still appear',()=>{
 const menu=tagMenu(idx,'',{}, {system:false});
 assert.ok(!menu.some(t=>t.kind==='system'));assert.ok(menu.some(t=>t.label==='views'),'a used system tag is still suggested as an ordinary tag');
 assert.deepEqual(tagMenu(idx,'mov',{}, {system:false}),[]);
});

test('every system tag has a key, its proper form and a description',()=>{
 for(const t of SYSTEM_TAGS){assert.ok(t.key&&t.label&&t.about.length>8,t.label);assert.equal(t.key,t.label.toLowerCase());}
 assert.equal(new Set(SYSTEM_TAGS.map(t=>t.key)).size,SYSTEM_TAGS.length);
});

test('number references stay searchable text without appearing as tags', () => {
  const text = 'Episode #1, slide #10 and item #४, plus #F1 and #course/2.';
  assert.deepEqual(tagsInText(text).map(tag => tag.raw), ['#F1', '#course/2']);
  const index = tagIndex([{text}]);
  assert.deepEqual([...index.keys()], ['f1', 'course', 'course/2']);
  assert.equal(isTagQuery('#10'), false);
  assert.equal(isTagQuery('#course/2'), true);
  assert.deepEqual(tagMenu(index, '10', {'10': {pinned: true}}), []);
});
