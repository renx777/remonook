import {APP_ENV} from './cloud-config';
import {desktopSignInSite,isApp} from './desktop';
import type {LessonPlayer,PlayerHandlers} from './youtube-player';

export function appleYoutubeFrame(embed:string,interactive=false){
  if(!isApp()||location.protocol!=='tauri:'||!['staging','production'].includes(APP_ENV))return null;
  const youtube=new URL(embed);
  const path=youtube.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11}|videoseries)$/);
  if(youtube.origin!=='https://www.youtube-nocookie.com'||!path)return null;
  const url=new URL('/youtube-embed.html',desktopSignInSite(APP_ENV));
  if(path[1]==='videoseries')url.searchParams.set('list',youtube.searchParams.get('list')||'');
  else url.searchParams.set('video',path[1]);
  for(const name of ['start','autoplay']){
    const value=youtube.searchParams.get(name);
    if(value)url.searchParams.set(name,value);
  }
  if(interactive)url.searchParams.set('instance',crypto.randomUUID());
  return url;
}

export function connectAppleYoutubeFrame(frame:HTMLIFrameElement,url:URL,events:PlayerHandlers):LessonPlayer{
  const instance=url.searchParams.get('instance');
  let ready=false,state=-1,rate=1,rates=[1],time=0,duration=0;
  const send=(action:string,value?:number)=>frame.contentWindow?.postMessage({instance,action,value},url.origin);
  const hello=()=>send('hello');
  const player:LessonPlayer={
    destroy(){
      window.removeEventListener('message',receive);
      frame.removeEventListener('load',hello);
      frame.remove();
    },
    getPlayerState:()=>state,getPlaybackRate:()=>rate,getAvailablePlaybackRates:()=>rates,
    getCurrentTime:()=>time,getDuration:()=>duration,
    playVideo:()=>send('play'),pauseVideo:()=>send('pause'),
    seekTo:seconds=>send('seek',seconds),setPlaybackRate:value=>send('rate',value),
  };
  function receive(event:MessageEvent){
    const data=event.data;
    if(event.source!==frame.contentWindow||event.origin!==url.origin||data?.instance!==instance)return;
    if(data.kind==='error'){events.onError();return;}
    if(data.kind!=='state')return;
    if(![data.state,data.rate,data.time,data.duration].every(Number.isFinite)||!Array.isArray(data.rates)||!data.rates.every(Number.isFinite))return;
    const changedState=state!==data.state,changedRate=rate!==data.rate||String(rates)!==String(data.rates);
    ({state,rate,rates,time,duration}=data);
    if(!ready){ready=true;events.onReady({target:player});}
    else if(changedState||changedRate)events.onStateChange({target:player});
  }
  window.addEventListener('message',receive);
  frame.addEventListener('load',hello);
  // The listener also covers frames that loaded before the connection was installed.
  hello();
  return player;
}
