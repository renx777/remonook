import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import type {Node} from './data';
import {useInfiniteLimit} from './useInfiniteLimit';
import './tier-list.css';

const batchSize = 24;
type Tier = {rank: string; items: Node[]};

function TierRow({rank, items, renderItem}: Tier & {renderItem: (node: Node) => ReactNode}) {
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

  return <section className="tier-row" data-grade={rank[0] || ''} aria-label={rank ? `Tier ${rank}` : label}>
    <header className="tier-label">
      <h3>{label}</h3>
      <small>{items.length}</small>
      {(edges.previous || edges.next) && <div className="tier-scroll-controls">
        <button type="button" aria-label={`Scroll ${label} back`} disabled={!edges.previous} onClick={() => scroll(-1)}><ChevronLeft size={15}/></button>
        <button type="button" aria-label={`Scroll ${label} forward`} disabled={!edges.next} onClick={() => scroll(1)}><ChevronRight size={15}/></button>
      </div>}
    </header>
    <ul className="tier-track" aria-label={`${label} items`} ref={track} onScroll={updateEdges}>
      {items.slice(0,limit).map(node => <li key={node.id}>{renderItem(node)}</li>)}
      {items.length > limit && <li className="tier-more"><button ref={element => { sentinel.current = element; }} type="button" onClick={loadMore}>Show {Math.min(batchSize, items.length - limit)} more</button></li>}
    </ul>
  </section>;
}

export function TierList({rows,renderItem}: {rows: Tier[]; renderItem: (node: Node) => ReactNode}) {
  return <div className="tier-list" role="region" aria-label="Tier list">
    {rows.map(row => <TierRow {...row} key={row.rank} renderItem={renderItem}/>)}
  </div>;
}
