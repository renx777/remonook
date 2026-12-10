// Local graph in Connections (local-graph.mjs): this note, what it links to, what links to it, and its tags.
import {useContext,useMemo} from 'react';
import {ConnectionContext} from './Connections';
import {localGraph} from './local-graph.mjs';

type GNode={id:string;label:string;kind:'center'|'note'|'tag';depth:number;x:number;y:number};
const pos=(v:number)=>50+v*42;

export function LocalGraph({id}:{id:string}){
 const c=useContext(ConnectionContext);
 const g=useMemo(()=>localGraph(c.nodes,id) as {nodes:GNode[];edges:{from:string;to:string}[]},[c.nodes,id]);
 if(g.nodes.length<2)return <p className="local-graph-empty">No links or tags yet. Link notes with [[ to see them here.</p>;
 const at=new Map(g.nodes.map(n=>[n.id,n]));
 return <figure className="local-graph" aria-label={`Local graph: ${g.nodes.length-1} connected ${g.nodes.length===2?'item':'items'}`}>
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{g.edges.map(e=>{const a=at.get(e.from)!,b=at.get(e.to)!;return <line key={e.from+'>'+e.to} x1={pos(a.x)} y1={pos(a.y)} x2={pos(b.x)} y2={pos(b.y)} className={b.depth===2||a.depth===2?'is-far':''} vectorEffect="non-scaling-stroke"/>;})}</svg>
  {g.nodes.map(n=><button key={n.id} type="button" className={`local-graph-node is-${n.kind} depth-${n.depth}`} style={{left:pos(n.x)+'%',top:pos(n.y)+'%'}} disabled={n.kind==='center'} aria-current={n.kind==='center'?'true':undefined}
   title={n.label} onClick={()=>n.kind==='tag'?c.onTag(n.label):c.onNavigate(n.id)}><span>{n.label}</span></button>)}
 </figure>;
}
