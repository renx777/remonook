import {loadYoutubePlayer,type LessonPlayer} from './youtube-player';

// This hosted document gives WKWebView's embedded player the site's HTTPS
// referrer. It has no workspace data and accepts only playback commands.
const params=new URLSearchParams(location.search);
const video=params.get('video')||'',list=params.get('list')||'',instance=params.get('instance')||'';
const playerPath=/^[A-Za-z0-9_-]{11}$/.test(video)?video:/^[A-Za-z0-9_-]{10,64}$/.test(list)?'videoseries':'';
if(playerPath){
  const url=new URL('/embed/'+playerPath,'https://www.youtube-nocookie.com');
  if(playerPath==='videoseries')url.searchParams.set('list',list);
  const start=Number(params.get('start'));
  if(Number.isInteger(start)&&start>0&&start<86400)url.searchParams.set('start',String(start));
  if(params.get('autoplay')==='1')url.searchParams.set('autoplay','1');
  url.searchParams.set('playsinline','1');
  if(instance){
    url.searchParams.set('enablejsapi','1');
    url.searchParams.set('origin',location.origin);
  }
  const frame=document.createElement('iframe');
  frame.src=url.href;
  frame.title='YouTube video';
  frame.referrerPolicy='origin';
  frame.allow='autoplay; accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen';
  frame.allowFullscreen=true;
  document.body.append(frame);

  if(/^[a-f0-9-]{36}$/.test(instance)&&window.parent!==window){
    let parentOrigin:string|undefined,player:LessonPlayer|undefined,failed=false;
    const send=(message:Record<string,unknown>)=>{
      // WKWebView may serialize its custom-scheme parent as an opaque origin.
      // Only send to the parent that completed the instance handshake.
      if(parentOrigin!==undefined)window.parent.postMessage({instance,...message},parentOrigin===location.origin?parentOrigin:'*');
    };
    const report=()=>{
      if(failed){send({kind:'error'});return;}
      if(player)send({kind:'state',state:player.getPlayerState(),rate:player.getPlaybackRate()||1,
        rates:player.getAvailablePlaybackRates()||[],time:player.getCurrentTime()||0,duration:player.getDuration()||0});
    };
    window.addEventListener('message',event=>{
      if(event.source!==window.parent||event.data?.instance!==instance||
        ![location.origin,'tauri://localhost','null'].includes(event.origin))return;
      const {action,value}=event.data;
      if(action==='hello'){
        if(parentOrigin!==undefined&&parentOrigin!==event.origin)return;
        parentOrigin=event.origin;
        report();
        return;
      }
      if(event.origin!==parentOrigin||!player)return;
      if(action==='play')player.playVideo();
      if(action==='pause')player.pauseVideo();
      if(action==='seek'&&Number.isFinite(value)&&value>=0&&value<=player.getDuration())player.seekTo(value,true);
      if(action==='rate'&&player.getAvailablePlaybackRates().includes(value))player.setPlaybackRate(value);
    });
    // Parent ping occurs on iframe load. Send state on readiness and keep the
    // current position fresh while playing for the external skip buttons.
    const fail=()=>{failed=true;report();};
    void loadYoutubePlayer().then(api=>new api.Player(frame,{events:{
      onReady:({target})=>{player=target;report();},
      onStateChange:report,onPlaybackRateChange:report,onError:fail,
    }})).catch(fail);
    setInterval(()=>{if(player?.getPlayerState()===1)report();},300);
  }
}else{
  document.body.textContent='This YouTube link is unavailable.';
}
