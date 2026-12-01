// Installs the YouTube transport: GET requests to the sync server's /youtube routes with the
// signed-in user's token. The YouTube key stays on the server (docs/YOUTUBE.md).
import {CLOUD_API,CLOUD_ENABLED} from './cloud-config';
import {auth} from './auth-service';
import {setYoutubeTransport,clearYoutubeCache} from './youtube.mjs';

let lastUid='';
setYoutubeTransport(async(path:string,signal?:AbortSignal)=>{
  const user=auth?.currentUser;
  if(!CLOUD_ENABLED||!user)throw Error('Sign in to RemoNook cloud to use YouTube.');
  if(user.uid!==lastUid){clearYoutubeCache();lastUid=user.uid;}
  let response:Response;
  try{response=await fetch(CLOUD_API+path,{headers:{Authorization:'Bearer '+await user.getIdToken()},cache:'no-store',signal});}
  catch(e:any){if(e?.name==='AbortError')throw e;throw Error('Could not reach RemoNook cloud. Check your connection.');}
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(body.error||'YouTube details are unavailable right now.');
  return body;
},()=>CLOUD_ENABLED&&!!auth?.currentUser);
