import test from 'node:test';
import assert from 'node:assert/strict';
import {statusBadge} from '../src/status-badge.mjs';

test('Status values map to done, queue or active labels in the person’s own words', ()=>{
 for(const v of ['Watched','watched','Finished','Read','Done','Completed'])assert.equal(statusBadge(v).kind,'done',v);
 for(const v of ['Watchlist','To watch','Plan to watch','To read','Planned','Wishlist'])assert.equal(statusBadge(v).kind,'queue',v);
 for(const v of ['Watching','Reading','Playing','In progress'])assert.equal(statusBadge(v).kind,'active',v);
 assert.deepEqual(statusBadge('  To   watch '),{kind:'queue',label:'To watch'});
 assert.deepEqual(statusBadge('Watched'),{kind:'done',label:'Watched'});
});
test('other values, empty and missing show no label', ()=>{
 for(const v of [null,undefined,'','  ','Dropped','4/5','On hold'])assert.equal(statusBadge(v),null,String(v));
});
