import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pkce,randomState,parseTags,clippable,snapshotOrNull,clipArgs,saveError,SNAPSHOT_LIMIT} from '../extension/src/clip-core.mjs';

test('PKCE: verifier is url-safe and the challenge is its SHA-256', async()=>{
 const {verifier,challenge}=await pkce();
 assert.match(verifier,/^[A-Za-z0-9_-]{64}$/);
 assert.equal(challenge,createHash('sha256').update(verifier).digest('base64url'));
 assert.notEqual((await pkce()).verifier,verifier);assert.match(randomState(),/^[A-Za-z0-9_-]{24}$/);
});

test('tags and clippable pages', ()=>{
 assert.deepEqual(parseTags(' #reading, ai  later,ai '),['reading','ai','later']);
 assert.deepEqual(parseTags(''),[]);assert.equal(parseTags(Array.from({length:30},(_,i)=>'t'+i).join(',')).length,20);
 assert.ok(clippable('https://example.com/a'));assert.ok(clippable('http://localhost:3000/'));
 for(const u of ['chrome://settings','edge://newtab','file:///tmp/a.html','https://chromewebstore.google.com/detail/x','https://microsoftedge.microsoft.com/addons','not a url'])assert.equal(clippable(u),false,u);
});

test('clip arguments: page with a copy, selection without tags, and the size limit', ()=>{
 const article={schema:1,url:'https://e.x/a',title:'A',html:'<p>Hi</p>',text:'Hi'};
 const page=clipArgs({url:'https://e.x/a',title:'  A  ',kind:'page',note:' why ',tags:'x, y',article,key:'k'});
 assert.deepEqual(page,{url:'https://e.x/a',title:'A',kind:'page',idempotency_key:'k',note:'why',tags:['x','y'],snapshot:article});
 assert.equal(clipArgs({url:'u',title:'',kind:'page',article,keepCopy:false}).snapshot,undefined,'copy turned off');
 assert.equal(clipArgs({url:'u',title:'',kind:'link',article}).snapshot,undefined,'links never carry a copy');
 const sel=clipArgs({url:'u',title:'T',kind:'selection',selection:'  quoted  ',tags:'x'});
 assert.equal(sel.selection,'quoted');assert.equal(sel.tags,undefined);
 assert.equal(snapshotOrNull({...article,html:'x'.repeat(SNAPSHOT_LIMIT)}),null,'over 2 MB is dropped, the link still saves');
 assert.equal(snapshotOrNull({html:'  '}),null);
});

test('save errors read clearly', ()=>{
 assert.match(saveError(401,{}),/Sign in/);assert.match(saveError(413,{}),/too large/);assert.match(saveError(429,{}),/Too many/);
 assert.equal(saveError(200,{result:{isError:true,content:[{text:'Storage is full.'}]}}),'Storage is full.');
 assert.equal(saveError(400,{error:{message:'Bad url'}}),'Bad url');assert.match(saveError(500,{}),/couldn’t save/);
});

test('manifest asks only for what the clipper uses', ()=>{
 const m=JSON.parse(readFileSync('extension/manifest.json','utf8'));
 assert.equal(m.manifest_version,3);
 assert.deepEqual(m.permissions.sort(),['activeTab','contextMenus','identity','scripting','storage']);
 assert.deepEqual(m.host_permissions,['__API__/*'],'only the RemoNook API, never all sites');
 assert.equal(m.content_scripts,undefined,'nothing runs on pages until the person clips');
});
