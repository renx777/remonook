// YouTube in RemoNook: links, video details as Traits, chapters, and the client for the sync
// server's /youtube routes (the server holds the API key; see docs/YOUTUBE.md).
//
// A video is an ordinary bullet. Its details are Traits from the `video` recipe, so #views collections
// sort, filter, group and total them like any other item:
//   Cover (thumbnail) · Channel · Minutes (a number) · Length (1:02:15) · Published (YYYY-MM-DD) · Status · YouTube (link)

const VIDEO=/^[A-Za-z0-9_-]{11}$/, LIST=/^[A-Za-z0-9_-]{10,64}$/;
/** {video, list, start} from a YouTube link or a bare 11-character video id; null when it is neither. */
export function youtubeRef(text){
 const t=String(text||'').trim();if(VIDEO.test(t))return {video:t,list:'',start:0};
 let u;try{u=new URL(/^https?:\/\//i.test(t)?t:'https://'+t);}catch{return null;}
 const host=u.hostname.replace(/^(www|m|music)\./,'');if(!['youtube.com','youtu.be','youtube-nocookie.com'].includes(host))return null;
 const path=u.pathname.split('/').filter(Boolean);
 let video=host==='youtu.be'?path[0]||'':u.searchParams.get('v')||(['embed','shorts','live','v'].includes(path[0])?path[1]||'':'');
 if(video==='videoseries')video='';
 const list=u.searchParams.get('list')||'',t2=u.searchParams.get('t')||u.searchParams.get('start')||'';
 const start=/^\d+$/.test(t2)?+t2:(()=>{const m=/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t2);return m?(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0):0;})();
 const ok={video:VIDEO.test(video)?video:'',list:LIST.test(list)?list:'',start};
 return ok.video||ok.list?ok:null;
}
export const videoLink=(id,start=0)=>'https://www.youtube.com/watch?v='+id+(start?'&t='+start+'s':'');
export const playlistLink=id=>'https://www.youtube.com/playlist?list='+id;

/** 3735 → "1:02:15"; 750 → "12:30"; 0 → "". */
export function formatLength(seconds){const n=Math.max(0,Math.floor(Number(seconds)||0));if(!n)return '';const h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(s).padStart(2,'0');}
/** Minutes to one decimal, as plain number text so collections can sort, filter and total it. */
export const formatMinutes=seconds=>{const n=Number(seconds)||0;return n?String(Math.round(n/6)/10):'';};

/**
 * Chapters from a video description, following YouTube's own rule: timestamps at the start of lines,
 * the first at 0:00, at least three, in increasing order. Returns [] otherwise.
 */
export function chaptersFrom(description){
 const out=[];
 for(const line of String(description||'').split(/\r?\n/)){
  const m=/^\s*[([]?((?:\d{1,2}:)?\d{1,2}:\d{2})[)\]]?\s*(?:[-–—:|·]\s*)?(.+?)\s*$/.exec(line);if(!m)continue;
  const parts=m[1].split(':').map(Number),secs=parts.reduce((a,b)=>a*60+b,0),title=m[2].replace(/^[-–—:|·]\s*/,'').trim();
  if(!title)continue;out.push({start:secs,stamp:m[1],title:title.slice(0,200)});
 }
 if(out.length<3||out[0].start!==0)return [];
 for(let i=1;i<out.length;i++)if(out[i].start<=out[i-1].start)return [];
 return out.slice(0,200);
}

/** A server video (cloud/youtube.mjs videoRecord) as a lookup record: the props the `video` fields read. */
export function videoRecordToLookup(v){
 return {id:v.id,title:v.title||'Untitled video',year:String(v.published||'').slice(0,4),poster:v.thumbnail||(v.id?`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`:''),
  subtitle:[v.channel,formatLength(v.durationSeconds)].filter(Boolean).join(' · '),channel:v.channel||'',minutes:formatMinutes(v.durationSeconds),
  length:formatLength(v.durationSeconds),published:v.published||'',status:'To watch',url:v.id?videoLink(v.id):'',description:v.description||'',popularity:0};
}

// ── Transport: the app installs one that calls the sync server with the signed-in user's token ──
let transport=null;
/** @param {any} fn @param {(() => boolean) | null} [available] */
export function setYoutubeTransport(fn,available=null){transport=fn;transport&&(transport.available=available);}
/** True when YouTube details can be asked for now (signed in to RemoNook cloud). */
export const youtubeReady=()=>!!transport&&(typeof transport.available==='function'?transport.available():true);
/** GET /youtube/<path> on the sync server. Throws a readable error when signed out or unavailable. */
export async function youtubeGet(path,signal){
 if(!transport)throw Error('Sign in to RemoNook cloud to use YouTube.');
 return transport(path,signal);
}
// Videos asked for within a short window share one request (up to 50 ids), and answers are kept.
const known=new Map(),waiting=new Map();let timer=null;
export function youtubeVideo(id){
 if(!VIDEO.test(String(id)))return Promise.reject(Error('Not a YouTube video id.'));
 if(known.has(id))return Promise.resolve(known.get(id));
 if(waiting.has(id))return waiting.get(id).promise;
 let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});waiting.set(id,{promise,resolve,reject});
 if(!timer)timer=setTimeout(flush,40);return promise;
}
async function flush(){
 timer=null;const batch=[...waiting.entries()].slice(0,50);for(const [id] of batch)waiting.delete(id);if(waiting.size)timer=setTimeout(flush,40);
 try{const d=await youtubeGet('/youtube/videos?ids='+batch.map(([id])=>id).join(','));const got=new Map((d.videos||[]).map(v=>[v.id,v]));
  for(const [id,w] of batch){const v=got.get(id);if(v){known.set(id,v);w.resolve(v);}else w.reject(Error('That video is private, removed or unavailable.'));}}
 catch(e){for(const [,w] of batch)w.reject(e);}
}
export function clearYoutubeCache(){known.clear();}
