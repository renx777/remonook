import test from 'node:test';import assert from 'node:assert/strict';
import {empty,withNodes} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {setPinned,patchPin,pinPresentation,duplicatePin} from '../src/pinboard.mjs';
import {createPinLock,verifyPinLock,setPinLock,removePinLock,pinLock,isMaskedPin,checkNewPinPassword,maskedCount} from '../src/pin-mask.mjs';
import {applyDocument,mergeUpdates,projectBuckets} from '../src/sync-buckets.mjs';
import {seed} from '../src/sync-crdt.mjs';import {sharedSnapshotProblem} from '../src/sync-validate.mjs';
const fixture=()=>setPinned(withNodes(empty(),[bullet('a',{text:'Bank PIN card'}),bullet('child',{parentId:'a',text:'1234'})]),'a',true);
const FAST=100000;

test('the password is stored only as a salted hash and checks correctly',async()=>{
 const lock=await createPinLock('open sesame',FAST);
 assert.doesNotMatch(lock,/open sesame/);assert.match(lock,/^pbkdf2-sha256:100000:/);
 assert.equal(await verifyPinLock(lock,'open sesame'),true);assert.equal(await verifyPinLock(lock,'open sesamE'),false);assert.equal(await verifyPinLock(lock,''),false);
 assert.notEqual(await createPinLock('open sesame',FAST),lock,'each lock has its own salt');
 assert.equal(checkNewPinPassword('abc','abc'),'Use at least 4 characters.');assert.match(checkNewPinPassword('abcd','abce'),/do not match/);assert.equal(checkNewPinPassword('abcd','abcd'),'');
 await assert.rejects(createPinLock('abc',FAST),/at least 4/);
});
test('a card is masked only while a password exists, and forgetting the password keeps every note',async()=>{
 let doc=patchPin(fixture(),'a',{masked:true,color:'blue'});
 assert.equal(pinPresentation(doc,'a').masked,true);assert.equal(isMaskedPin(doc,'a'),false,'no password yet');
 doc=setPinLock(doc,await createPinLock('secret',FAST));assert.equal(isMaskedPin(doc,'a'),true);assert.equal(maskedCount(doc),1);
 const copy=duplicatePin(doc,'a',(()=>{let n=0;return()=>'copy-'+n++;})());assert.equal(isMaskedPin(copy.doc,copy.id),true,'a copy stays masked');
 assert.throws(()=>setPinLock(doc,'not a lock'),/could not be saved/);assert.equal(pinLock({web:{pinboard:{lock:'pbkdf2-sha256:5:x:y'}}}),null);
 const forgot=removePinLock(doc);assert.equal(pinLock(forgot),null);assert.equal(isMaskedPin(forgot,'a'),false);assert.equal(pinPresentation(forgot,'a').masked,false);assert.equal(pinPresentation(forgot,'a').color,'blue');
 assert.deepEqual(forgot.tables.bullets,doc.tables.bullets);
});
test('mask and password sync between devices, and concurrent passwords never mix',async()=>{
 const doc=fixture(),base=applyDocument(new Map(),empty(),doc,{clientID:100}).states;
 const a=setPinLock(patchPin(doc,'a',{masked:true}),await createPinLock('device-a',FAST)),b=setPinLock(doc,await createPinLock('device-b',FAST));
 const ua=applyDocument(base,doc,a,{clientID:101}).updates,ub=applyDocument(base,doc,b,{clientID:102}).updates;
 const left=projectBuckets(mergeUpdates(mergeUpdates(base,ua),ub)).doc,right=projectBuckets(mergeUpdates(mergeUpdates(base,ub),ua)).doc;
 assert.deepEqual(left.web.pinboard,right.web.pinboard);assert.equal(isMaskedPin(left,'a'),true);
 const lock=pinLock(left);assert([lock===a.web.pinboard.lock,lock===b.web.pinboard.lock].includes(true),'one whole password wins');
 const y=seed(left,[]);assert.equal(sharedSnapshotProblem(y),'');y.destroy();
});
