// Local graph (docs/QUERY-BLOCKS.md): the notes and tags around one bullet, up to two links away. Pure and bounded,
// so it stays fast on large outlines. Positions are on a unit circle layout for LocalGraph.tsx to scale.
import {noteLinks,displayText} from './relations.mjs';
import {tagsInText} from './tags.mjs';
import {index,descendants} from './domain.mjs';

const label=n=>{const t=displayText(n.text||'').replace(/\s+/g,' ').trim();return t.length>40?t.slice(0,39)+'…':t||'Untitled';};

/** {nodes:[{id,label,kind:'center'|'note'|'tag',depth,x,y}],edges:[{from,to}]} for the bullet `id`. */
export function localGraph(nodes,id,{hops=2,limit=24,scan=400}={}){
 const idx=index(nodes),center=idx.byId.get(id);
 if(!center)return {nodes:[],edges:[]};
 const live=n=>n&&!n.mirrorSourceId;
 // Each note's own text plus its children's (a page and what is written under it), bounded by `scan`.
 const out=new Map(),incoming=new Map();
 for(const n of nodes){if(!live(n)||n.codeLanguage)continue;for(const l of noteLinks(n.text)){if(!idx.byId.has(l.id)||l.id===n.id)continue;(out.get(n.id)||out.set(n.id,new Set()).get(n.id)).add(l.id);(incoming.get(l.id)||incoming.set(l.id,new Set()).get(l.id)).add(n.id);}}
 const area=[...descendants(nodes,id)].slice(0,scan),inArea=new Set(area);
 const graph=new Map([[id,{id,label:label(center),kind:'center',depth:0}]]),edges=new Map();
 const edge=(a,b)=>{if(a===b)return;const k=a<b?a+'\n'+b:b+'\n'+a;if(!edges.has(k))edges.set(k,{from:a,to:b});};
 const add=(nid,kind,depth,from)=>{if(!graph.has(nid)){if(graph.size>=limit+1)return false;const n=idx.byId.get(nid);graph.set(nid,{id:nid,label:kind==='tag'?nid.slice(4):label(n),kind,depth});}edge(from,nid);return true;};
 // Hop 1: links out of the page, notes linking into the page, and the page's tags.
 const first=[];
 for(const a of area){for(const t of out.get(a)||[])if(!inArea.has(t))first.push(t);for(const s of incoming.get(a)||[])if(!inArea.has(s))first.push(s);}
 for(const t of [...new Set(first)])add(t,'note',1,id);
 const tags=new Map();for(const a of area){const n=idx.byId.get(a);if(n&&!n.codeLanguage)for(const t of tagsInText(n.text))if(!tags.has(t.key))tags.set(t.key,t.raw);}
 for(const [key,raw] of tags){if(key==='#query')continue;const tid='tag:'+raw;if(!graph.has(tid)&&graph.size>=limit+1)break;graph.set(tid,{id:tid,label:raw,kind:'tag',depth:1});edge(id,tid);}
 // Hop 2: notes linked to or from each first-hop note.
 if(hops>1)for(const n of [...graph.values()].filter(n=>n.kind==='note'&&n.depth===1)){
  for(const t of [...(out.get(n.id)||[]),...(incoming.get(n.id)||[])]){if(inArea.has(t))continue;if(graph.has(t)){edge(n.id,t);continue;}if(!add(t,'note',2,n.id))break;}
 }
 // Layout: ring 1 evenly around the centre; ring 2 just outside, near the first neighbour it hangs from.
 const list=[...graph.values()],ring1=list.filter(n=>n.depth===1),angle=new Map();
 list[0].x=0;list[0].y=0;
 ring1.forEach((n,i)=>{const a=Math.PI+2*Math.PI*i/Math.max(1,ring1.length);angle.set(n.id,a);n.x=+(0.55*Math.cos(a)).toFixed(4);n.y=+(0.55*Math.sin(a)).toFixed(4);});
 const ring2=list.filter(n=>n.depth===2),byParent=new Map();
 for(const n of ring2){const parent=[...edges.values()].find(e=>(e.from===n.id&&angle.has(e.to))||(e.to===n.id&&angle.has(e.from)));const p=parent?(parent.from===n.id?parent.to:parent.from):ring1[0]?.id;(byParent.get(p)||byParent.set(p,[]).get(p)).push(n);}
 const step=2*Math.PI/Math.max(1,ring1.length);
 for(const [p,kids] of byParent){const base=angle.get(p)??0;kids.forEach((n,i)=>{const a=base+(kids.length>1?(i/(kids.length-1)-.5)*step*0.8:0);n.x=+(Math.cos(a)).toFixed(4);n.y=+(Math.sin(a)).toFixed(4);});}
 return {nodes:list,edges:[...edges.values()]};
}
