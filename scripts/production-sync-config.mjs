// Production counterpart of staging-sync-config.mjs, used by the gated "sync-production" CI job.
//   prepare: read the live remo-sync bindings, variables (as a digest), secret names, crons and
//            health; refuse to continue if they differ from cloud/config.json; write the ignored
//            deploy config cloud/config.production.local.json (keep_vars, live crons and limits).
//   verify:  after deploying, require identical bindings, variables, secret names and crons,
//            unchanged capabilities, and the new server capabilities in /health.
// Nothing here creates, replaces or deletes a resource. See docs/ENVIRONMENTS.md, "Production release".
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const account='e9a5c70b0fbe2e2d493fc21de0bbb40f',worker='remo-sync',healthUrl='https://remo-sync.remo-978fb.workers.dev/health';
const root=new URL('../',import.meta.url),configPath=new URL('cloud/config.production.local.json',root),beforePath=new URL('cloud/production-sync-before.local.json',root);
const vars=new Set(['plain_text','json']),privateTypes=new Set(['secret_text']);
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const stable=bindings=>bindings.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(canonical);
const cronList=s=>(s.schedules||s).map(x=>x.cron).sort();
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const api=async path=>{const token=process.env.CLOUDFLARE_API_TOKEN;if(!token)throw Error('CLOUDFLARE_API_TOKEN is required in the production sync job.');const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+path,{headers:{Authorization:'Bearer '+token}});const j=await r.json();if(!r.ok||!j.success)throw Error('Production Cloudflare API request failed: '+r.status);return j.result;};
const health=async()=>{const r=await fetch(healthUrl);if(!r.ok)throw Error('Production sync health failed.');return r.json();};
const strip=s=>s.replace(/^\s*\/\/.*$/gm,'');

/** The deploy config: cloud/config.json checked against the live Worker, keeping live variables. */
export function prepareProductionConfig(base,settings,schedules){
 if(base.name!==worker)throw Error('Refusing a non-production Worker.');
 const config=structuredClone(base);delete config.vars;config.keep_vars=true;
 const expected=new Map();
 for(const [key,type,id]of [['d1_databases','d1','binding'],['r2_buckets','r2_bucket','binding'],['services','service','binding'],['ratelimits','ratelimit','name']])for(const b of config[key]||[])expected.set(b[id],{type,b});
 for(const [key,type]of [['ai','ai'],['browser','browser']])if(config[key])expected.set(config[key].binding,{type,b:config[key]});
 for(const b of config.durable_objects?.bindings||[])expected.set(b.name,{type:'durable_object_namespace',b});
 const live=(settings.bindings||[]).filter(b=>!vars.has(b.type)&&!privateTypes.has(b.type));
 if(live.length!==expected.size)throw Error(`Live production has ${live.length} bindings, cloud/config.json ${expected.size}; review rather than overwrite.`);
 for(const b of live){const e=expected.get(b.name);if(!e||e.type!==b.type)throw Error('Unexpected production binding: '+b.name);
  if(b.type==='d1'&&b.id!==e.b.database_id)throw Error('Production D1 differs from cloud/config.json.');
  if(b.type==='r2_bucket'&&b.bucket_name!==e.b.bucket_name)throw Error('Production R2 differs from cloud/config.json.');
  if(b.type==='durable_object_namespace'&&((b.class_name&&b.class_name!==e.b.class_name)||(b.script_name&&b.script_name!==worker)))throw Error('Production Durable Object differs.');
 }
 // A live migration tag the config does not know would mean someone else changed Durable Objects.
 if(settings.migration_tag&&!config.migrations?.some(m=>m.tag===settings.migration_tag))throw Error('Unknown live migration tag; do not create or replace a namespace.');
 if(settings.compatibility_date)config.compatibility_date=settings.compatibility_date;
 if(settings.compatibility_flags)config.compatibility_flags=settings.compatibility_flags;
 if(settings.limits)config.limits=settings.limits;
 config.triggers={crons:schedules.map(s=>s.cron)};
 return config;
}
function signature(settings){const b=settings.bindings||[];return {bindings:stable(b.filter(x=>!vars.has(x.type)&&!privateTypes.has(x.type))),varsDigest:digest(stable(b.filter(x=>vars.has(x.type)))),secrets:b.filter(x=>privateTypes.has(x.type)).map(x=>x.name).sort(),migrationTag:settings.migration_tag||''};}
// Feature switches that a server deploy must not change (AI stays off, capture stays off, …).
const KEPT=['aiEnabled','aiAssist','bookmarkReader','bookmarkCapture','bookStorage','bookReader','googleTasksConfigured','mcp','mcpOAuth','attachments'];
export async function run(mode){
 const settings=await api('/workers/scripts/'+worker+'/settings'),schedules=await api('/workers/scripts/'+worker+'/schedules'),h=await health();
 if(h.syncProtocol!==3||h.workdaysSchema!==2)throw Error('Unexpected production protocol: '+JSON.stringify(h));
 if(mode==='prepare'){
  const base=JSON.parse(strip(await readFile(new URL('cloud/config.json',root),'utf8')));
  const config=prepareProductionConfig(base,settings,schedules.schedules||schedules);
  await writeFile(configPath,JSON.stringify(config,null,2));await writeFile(beforePath,JSON.stringify({...signature(settings),health:h,crons:cronList(schedules)}));
  console.log('Prepared production sync config from the live Worker; variables and secrets are kept. Health before:',JSON.stringify(h));
 }else if(mode==='verify'){
  const before=JSON.parse(await readFile(beforePath,'utf8')),now=signature(settings);
  for(const key of ['bindings','varsDigest','secrets','migrationTag'])if(JSON.stringify(before[key])!==JSON.stringify(now[key]))throw Error('Production '+key+' changed unexpectedly.');
  if(JSON.stringify(before.crons)!==JSON.stringify(cronList(schedules)))throw Error('Production schedules changed.');
  for(const key of KEPT)if(h[key]!==before.health[key])throw Error('Production capability changed: '+key);
  for(const key of ['taskPlanning','calendarPlanning','taskRecurrence','calendarDaily','backgroundReminders','attachmentRecovery'])if(h[key]!==1)throw Error('New server capability missing: '+key);
  console.log('Production sync verified:',JSON.stringify(h));
 }else throw Error('Use prepare or verify.');
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])await run(process.argv[2]);
