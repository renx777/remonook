import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const origin=process.env.YOUTUBE_COURSE_URL||'http://127.0.0.1:5383';
if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)&&origin!=='https://staging.remonook.com')
  throw Error('Use local or staging.');

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
  const page=await browser.newPage({ignoreHTTPSErrors:origin.startsWith('https:')});
  await page.route(origin+'/youtube-embed-test-parent',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Embed test</title>'}));
  await page.route('https://www.youtube.com/iframe_api',route=>route.fulfill({contentType:'application/javascript',body:`
    window.YT={Player:class {
      constructor(frame,{events}){this.events=events;this.state=-1;this.rate=1;this.time=12;queueMicrotask(()=>events.onReady({target:this}));}
      getPlayerState(){return this.state;}
      getPlaybackRate(){return this.rate;}
      getAvailablePlaybackRates(){return [1,1.5];}
      getCurrentTime(){return this.time;}
      getDuration(){return 60;}
      playVideo(){this.state=1;this.events.onStateChange();}
      pauseVideo(){this.state=2;this.events.onStateChange();}
      seekTo(time){this.time=time;this.events.onStateChange();}
      setPlaybackRate(rate){this.rate=rate;this.events.onPlaybackRateChange();}
    }};
    window.onYouTubeIframeAPIReady?.();
  `}));
  let referer,embed;
  await page.route('https://www.youtube-nocookie.com/embed/**',async route=>{
    embed=new URL(route.request().url());
    referer=await route.request().headerValue('referer');
    await route.fulfill({contentType:'text/html',body:'<!doctype html><title>YouTube test video</title>'});
  });
  await page.goto(origin+'/youtube-embed-test-parent');
  const result=await page.evaluate(async()=>{
    const instance=crypto.randomUUID(),frame=document.createElement('iframe');
    frame.sandbox='allow-scripts allow-same-origin';
    frame.src='/youtube-embed.html?video=aaaaaaaaaaa&start=12&instance='+instance;
    const states=[];
    await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Timed out waiting for the hosted player.')),10000);
      const send=(action,value)=>frame.contentWindow.postMessage({instance,action,value},location.origin);
      const receive=event=>{
        if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.instance!==instance||event.data.kind!=='state')return;
        states.push(event.data);
        if(states.length===1){send('play');send('seek',22);send('rate',1.5);}
        if(event.data.state===1&&event.data.time===22&&event.data.rate===1.5){
          clearTimeout(timeout);window.removeEventListener('message',receive);resolve();
        }
      };
      frame.addEventListener('load',()=>send('hello'),{once:true});
      window.addEventListener('message',receive);
      document.body.append(frame);
    });
    return states.at(-1);
  });
  assert.equal(referer,origin+'/');
  assert.equal(embed.pathname,'/embed/aaaaaaaaaaa');
  assert.equal(embed.searchParams.get('origin'),origin);
  assert.equal(embed.searchParams.get('start'),'12');
  assert.equal(embed.searchParams.get('playsinline'),'1');
  assert.deepEqual([result.state,result.time,result.rate],[1,22,1.5]);
  console.log('Hosted Apple player sent its site referrer and relayed play, seek and speed.');
}finally{
  await browser.close();
}
