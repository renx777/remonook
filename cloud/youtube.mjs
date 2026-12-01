// YouTube details for signed-in accounts, through the sync server so the API key never reaches a device.
// The key is the Worker secret YOUTUBE_API_KEY (staging: set in Cloudflare, never in config or code).
//
// Quota: one key has 10,000 units a day, shared by every account. videos/playlists/playlistItems cost
// 1 unit a call; search costs 100. So every answer is cached in R2 (Cache API does not work on
// workers.dev), searches have a per-account daily allowance, and when Google reports the daily quota
// is used up the server stops calling it for an hour.
const API='https://www.googleapis.com/youtube/v3/';
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
export const VIDEO_ID=/^[A-Za-z0-9_-]{11}$/, PLAYLIST_ID=/^[A-Za-z0-9_-]{10,64}$/;
const HOUR=3600e3, TTL={videos:24*HOUR,playlist:HOUR,search:6*HOUR};
export const SEARCH_DAILY=25, PLAYLIST_LIMIT=500;
const CACHE='youtube-cache/', QUOTA_FLAG=CACHE+'quota-exhausted';

const s=v=>typeof v==='string'?v.trim():'';
/** ISO 8601 duration ("PT1H2M15S", "P1DT2H") in seconds; 0 when absent or live. */
export function isoSeconds(v){const m=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(s(v));return m?((+m[1]||0)*86400+(+m[2]||0)*3600+(+m[3]||0)*60+(+m[4]||0)):0;}
const thumb=t=>s(t?.maxres?.url||t?.standard?.url||t?.high?.url||t?.medium?.url||t?.default?.url);
export function videoRecord(v){const sn=v?.snippet||{};return {id:s(v?.id),title:s(sn.title),channel:s(sn.channelTitle),channelId:s(sn.channelId),published:s(sn.publishedAt).slice(0,10),
 durationSeconds:isoSeconds(v?.contentDetails?.duration),thumbnail:thumb(sn.thumbnails),description:s(sn.description).slice(0,5000),live:s(sn.liveBroadcastContent)==='live'||s(sn.liveBroadcastContent)==='upcoming'};}

async function sha(text){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function cached(env,key,ttl,load,now){
 const path=CACHE+await sha(key),hit=env.FILES&&await env.FILES.get(path);
 if(hit){try{const v=JSON.parse(await hit.text());if(v.expires>now)return v.value;}catch{}}
 const value=await load();
 if(env.FILES)await env.FILES.put(path,JSON.stringify({expires:now+ttl,value}),{httpMetadata:{contentType:'application/json'}}).catch(()=>{});
 return value;
}
/** One upstream call. Google's errors become messages a person can act on; the key is never echoed. */
async function upstream(env,endpoint,params,deps,now){
 const flag=env.FILES&&await env.FILES.get(QUOTA_FLAG);
 if(flag){const until=Number(await flag.text());if(until>now)fail('YouTube’s daily limit for RemoNook is used up. Try again later.',429);}
 const u=new URL(API+endpoint);for(const [k,v]of Object.entries(params))if(v!==''&&v!=null)u.searchParams.set(k,String(v));u.searchParams.set('key',env.YOUTUBE_API_KEY);
 let r;try{r=await (deps.fetch||fetch)(u,{headers:{accept:'application/json'}});}catch{fail('Could not reach YouTube. Try again.',502);}
 const body=await r.json().catch(()=>({}));if(r.ok)return body;
 const reason=body?.error?.errors?.[0]?.reason||'';
 if(/quotaExceeded|dailyLimitExceeded|rateLimitExceeded/.test(reason)){if(env.FILES)await env.FILES.put(QUOTA_FLAG,String(now+HOUR)).catch(()=>{});fail('YouTube’s daily limit for RemoNook is used up. Try again later.',429);}
 if(r.status===400&&/keyInvalid|badRequest/.test(reason)&&/key/i.test(body?.error?.message||''))fail('YouTube refused the server’s key.',503);
 if(r.status===403)fail('YouTube refused this request.',503);
 if(r.status===404)fail('Not found on YouTube.',404);
 fail('YouTube request failed.',502);
}
async function videos(env,ids,deps,now){
 const out=new Map();if(!ids.length)return out;
 const value=await cached(env,'videos:'+ids.slice().sort().join(','),TTL.videos,async()=>{const d=await upstream(env,'videos',{part:'snippet,contentDetails',id:ids.join(','),maxResults:50},deps,now);return (d.items||[]).map(videoRecord);},now);
 for(const v of value)out.set(v.id,v);return out;
}
async function playlist(env,id,deps,now){
 return cached(env,'playlist:'+id,TTL.playlist,async()=>{
  const p=(await upstream(env,'playlists',{part:'snippet,contentDetails',id},deps,now)).items?.[0];if(!p)fail('That playlist was not found or is private.',404);
  const items=[];let page='';
  do{const d=await upstream(env,'playlistItems',{part:'snippet,contentDetails',playlistId:id,maxResults:50,pageToken:page},deps,now);
   for(const it of d.items||[]){const vid=s(it.contentDetails?.videoId);if(VIDEO_ID.test(vid)&&!/^(Private|Deleted) video$/.test(s(it.snippet?.title)))items.push({id:vid,title:s(it.snippet?.title),position:items.length});}
   page=s(d.nextPageToken);}while(page&&items.length<PLAYLIST_LIMIT);
  items.length=Math.min(items.length,PLAYLIST_LIMIT);
  // Durations need the videos endpoint (1 unit per 50 videos).
  for(let i=0;i<items.length;i+=50){const got=await videos(env,items.slice(i,i+50).map(x=>x.id),deps,now);for(const x of items.slice(i,i+50)){const v=got.get(x.id);if(v){x.durationSeconds=v.durationSeconds;x.channel=v.channel;x.published=v.published;x.thumbnail=v.thumbnail;}}}
  const sn=p.snippet||{};return {id,title:s(sn.title),channel:s(sn.channelTitle),description:s(sn.description).slice(0,2000),thumbnail:thumb(sn.thumbnails),count:Number(p.contentDetails?.itemCount)||items.length,items};
 },now);
}
async function searchAllowed(env,uid,now){
 if(!env.FILES)return;const day=new Date(now).toISOString().slice(0,10),path=`youtube-usage/${day}/${uid}`;
 const obj=await env.FILES.get(path),used=obj?Number(await obj.text())||0:0;
 if(used>=SEARCH_DAILY)fail(`You have used today’s ${SEARCH_DAILY} YouTube searches. Paste a video or playlist link instead, or try tomorrow.`,429);
 await env.FILES.put(path,String(used+1)).catch(()=>{});
}
async function search(env,uid,q,type,deps,now){
 const key='search:'+type+':'+q.toLocaleLowerCase();
 const path=CACHE+await sha(key),hit=env.FILES&&await env.FILES.get(path);
 if(hit){try{const v=JSON.parse(await hit.text());if(v.expires>now)return v.value;}catch{}}
 await searchAllowed(env,uid,now);
 return cached(env,key,TTL.search,async()=>{const d=await upstream(env,'search',{part:'snippet',type,q,maxResults:10,safeSearch:'moderate'},deps,now);
  return (d.items||[]).map(it=>{const sn=it.snippet||{};return {id:s(type==='playlist'?it.id?.playlistId:it.id?.videoId),kind:type,title:s(sn.title),channel:s(sn.channelTitle),published:s(sn.publishedAt).slice(0,10),thumbnail:thumb(sn.thumbnails)};}).filter(x=>x.id);},now);
}

export async function youtubeRoute(request,env,uid,deps={},now=Date.now()){
 const url=new URL(request.url);
 if(request.method!=='GET')fail('Method not allowed.',405);
 if(!env.YOUTUBE_API_KEY)fail('YouTube is not set up on this server.',503);
 if(url.pathname==='/youtube/videos'){
  const ids=[...new Set(String(url.searchParams.get('ids')||'').split(',').map(x=>x.trim()).filter(Boolean))];
  if(!ids.length||ids.length>50||!ids.every(x=>VIDEO_ID.test(x)))fail('Give 1 to 50 YouTube video ids.');
  const got=await videos(env,ids,deps,now);return json({videos:ids.map(id=>got.get(id)).filter(Boolean)});
 }
 if(url.pathname==='/youtube/playlist'){const id=String(url.searchParams.get('id')||'');if(!PLAYLIST_ID.test(id))fail('Not a YouTube playlist id.');return json({playlist:await playlist(env,id,deps,now)});}
 if(url.pathname==='/youtube/search'){
  const q=String(url.searchParams.get('q')||'').trim(),type=url.searchParams.get('type')==='playlist'?'playlist':'video';
  if(!q||q.length>200)fail('Search with 1 to 200 characters.');return json({results:await search(env,uid,q,type,deps,now)});
 }
 fail('Not found.',404);
}
