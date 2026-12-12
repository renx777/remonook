import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLog} from '../scripts/check-project-log.mjs';
import {readFileSync} from 'node:fs';

const id='2026-12-12-sample';
const log='docs/project/changes/'+id+'.md';
const handover='docs/project/HANDOVER.md';
const files=['src/editor.ts',handover,log];
const sample=['# '+id,...['Scope','Cases','Decision','Verification','Follow-up','Dashboard'].map(name=>'## '+name+'\nVerified on staging')].join('\n');
const check=(content,link=id)=>validateLog(files,path=>path===log?content:link);

test('source changes require a logged case and linked handover',()=>{
  assert.equal(validateLog(['src/editor.ts'],()=>'' ).length,2);
  assert.deepEqual(check(sample),[]);
  assert.ok(check(sample,'other').length);
  assert.ok(check(sample.replace('## Cases','## Other')).length);
});
test('template placeholders and unreported dashboard state fail',()=>{
  assert.ok(check(readFileSync('docs/project/TEMPLATE.md','utf8')).length);
  assert.ok(check(sample.replace('Dashboard\nVerified','Dashboard\nMaybe')).length);
  assert.deepEqual(check(sample.replace('Dashboard\nVerified on staging','Dashboard\nPending. Retry after reconnecting.')),[]);
});
test('project indexes and deployment evidence avoid recursive logging',()=>{
  assert.deepEqual(validateLog(['docs/ENVIRONMENTS.md',handover],()=>''),[]);
  assert.ok(validateLog(['docs/SYNC.md'],()=>'' ).length);
});
