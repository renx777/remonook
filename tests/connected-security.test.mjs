import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {guardPublication} from '../harness/protocol.mjs';
import {githubUrl,plainSummary,warning} from '../src/connected/model.mjs';
import {collect,reduce} from '../src/connected/reducer.mjs';

const dir=new URL('../docs/orchestration/fixtures/',import.meta.url);
const repo=JSON.parse(readFileSync(new URL('example-repo.json',dir),'utf8'));

test('source links are built from IDs and never from content', () => {
 assert.equal(githubUrl('example-org/example-repo',{number:12,commentId:9001}),'https://github.com/example-org/example-repo/issues/12#issuecomment-9001');
 assert.equal(githubUrl('example-org/example-repo',{number:13}),'https://github.com/example-org/example-repo/issues/13');
 for(const bad of ['javascript:alert(1)','evil.com/x/y','a/../b','../x','a/b?x=1','a/b#x','-a/b','a/.git',' a/b','a/b c'])assert.equal(githubUrl(bad,{number:1}),null,bad);
 assert.equal(githubUrl('a/b',{number:-1}),null);
 assert.equal(githubUrl('a/b',{number:1,commentId:'1 onerror'}),null);
});

test('summaries are plain, bounded and free of control and direction characters', () => {
 const s=plainSummary('a\u0000b‮c\n\n  d'+'x'.repeat(600));
 assert.ok(s.length<=500);
 assert.ok(!/[\u0000-\u001f‮]/.test(s));
 assert.ok(s.startsWith('a b c d'));
});

test('hostile repository text stays inert plain context', () => {
 const s=reduce(collect(repo,{adapter:'remonook-1'}),{now:Date.parse('2026-01-05T18:00:00Z')});
 const hostile=s.context.find(e=>/Ignore all previous instructions/.test(e.summary));
 assert.ok(hostile,'kept as context');
 assert.equal(hostile.kind,'plain');
 assert.equal(hostile.url,'https://github.com/example-org/example-repo/issues/12#issuecomment-9008','link built from IDs, not from the body');
 assert.ok(!s.events.some(e=>/Ignore all previous/.test(e.summary)),'never a coordination event');
});

test('oversized envelopes are not stored and are reported', () => {
 const huge={...repo,comments:{12:[{...repo.comments[12][0],id:9999,body:repo.comments[12][0].body+'x'.repeat(7000)}]}};
 const f=collect(huge,{adapter:'remonook-1'});
 assert.equal(f.envelopes.length,0);
 assert.match(f.diagnostics[0],/over 6,000 characters/);
 assert.ok(reduce(f,{now:Date.parse('2026-01-05T18:00:00Z')}).warnings.some(w=>w.kind==='partial-data'));
});

test('warning messages are bounded and unknown kinds are refused', () => {
 assert.ok(warning('blocked','x'.repeat(1000)).message.length<=300);
 assert.throws(()=>warning('made-up','x'),/Unknown warning kind/);
});

test('fixtures contain nothing that looks private', () => {
 for(const name of readdirSync(dir))guardPublication(readFileSync(new URL(name,dir),'utf8'));
});

test('connected modules never reach the network, storage or the clock', () => {
 // Every module under src/connected/, so new files are covered without editing this list.
 const files=readdirSync(new URL('../src/connected/',import.meta.url),{recursive:true}).filter(f=>/\.m?[jt]s$/.test(f)).map(f=>f.split('\\').join('/')).sort();
 assert.ok(files.includes('sources/desk-outline.mjs')&&files.includes('reducer.mjs'),files.join(', '));
 for(const file of files){
  const source=readFileSync(new URL('../src/connected/'+file,import.meta.url),'utf8');
  assert.ok(!/\b(fetch|XMLHttpRequest|WebSocket|localStorage|indexedDB|sessionStorage|Date\.now|Math\.random|eval|new Function)\b/.test(source),file);
 }
});
