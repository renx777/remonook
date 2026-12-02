// Isolated guest fixtures exercise already-imported YouTube collections without using API quota.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from '@playwright/test';

const url=process.env.YOUTUBE_COURSE_URL||'http://127.0.0.1:5371';
if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Use local or staging.');
const fixture=(await build({
  stdin:{
    contents:`import * as data from './src/data.ts';
      import {bullet} from './src/domain.mjs';
      import {importPlaylist} from './src/lookup-sources.mjs';
      globalThis.fixture={data,bullet,importPlaylist};`,
    resolveDir:process.cwd(),
  },
  bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{}'},logLevel:'silent',
})).outputFiles[0].text;

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try {
 for(const mobile of [false,true]){
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({body:'',status:200}));
  await page.goto(url+'/#app');
  await page.locator('.outline-scroll').waitFor();
  await page.evaluate(fixture);
  await page.evaluate(async()=>{
   const {data,bullet,importPlaylist}=globalThis.fixture;
   const title='100 Days of Machine Learning with Fundamentals, Practical Examples, and Exercises';
   let doc=data.withNodes(data.empty(),[bullet('course',{text:title})]);
   doc=importPlaylist(doc,'course',{id:'PLR0course001',title,channel:'CampusX',items:[
    {id:'aaaaaaaaaaa',title:'Introduction to machine learning',durationSeconds:1200},
    {id:'bbbbbbbbbbb',title:'Types of machine learning',durationSeconds:780},
   ]});
   // Storage order can differ from the outline order.
   doc={...doc,tables:{...doc.tables,bullets:[...doc.tables.bullets].reverse()}};
   await data.save(await data.load(),doc,'isolated course fixture');
  });
  await page.reload();
  await page.locator('[data-node-id=course]').getByRole('button',{name:'Zoom into bullet',exact:true}).click();
  const title=page.locator('.wrap-title .live-title-display');
  await title.waitFor();
  assert.match(await title.textContent(),/Practical Examples, and Exercises/);
  assert.ok(await title.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  const lessons=page.locator('.youtube-video-card');
  assert.match(await lessons.first().textContent(),/Introduction to machine learning/);
  assert.match(await lessons.last().textContent(),/Types of machine learning/);
  await lessons.first().getByRole('button',{name:'Mark watched'}).click();
  await page.getByText('1 of 2 watched',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Grid view',exact:true}).click();
  await page.locator('.youtube-video-grid').waitFor();
  const ratio=await page.locator('.youtube-thumb').first().evaluate(el=>el.clientWidth/el.clientHeight);
  assert.ok(Math.abs(ratio-16/9)<0.05);
  await page.getByRole('button',{name:'Continue learning'}).click();
  const watch=page.getByRole('button',{name:'Watch & take notes'});
  await watch.waitFor();
  const player=page.locator('iframe[src*="youtube-nocookie.com"]');
  assert.equal(await player.count(),0);
  await watch.click();
  await player.waitFor();
  assert.match(await player.getAttribute('src'),/bbbbbbbbbbb/);
  await page.getByRole('button',{name:'Traits',exact:true}).click();
  await page.getByText('Status: To watch',{exact:true}).first().waitFor();
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(mobile?'Mobile course flow passed':'Desktop course flow passed');
 }
} finally {await browser.close();}
