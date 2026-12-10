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
      import {setNoteTrait} from './src/traits-block.mjs';
      globalThis.fixture={data,bullet,importPlaylist,setNoteTrait};`,
    resolveDir:process.cwd(),
  },
  bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{}'},logLevel:'silent',
})).outputFiles[0].text;

async function expectBottom(region,locator){
 const deadline=Date.now()+10000;
 while(Date.now()<deadline){
  await region.evaluate(el=>el.scrollTop=el.scrollHeight);
  if(await locator.count())return;
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 await locator.waitFor({timeout:1000});
}

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try {
 for(const mobile of [false,true]){
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({body:'',status:200}));
  await page.addInitScript(()=>{
    globalThis.lessonCalls=[];
    globalThis.YT={Player:class {
      constructor(frame,{events}){
        this.events=events;this.time=60;this.rate=1;this.state=-1;
        queueMicrotask(()=>events.onReady({target:this}));
      }
      getPlayerState(){return this.state;}
      getPlaybackRate(){return this.rate;}
      getAvailablePlaybackRates(){return [.5,1,1.5,2];}
      getCurrentTime(){return this.time;}
      getDuration(){return 780;}
      seekTo(time){this.time=time;globalThis.lessonCalls.push(['seek',time]);}
      playVideo(){this.state=1;globalThis.lessonCalls.push(['play']);this.events.onStateChange({target:this});}
      pauseVideo(){this.state=2;globalThis.lessonCalls.push(['pause']);this.events.onStateChange({target:this});}
      setPlaybackRate(rate){this.rate=rate;globalThis.lessonCalls.push(['rate',rate]);this.events.onPlaybackRateChange({target:this});}
      destroy(){}
    }};
  });
  if(!mobile)await page.addInitScript(()=>{
    let handle='';
    globalThis.shareRequests=0;globalThis.sharingStops=0;
    const devices=navigator.mediaDevices;
    Object.defineProperty(devices,'setCaptureHandleConfig',{value:config=>{handle=config.handle;}});
    Object.defineProperty(devices,'getDisplayMedia',{value:async()=>{
      globalThis.shareRequests++;
      const canvas=document.createElement('canvas');canvas.width=innerWidth;canvas.height=innerHeight;
      const ctx=canvas.getContext('2d');ctx.fillStyle='blue';ctx.fillRect(0,0,canvas.width,canvas.height);
      const stream=canvas.captureStream(30),track=stream.getVideoTracks()[0];
      track.getCaptureHandle=()=>({handle});
      const timer=setInterval(()=>ctx.fillRect(0,0,canvas.width,canvas.height),33);
      const stop=track.stop.bind(track);track.stop=()=>{globalThis.sharingStops++;clearInterval(timer);stop();};
      return stream;
    }});
  });
  if(mobile)await page.addInitScript(()=>{
    const devices=navigator.mediaDevices;
    if(devices)Object.defineProperty(devices,'getDisplayMedia',{value:undefined});
  });
  await page.goto(url+'/#app');
  await page.locator('.outline-scroll').waitFor();
  await page.evaluate(fixture);
  await page.evaluate(async()=>{
   const {data,bullet,importPlaylist,setNoteTrait}=globalThis.fixture;
   const title='100 Days of Machine Learning with Fundamentals, Practical Examples, and Exercises';
   let doc=data.withNodes(data.empty(),[
    bullet('spacer',{position:-1}),bullet('course',{text:title}),
    bullet('movies',{text:'Movies #views #MovieSearch',position:1}),
    bullet('movie',{parentId:'movies',text:'Arrival'}),
   ]);
   doc.web.starredNodes=['movies'];
   doc=setNoteTrait(doc,'movie','Cover','https://example.com/primary.jpg');
   doc=setNoteTrait(doc,'movie','Cover (OMDb)','https://example.com/alternate.jpg');
   doc=importPlaylist(doc,'course',{id:'PLR0course001',title,channel:'CampusX',items:[
    {id:'aaaaaaaaaaa',title:'Introduction to machine learning',durationSeconds:1200},
    {id:'bbbbbbbbbbb',title:'Types of machine learning',durationSeconds:780},
   ]});
   // Storage order can differ from the outline order.
   doc={...doc,tables:{...doc.tables,bullets:[...doc.tables.bullets].reverse()}};
   await data.save(await data.load(),doc,'isolated course fixture');
  });
  await page.reload();
  await page.locator('[data-node-id=course]').waitFor();
  assert.equal(await page.locator('[data-node-id=spacer]').count(),0);
  if(mobile)await page.getByRole('button',{name:'Open navigation'}).click();
  const sidebar=mobile?page.getByRole('dialog',{name:'Navigation'}).locator('.outline-sidebar'):page.locator('.outline-sidebar').first();
  await sidebar.getByRole('button',{name:'Movies',exact:true}).click();
  await page.locator('.poster-cover-stack').waitFor();
  if(!mobile)await page.locator('.poster-cover-stack').hover();
  await page.getByRole('button',{name:'Next cover for Arrival'}).click();
  await page.getByText('OMDb · 2/2',{exact:true}).waitFor();
  await page.locator('.breadcrumbs').getByRole('button',{name:'Notes',exact:true}).click();
  await page.locator('[data-node-id=course]').waitFor();
  assert.equal(await page.locator('[data-node-id=spacer]').count(),0);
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
  await page.locator('.youtube-video-grid').waitFor();
  const ratio=await page.locator('.youtube-thumb').first().evaluate(el=>el.clientWidth/el.clientHeight);
  assert.ok(Math.abs(ratio-16/9)<0.05);
  await page.getByRole('button',{name:'Continue learning'}).click();
  const player=page.locator('iframe[src*="youtube-nocookie.com"]');
  await player.waitFor();
  await page.getByRole('button',{name:'Hide video'}).click();
  await player.waitFor({state:'detached'});
  await page.getByRole('button',{name:'Show video'}).click();
  await player.waitFor();
  assert.match(await player.getAttribute('src'),/bbbbbbbbbbb/);
  const separator=page.getByRole('separator',{name:'Resize video pane'});
  const notesRegion=page.getByRole('region',{name:'Notes'});
  if(!mobile){
   await separator.focus();
   await separator.press('ArrowRight');
   assert.equal(await separator.getAttribute('aria-valuenow'),'47');
   const video=await player.boundingBox(),notes=await notesRegion.boundingBox();
   assert.ok(video&&notes&&video.x<notes.x,'player is to the left of the notes');
  }else{
   const video=await player.boundingBox(),notes=await notesRegion.boundingBox();
   assert.ok(video&&notes&&video.y<notes.y,'player is above the notes on phones');
  }
  const playback=page.getByRole('group',{name:'Lesson playback'});
  const dock=await playback.boundingBox(),notes=await notesRegion.boundingBox();
  assert.ok(dock&&notes&&dock.y>=notes.y+notes.height-1,'controls sit below the notes viewport');
  if(!mobile)assert.ok(dock.x>=notes.x,'controls sit on the notes side');
  if(mobile)await playback.getByRole('button',{name:'Attach screenshot from device',exact:true}).waitFor();
  await playback.getByRole('button',{name:'Play',exact:true}).click();
  await playback.getByRole('button',{name:'Back 10 seconds'}).click();
  await page.getByLabel('Playback speed').selectOption('1.5');
  await playback.getByRole('button',{name:'Pause',exact:true}).click();
  if(!mobile)await page.getByRole('button',{name:'Screenshot',exact:true}).click();
  else await page.getByLabel('Choose screenshot').setInputFiles({
   name:'Example frame.png',mimeType:'image/png',
   buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64'),
  });
  await page.getByText('Screenshot added to notes.',{exact:true}).waitFor();
  await notesRegion.getByText('Video screenshot',{exact:true}).first().waitFor();
  await notesRegion.getByRole('button',{name:'Add bullet',exact:true}).click();
  await notesRegion.locator('.tiptap').fill('Review the next example');
  if(!mobile){
   await notesRegion.locator('.tiptap').press('Alt+Shift+ArrowRight');
   await notesRegion.locator('.tiptap').press('Alt+Shift+ArrowUp');
   const calls=await page.evaluate(()=>globalThis.lessonCalls);
   assert.deepEqual(calls,[
    ['play'],['seek',50],['rate',1.5],['pause'],
    ['seek',45.125],['play'],['pause'],['seek',50],
    ['seek',60],['rate',2],
   ]);
  }
  await notesRegion.locator('.tiptap').press('Escape');
  await notesRegion.getByText('Review the next example',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Traits',exact:true}).click();
  await page.getByText('Status: To watch',{exact:true}).first().waitFor();
  if(!mobile){
   const capture=playback.getByRole('button',{name:'Screenshot',exact:true});
   await capture.click();
   await page.getByText('Screenshot added to notes.',{exact:true}).waitFor();
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('.text-button')).filter(el=>el.textContent?.trim()==='Video screenshot').length===2);
   assert.deepEqual(await page.evaluate(()=>[globalThis.shareRequests,globalThis.sharingStops]),[1,0]);
   await playback.getByRole('button',{name:'Stop tab sharing'}).click();
   await page.getByText('Tab sharing stopped.',{exact:true}).waitFor();
   assert.deepEqual(await page.evaluate(()=>[globalThis.shareRequests,globalThis.sharingStops]),[1,1]);
   await capture.click();
   await page.getByText('Screenshot added to notes.',{exact:true}).waitFor();
   assert.deepEqual(await page.evaluate(()=>[globalThis.shareRequests,globalThis.sharingStops]),[2,1]);
   await page.getByRole('button',{name:'Hide video'}).click();
   await player.waitFor({state:'detached'});
   assert.deepEqual(await page.evaluate(()=>[globalThis.shareRequests,globalThis.sharingStops]),[2,2]);
  }
  if(!mobile){
   await page.locator('.sidebar-footer').getByRole('button',{name:'Settings',exact:true}).click();
   const settings=page.getByRole('dialog',{name:'Settings'});
   await settings.getByRole('button',{name:'Appearance',exact:true}).click();
   await settings.locator('input[value="Classic Dark"]').check();
   await page.locator('.app[data-theme="Classic Dark"]').waitFor();
   assert.equal(await page.locator('.app').evaluate(el=>getComputedStyle(el).getPropertyValue('--bg').trim()),'#141414');
   const accent = () => page.locator('.app').evaluate(el=>getComputedStyle(el).getPropertyValue('--accent').trim());
   assert.equal(await accent(),'#d2d2d2');
   await settings.getByText('Violet',{exact:true}).click();
   assert.equal(await accent(),'#b9a4ed');
   await settings.locator('input[value="Classic Light"]').check();
   await page.locator('.app[data-theme="Classic Light"]').waitFor();
   assert.equal(await page.locator('.app').evaluate(el=>getComputedStyle(el).getPropertyValue('--bg').trim()),'#fffefc');
   assert.equal(await accent(),'#6250a4');
   await settings.getByText('Theme default',{exact:true}).click();
   assert.equal(await accent(),'#2b6a8a');
  }
  if(!mobile)await page.keyboard.press('Escape');
  const playlist=page.getByRole('navigation',{name:'Playlist lessons'});
  const previous=playlist.getByRole('button',{name:'Previous lesson'});
  const next=playlist.getByRole('button',{name:'Next lesson'});
  assert.ok(await next.isDisabled());
  assert.equal(await previous.textContent(),'');
  assert.equal(await next.textContent(),'');
  assert.ok(await playlist.evaluate(el=>el.parentElement.classList.contains('youtube-lesson-actions')));
  if(mobile){
   for(const button of [previous,next]){
    const box=await button.boundingBox();
    assert.ok(box.width>=44&&box.height>=44);
   }
  }
  await previous.click();
  await page.locator('iframe[src*="/embed/aaaaaaaaaaa"]').waitFor();
  await playlist.getByText('1 of 2',{exact:true}).waitFor();
  assert.ok(await playlist.getByRole('button',{name:'Previous lesson'}).isDisabled());
  await playlist.getByRole('button',{name:'Next lesson'}).click();
  await page.locator('iframe[src*="/embed/bbbbbbbbbbb"]').waitFor();
  await playlist.getByText('2 of 2',{exact:true}).waitFor();
  await notesRegion.evaluate(el=>el.scrollTop=el.scrollHeight);
  await page.getByText('Review the next example',{exact:true}).waitFor();
  if(!mobile){
   await page.getByRole('button',{name:'Hide video'}).click();
   await page.evaluate(()=>{
    globalThis.nativeFrameCount=0;
    Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'});
    globalThis.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async command=>{
     if(command==='plugin:event|listen')return 1;
     if(command!=='lesson_capture')throw Error('No test handler for '+command);
     globalThis.nativeFrameCount++;
     const image=document.createElement('canvas');
     image.width=innerWidth;image.height=innerHeight;
     const ctx=image.getContext('2d');
     ctx.fillStyle='#161616';ctx.fillRect(0,0,image.width,image.height);
     if(globalThis.nativeFrameCount===1){
      const {left,top,width,height}=document.querySelector('.youtube-lesson-frame iframe').getBoundingClientRect();
      ctx.fillStyle='#3b96dc';ctx.fillRect(left,top,width,height);
      ctx.fillStyle='#13325c';ctx.fillRect(left+width/2,top,width/2,height);
     }
     return await (await new Promise(resolve=>image.toBlob(resolve,'image/jpeg'))).arrayBuffer();
    }};
   });
   await page.getByRole('button',{name:'Show video'}).click();
   await playback.getByRole('button',{name:'Play',exact:true}).click();
   const capture=playback.getByRole('button',{name:'Screenshot',exact:true});
   await capture.click();
   await page.waitForFunction(()=>globalThis.nativeFrameCount===1);
   const timestamp=notesRegion.getByRole('link',{name:'Jump to 1:00 in the video',exact:true});
   await expectBottom(notesRegion,timestamp).catch(async error=>{
    console.error('Native capture status',await page.locator('.youtube-dock-status').allTextContents());
    console.error('Native capture state',page.url(),(await page.locator('body').textContent()).slice(-1200),errors);
    throw error;
   });
   const screenshot=timestamp.locator('xpath=ancestor::figure').locator('img').first();
   await screenshot.scrollIntoViewIfNeeded();
   assert.ok(await screenshot.evaluate(async el=>{
    await el.decode();
    return el.naturalWidth>100&&Math.abs(el.naturalWidth/el.naturalHeight-16/9)<.04;
   }));
   await playback.getByRole('button',{name:'Forward 10 seconds'}).click();
   await timestamp.click();
   assert.deepEqual((await page.evaluate(()=>globalThis.lessonCalls)).at(-1),['seek',60]);
   await capture.click();
   await page.getByRole('alert').getByText('This device returned a blank video frame.').waitFor();
   await playback.getByRole('button',{name:'Add timestamp'}).click();
   await page.getByText('Timestamp added to notes.',{exact:true}).waitFor();
   await notesRegion.evaluate(el=>el.scrollTop=el.scrollHeight);
   await notesRegion.getByText('Video timestamp · 1:00',{exact:true}).waitFor();
   await notesRegion.getByRole('link',{name:'Jump to video time',exact:true}).click();
   assert.deepEqual(await page.evaluate(()=>[globalThis.nativeFrameCount,globalThis.shareRequests]),[2,2]);
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(mobile?'Mobile course flow passed':'Desktop course flow passed');
 }
} finally {await browser.close();}
