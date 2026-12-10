import {rankedRows} from "../src/tier-list.mjs";
import {saveCardDetails,cardDetails} from '../src/card-details.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {bulletView,childCollectionView,setBulletView} from '../src/bullet-views.mjs';import {bullet} from '../src/domain.mjs';
import {seed,sharedState,openShared,applyIntent,Y,project} from '../src/sync-crdt.mjs';
const base=()=>({tables:{bullets:[bullet('a',{text:'Wishlist'}),bullet('b',{text:'Reading list',position:1}),bullet('child',{parentId:'a',text:'https://example.com/product'})],decks:[],media:[],cards:[]},columns:{bullets:[],decks:[],media:[],cards:[]},preferences:{},web:{}});
test('views are per bullet and never move, duplicate or change its children',()=>{const doc=base(),before=structuredClone(doc);let out=setBulletView(doc,'a','grid');assert.equal(bulletView(out,'a'),'grid');assert.equal(bulletView(out,'b'),'outline');for(const view of ['table','list','outline'])out=setBulletView(out,'a',view);assert.deepEqual(out.tables,doc.tables);assert.deepEqual(doc,before);assert.equal(setBulletView(doc,'missing','grid'),doc);assert.throws(()=>setBulletView(doc,'a','kanban'));});
test('mirrors share the existing source view without creating copied notes',()=>{const doc=base();doc.tables.bullets.push(bullet('mirror',{mirrorSourceId:'a',mirrorRootId:'mirror',text:'Wishlist'}));const out=setBulletView(doc,'mirror','table');assert.equal(out.web.bulletViews.a,'table');assert.equal(out.web.bulletViews.mirror,undefined);assert.equal(bulletView(out,'mirror'),'table');assert.deepEqual(out.tables,doc.tables);});
test('simultaneous view changes to different bullets merge without replacing either side',()=>{const doc=base(),initial=seed(doc),state=sharedState(initial),a=openShared(state),b=openShared(state);try{applyIntent(a,doc,setBulletView(doc,'a','grid'));applyIntent(b,doc,setBulletView(doc,'b','table'));Y.applyUpdate(a,Y.encodeStateAsUpdate(b));const merged=project(a).doc;assert.equal(bulletView(merged,'a'),'grid');assert.equal(bulletView(merged,'b'),'table');assert.equal(merged.tables.bullets.length,3);assert.equal(merged.tables.bullets.find(n=>n.id==='child').text,doc.tables.bullets[2].text);}finally{initial.destroy();a.destroy();b.destroy();}});

test('simultaneous first-time card title and price edits merge as independent fields',()=>{const doc=base(),url='https://example.com/product',initial=seed(doc),state=sharedState(initial),a=openShared(state),b=openShared(state);try{applyIntent(a,doc,saveCardDetails(doc,'child',url,{title:'Chosen keyboard'}));applyIntent(b,doc,saveCardDetails(doc,'child',url,{amount:'5999',currency:'INR'}));Y.applyUpdate(a,Y.encodeStateAsUpdate(b));const details=cardDetails(project(a).doc,'child',url);assert.equal(details.title,'Chosen keyboard');assert.equal(details.amount,'5999');assert.equal(details.currency,'INR');}finally{initial.destroy();a.destroy();b.destroy();}});

test('collection notes open in Grid by default and keep an explicitly saved view',()=>{
 const doc=base();
 doc.tables.bullets[0]={...doc.tables.bullets[0],text:'Wishlist #views'};
 assert.equal(bulletView(doc,'a'),'grid');
 assert.equal(bulletView(doc,'b'),'outline');
 assert.equal(bulletView(setBulletView(doc,'a','outline'),'a'),'outline');
});

test('a valid child Rank activates Tier list and an explicit layout wins', () => {
 const doc=base();
 doc.tables.bullets.push(bullet('traits',{parentId:'child',text:'Traits'}),bullet('rank',{parentId:'traits',text:'rAnK: s＋'}));
 assert.deepEqual(childCollectionView(doc,'a'),{enabled:true,tierAvailable:true,mode:'tier'});
 assert.deepEqual(childCollectionView(doc,'b'),{enabled:false,tierAvailable:false,mode:'outline'});
 assert.equal(childCollectionView(setBulletView(doc,'a','outline'),'a').mode,'outline');
 assert.equal(childCollectionView(setBulletView(doc,'a','grid'),'a').mode,'grid');
 doc.tables.bullets.at(-1).text='Rank: 5';
 const refreshed={...doc,tables:{...doc.tables,bullets:[...doc.tables.bullets]}};
 assert.equal(childCollectionView(refreshed,'a').enabled,false);
 assert.equal(childCollectionView(setBulletView(refreshed,'a','tier'),'a').mode,'tier');
});

test('tiers order modifiers and keep blank and unsupported ranks in Unranked', () => {
 const doc=base();
 const values=['C','S-','S+','A−','s','A+','B','later','', 'F'];
 const items=values.map((value,i)=>bullet('item'+i,{parentId:'a',text:'Item '+i,position:i}));
 doc.tables.bullets.push(...items);
 for(const [i,item] of items.entries()){
  doc.tables.bullets.push(bullet('traits'+i,{parentId:item.id,text:'Traits'}),bullet('rank'+i,{parentId:'traits'+i,text:'Rank: '+values[i]}));
 }
 const rows=rankedRows(doc,items);
 assert.deepEqual(rows.map(row=>row.rank),['S+','S','S-','A+','A-','B','C','F','']);
 assert.deepEqual(rows.at(-1).items.map(item=>item.id),['item7','item8']);
});
