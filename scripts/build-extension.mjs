// Builds the RemoNook Clipper browser extension (Chrome/Edge, Manifest V3) into dist-extension/<env>/
// and zips it for "Load unpacked". Staging is the default; production is refused until a release is
// authorized and the production origins below are confirmed.
import {build} from 'esbuild';
import {mkdirSync,rmSync,readFileSync,writeFileSync,cpSync,readdirSync,statSync} from 'node:fs';
import {join,relative} from 'node:path';
import JSZip from 'jszip';

const mode=process.argv[2]||'staging';
const ENVIRONMENTS={
 staging:{api:'https://remo-sync-staging.remo-978fb.workers.dev',app:'https://staging.remonook.com',name:'RemoNook Clipper (Staging)',label:'Staging'},
};
const env=ENVIRONMENTS[mode];
if(!env)throw Error(`No extension build for "${mode}". Only staging is set up.`);
const out=join('dist-extension',mode);
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});

await build({
 entryPoints:{popup:'extension/src/popup.ts',background:'extension/src/background.ts',extract:'extension/src/extract.ts'},
 outdir:out,bundle:true,format:'iife',target:'chrome116',minify:true,legalComments:'none',logLevel:'warning',
 define:{__API__:JSON.stringify(env.api),__APP__:JSON.stringify(env.app)},
});
const manifest=JSON.parse(readFileSync('extension/manifest.json','utf8'));
manifest.name=env.name;manifest.host_permissions=manifest.host_permissions.map(h=>h.replace('__API__',env.api));
writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2));
writeFileSync(join(out,'popup.html'),readFileSync('extension/popup.html','utf8').replace('__ENV__',env.label));
cpSync('extension/popup.css',join(out,'popup.css'));
cpSync('extension/icons',join(out,'icons'),{recursive:true});

const zip=new JSZip(),walk=dir=>{for(const f of readdirSync(dir)){const p=join(dir,f);if(statSync(p).isDirectory())walk(p);else zip.file(relative(out,p),readFileSync(p));}};
walk(out);
const file=join('dist-extension',`remonook-clipper-${mode}.zip`);
writeFileSync(file,await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
console.log(`Built ${out} and ${file}`);
