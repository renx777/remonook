import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,archive,parseArchive} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {exportPortable,preparePortable,applyPortable} from '../src/note-portability.mjs';
import {installSuperStarter,applySupertags,superFields,superRegistry} from '../src/supertags.mjs';
import {applyDocument} from '../src/sync-buckets.mjs';
import {noteTraits} from '../src/traits-block.mjs';
test('full backup and portable ZIP retain supertag definitions and values, with safe new copy identities',async()=>{
 let doc=empty();doc={...doc,tables:{...doc.tables,bullets:[bullet('movie',{text:'Inception #movie'})]}};doc=installSuperStarter(doc,'movie').doc;doc=applySupertags(doc,['movie']);
 const backup=await parseArchive(await archive(doc,new Map()));assert.deepEqual(backup.doc.web.supertags,doc.web.supertags);assert.equal(superFields(backup.doc,'movie').find(f=>f.name==='Status').value,'Watchlist');assert.deepEqual(backup.doc.tables.bullets.find(n=>n.id==='movie').supertagApplied,doc.tables.bullets.find(n=>n.id==='movie').supertagApplied);assert.equal(backup.doc.tables.bullets.find(n=>n.traitFieldId)?.traitFieldId,doc.tables.bullets.find(n=>n.traitFieldId)?.traitFieldId);
 const zipped=await exportPortable(doc,new Map()),file=Object.assign(zipped.blob||zipped,{name:'movies.zip'}),prepared=await preparePortable(file),imported=applyPortable(empty(),prepared);const movie=imported.tables.bullets.find(n=>n.text==='Inception #movie');assert.ok(movie&&movie.id!=='movie');assert.equal(superRegistry(imported).tags.length,1);assert.equal(superFields(imported,movie.id).find(f=>f.name==='Status').value,'Watchlist');assert.ok(imported.tables.bullets.every(n=>!n.supertagSeed));assert.doesNotThrow(()=>applyDocument(new Map(),null,imported));
 const renamed={...doc,tables:{...doc.tables,bullets:doc.tables.bullets.map(n=>n.traitsBlock?{...n,text:'Film details'}:n)}};const restored=await parseArchive(await archive(renamed,new Map()));assert.equal(restored.doc.tables.bullets.find(n=>n.text==='Film details').traitsBlock,true);assert.equal(noteTraits(restored.doc,'movie').find(f=>f.key==='Status').value,'Watchlist');
});
