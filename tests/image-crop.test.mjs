import test from 'node:test';
import assert from 'node:assert/strict';
import {clampCrop,initialCrop,cropOutputType,extensionFor,replaceMediaFile,isOcclusionCopy,MIN_CROP} from '../src/image-crop.mjs';

test('crop rectangles stay inside the picture, above the minimum, at the chosen shape', ()=>{
 assert.deepEqual(clampCrop({x:-20,y:-5,w:500,h:500},400,300),{x:0,y:0,w:400,h:300});
 assert.deepEqual(clampCrop({x:390,y:290,w:4,h:4},400,300),{x:400-MIN_CROP,y:300-MIN_CROP,w:MIN_CROP,h:MIN_CROP});
 const sq=clampCrop({x:10,y:10,w:200,h:120},400,300,1);assert.equal(sq.w,sq.h);assert.equal(sq.w,120);
 const wide=clampCrop({x:0,y:0,w:400,h:300},400,300,16/9);assert.equal(wide.w,400);assert.equal(wide.h,225);
 // Resizing from the top-left keeps the bottom-right corner fixed.
 const nw=clampCrop({x:50,y:50,w:100,h:100},400,300,1,'nw');assert.equal(nw.x+nw.w,150);assert.equal(nw.y+nw.h,150);
});

test('starting crop: whole picture, or the largest centred box of the shape', ()=>{
 assert.deepEqual(initialCrop(400,300),{x:0,y:0,w:400,h:300});
 assert.deepEqual(initialCrop(400,300,1),{x:50,y:0,w:300,h:300});
 assert.deepEqual(initialCrop(300,400,16/9),{x:0,y:116,w:300,h:169});
});

test('output type and extension', ()=>{
 assert.equal(cropOutputType('image/jpeg'),'image/jpeg');assert.equal(cropOutputType('image/JPG'),'image/jpeg');
 for(const t of ['image/png','image/webp','image/gif',''])assert.equal(cropOutputType(t),'image/png');
 assert.equal(extensionFor('image/jpeg'),'jpg');assert.equal(extensionFor('image/png'),'png');
});

test('replacing the file keeps the attachment row, refuses occlusion copies', ()=>{
 const doc={tables:{media:[{id:'m1',bulletId:'b',fileName:'old.png',mimeType:'image/png',displayWidth:60,credit:'photo.png'},{id:'m2',bulletId:'q',fileName:'old.png',mimeType:'image/png'}]},web:{occlusions:{q:{mediaId:'m2'}}}};
 const next=replaceMediaFile(doc,'m1',{fileName:'new.jpg',mimeType:'image/jpeg'});
 assert.deepEqual(next.tables.media[0],{id:'m1',bulletId:'b',fileName:'new.jpg',mimeType:'image/jpeg',displayWidth:60,credit:'photo.png'});
 assert.equal(next.tables.media[1].fileName,'old.png','the occlusion copy keeps the original file');
 assert.equal(doc.tables.media[0].fileName,'old.png','the original document is unchanged (undo)');
 assert.ok(isOcclusionCopy(doc,'m2'));assert.ok(!isOcclusionCopy(doc,'m1'));
 assert.throws(()=>replaceMediaFile(doc,'m2',{fileName:'x.png',mimeType:'image/png'}),/occlusion/);
 assert.throws(()=>replaceMediaFile(doc,'gone',{fileName:'x.png',mimeType:'image/png'}),/removed/);
});
