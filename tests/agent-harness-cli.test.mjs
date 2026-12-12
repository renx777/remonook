import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';

// Isolate PATH and credentials so the integration test cannot reach real GitHub.
test('offline CLI transfer, deduplication, stale-head rejection and explicit publication',{skip:process.platform==='win32'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'rn-harness-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await writeFile(join(dir,'gh'),`#!${process.execPath}
const fs=require('node:fs');
const db=__dirname+'/comments.json';
const items=fs.existsSync(db)?JSON.parse(fs.readFileSync(db)):[];
const route=process.argv[3].split('?')[0].replace('repos/renx777/remonook/','');
const send=x=>console.log(JSON.stringify(x));
if(route==='user')send({login:'renx777'});
else if(route==='issues')send([{number:8,comments:items.length,pull_request:{}}]);
else if(route==='pulls')send([{number:8,head:{sha:'a'.repeat(40)}}]);
else if(route==='issues/8/comments'&&process.argv.includes('POST')){
  const now=new Date().toISOString();
  const c={html_url:'https://example.org/test',id:items.length+1,created_at:now,updated_at:now,author_association:'OWNER',...JSON.parse(fs.readFileSync(0,'utf8'))};
  fs.writeFileSync(db,JSON.stringify([...items,c]));send(c);
}else if(route==='issues/8/comments')send(items);
else process.exit(1);
`,{mode:0o700});
  function cli(args,input=''){
    return new Promise((resolve,reject)=>{
      const child=spawn(process.execPath,['scripts/agents.mjs',...args],{env:{PATH:dir}});
      let out='',err='';
      child.stdout.on('data',d=>out+=d);
      child.stderr.on('data',d=>err+=d);
      child.on('error',reject);
      child.on('close',code=>code?reject(Error(JSON.stringify({err,out,code}))):resolve(out));
      child.stdin.end(input);
    });
  }
  const draft=event=>cli(['draft','8'],JSON.stringify({from:'agent/one',to:'team',text:'Test only',...event}));
  const post=async body=>JSON.parse(await cli(['post','8','--publish'],body));
  const claim=await draft({kind:'CLAIM',base:'b'.repeat(40),paths:['src'],next:'Review'});
  await assert.rejects(cli(['post','8'],claim),/--publish/);
  assert.equal((await post(claim)).current.owner,'agent/one');
  const head='a'.repeat(40);
  const offer=await draft({kind:'HANDOFF',to:'agent/two',pr:8,head,tests:'passed',risk:'pending',next:'review'});
  assert.equal((await post(offer)).current.status,'awaiting takeover');
  assert.equal(JSON.parse(await cli(['inbox','agent/two'])).messages[0].id,2);
  const accept={kind:'TAKEOVER',from:'agent/two',pr:8,head,reply:2};
  await assert.rejects(post(await draft({...accept,head:'c'.repeat(40)})),/head mismatch/);
  const result=await post(await draft(accept));
  assert.equal(result.current.owner,'agent/two');
  assert.equal(result.current.events.length,3);
  assert.ok('alreadyPosted' in await post(await draft(accept)));
});
