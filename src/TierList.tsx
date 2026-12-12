import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ChevronLeft, ChevronRight, GripVertical} from 'lucide-react';
import {DndContext,DragOverlay,PointerSensor,pointerWithin,useDraggable,useDroppable,useSensor,useSensors} from '@dnd-kit/core';
import {tierGrades,tierRanks} from './tier-list.mjs';
import {stripTags} from './tags.mjs';
import type {Node} from './data';
import {useInfiniteLimit} from './useInfiniteLimit';
import './tier-list.css';

const batchSize = 24;
type Tier = {rank: string; items: Node[]};

type Move = (node: Node, rank: string) => void;
type RenderItem = (node: Node) => ReactNode;

function MovableCard({node,rank,renderItem,move}: {node:Node;rank:string;renderItem:RenderItem;move?:Move}) {
  const {attributes,listeners,setNodeRef,setActivatorNodeRef,isDragging} = useDraggable({id:node.id,disabled:!move});
  const [choosing,setChoosing] = useState(false);
  const title = stripTags(node.text).split('\n')[0].trim() || 'Untitled';
  return <li ref={setNodeRef} className="tier-entry" data-dragging={isDragging}>
    {renderItem(node)}
    {move&&<div className="tier-entry-actions">
      <button type="button" className="tier-grip" ref={setActivatorNodeRef} {...attributes} {...listeners}
        aria-label={`Move ${title} to another tier`} aria-expanded={choosing} title="Drag to move or choose a tier"
        onClick={()=>setChoosing(value=>!value)}><GripVertical size={16}/></button>
      {choosing&&<select autoFocus aria-label={`New tier for ${title}`} value={rank} onKeyDown={e=>{
        if(e.key==='Escape'){setChoosing(false);e.stopPropagation();}
      }} onChange={e=>{move(node,e.target.value);setChoosing(false);}}>
        {[...tierRanks,''].map(value=><option key={value} value={value}>{value||'Unranked'}</option>)}
      </select>}
    </div>}
  </li>;
}

function TierRow({rank, items, renderItem, move}: Tier & {renderItem: RenderItem;move?:Move}) {
  const drop = useDroppable({id:'tier:'+rank,disabled:!move});
  const label = rank || 'Unranked';
  const track = useRef<HTMLUListElement>(null);
  const [limit, setLimit] = useState(batchSize);
  const loadMore = () => setLimit(value => value + batchSize);
  const sentinel = useInfiniteLimit(items.length > limit, limit, loadMore, 0);
  const [edges, setEdges] = useState({previous: false, next: false});
  const updateEdges = () => {
    const el = track.current;
    if (!el) return;
    const position = Math.abs(el.scrollLeft);
    const previous = position > 1;
    const next = position + el.clientWidth < el.scrollWidth - 1;
    setEdges(current => current.previous === previous && current.next === next ? current : {previous, next});
  };
  useEffect(() => {
    updateEdges();
    if (!track.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [items.length, limit]);

  const scroll = (direction: number) => {
    const el = track.current;
    if (!el) return;
    const inlineDirection = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    el.scrollBy({left: direction * inlineDirection * el.clientWidth * .8});
  };

  return <section ref={drop.setNodeRef} className="tier-row" data-over={drop.isOver} data-grade={rank[0] || ''} aria-label={rank ? `Tier ${rank}` : label}>
    <header className="tier-label">
      <h3>{label}</h3>
      {(edges.previous || edges.next) && <div className="tier-scroll-controls">
        <button type="button" aria-label={`Scroll ${label} back`} disabled={!edges.previous} onClick={() => scroll(-1)}><ChevronLeft size={15}/></button>
        <button type="button" aria-label={`Scroll ${label} forward`} disabled={!edges.next} onClick={() => scroll(1)}><ChevronRight size={15}/></button>
      </div>}
    </header>
    <ul className="tier-track" aria-label={`${label} items`} ref={track} onScroll={updateEdges}>
      {items.slice(0,limit).map(node => <MovableCard key={node.id} node={node} rank={rank} renderItem={renderItem} move={move}/>)}
      {items.length > limit && <li className="tier-more"><button ref={element => { sentinel.current = element; }} type="button" onClick={loadMore}>Show {Math.min(batchSize, items.length - limit)} more</button></li>}
    </ul>
  </section>;
}

export function TierList({rows,renderItem,onMove}: {rows:Tier[];renderItem:RenderItem;onMove?:(node:Node,rank:string)=>Promise<void>}) {
  const [active,setActive] = useState<Node|null>(null);
  const [error,setError] = useState('');
  const sensors = useSensors(useSensor(PointerSensor,{activationConstraint:{distance:6}}));
  const move: Move|undefined = onMove && ((node,rank)=>{
    if (rows.find(row=>row.rank===rank)?.items.some(item=>item.id===node.id)) return;
    setError('');
    void onMove(node,rank).catch(error=>setError(error instanceof Error?error.message:String(error)));
  });
  const visible = active ? [...tierRanks,''].flatMap(rank=>{
    const existing = rows.find(row=>row.rank===rank);
    return existing ? [existing] : !rank||tierGrades.includes(rank) ? [{rank,items:[]}] : [];
  }) : rows;
  return <DndContext sensors={sensors} collisionDetection={pointerWithin}
    accessibility={{screenReaderInstructions:{draggable:'Activate the move button to choose a tier.'}}}
    onDragStart={({active})=>setActive(rows.flatMap(row=>row.items).find(node=>node.id===active.id)||null)}
    onDragCancel={()=>setActive(null)}
    onDragEnd={({over})=>{
      if(active&&over&&String(over.id).startsWith('tier:'))move?.(active,String(over.id).slice(5));
      setActive(null);
    }}>
    <div className="tier-list" role="region" aria-label="Tier list">
      {error&&<p role="alert">{error}</p>}
      {visible.map(row=><TierRow {...row} key={row.rank} renderItem={renderItem} move={move}/>)}
    </div>
    <DragOverlay dropAnimation={null}>{active&&<div className="tier-drag-preview">{stripTags(active.text).split('\n')[0].trim()||'Untitled'}</div>}</DragOverlay>
  </DndContext>;
}
