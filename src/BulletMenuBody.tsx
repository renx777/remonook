import {commandScore,rankCommands} from './commands.mjs';
import {Children,isValidElement,useId,useRef,useState,type ReactElement,type ReactNode} from 'react';
import {Icon} from './icons';

type Element = ReactElement<any>;
const words = (node:ReactNode):string => Children.toArray(node).map(child => typeof child === 'string' || typeof child === 'number' ? String(child) : isValidElement<any>(child) && child.type !== 'kbd' && !(child as Element).props['aria-hidden'] ? words((child as Element).props.children) : '').join(' ');
const controls = (node:ReactNode):Element[] => Children.toArray(node).flatMap(child => !isValidElement<any>(child) ? [] : child.type === 'button' || child.type === 'label' || (child as Element).props['data-command'] ? [child as Element] : controls((child as Element).props.children));
const descriptions = ['Headings, lists, tasks','Images, tables, media','Links and mirrors','Move and copy','Cards and quizzes'];

export function BulletMenuBody({children}:{children:ReactNode}) {
  const items = Children.toArray(children);
  const sections = items.filter((c):c is Element => isValidElement(c) && c.type === 'details').map(section => {
    const [summary,...content] = Children.toArray(section.props.children) as Element[];
    return {label:words(summary.props.children).trim(),icon:Children.toArray(summary.props.children)[0],content,tour:section.props['data-tour']};
  });
  const common = items.filter(c => !isValidElement(c) || c.type !== 'details');
  const shortcuts=common.find(item=>isValidElement<any>(item)&&(item as Element).props.className==='bullet-shortcuts');
  const other=common.filter(item=>item!==shortcuts);
  const [active,setActive] = useState<number|null>(null), [query,setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null), id = useId();
  const searching = query.trim().length > 0;
  const groups = [{label:'Quick actions',content:common},...sections];
  const ranked=searching?rankCommands(groups.flatMap(group=>controls(group.content).map(action=>({
    group,action,score:commandScore(query,words(action.props.children),action.props['data-command'],action.props['data-keywords'])
  })))):[];
  const matches=Array.from(new Set(ranked.map(hit=>hit.group)),group=>({
    label:group.label,actions:ranked.filter(hit=>hit.group===group).map(hit=>hit.action)
  }));
  function open(index:number|null) {
    setActive(index);
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(index === null ? `[data-category="${active}"]` : '.bullet-category-back')?.focus());
  }
  return <div ref={root} className="bullet-menu-body" data-escape-local={searching || active !== null} onKeyDownCapture={event => {
    if(event.nativeEvent.isComposing)return;
    if(['ArrowDown','ArrowUp'].includes(event.key)||searching&&event.key==='Enter'){
      const field=root.current?.querySelector('.bullet-action-search input');
      const targets=Array.from(root.current?.querySelectorAll<HTMLElement>('.bullet-action-scroll button:enabled, .bullet-action-scroll select:enabled')||[]);
      const index=targets.indexOf(event.target as HTMLElement);
      if(event.target===field||searching&&index>=0&&(event.target as HTMLElement).tagName==='BUTTON'&&event.key!=='Enter'){
        event.preventDefault();event.stopPropagation();
        if(!targets.length)return;
        if(event.key==='Enter'){
          const first=targets[0];
          if(first.matches('select,.bullet-color-swatch'))first.focus();else first.click();
        }else if(index===0&&event.key==='ArrowUp'){
          (field as HTMLInputElement).focus();
        }else targets[event.key==='ArrowUp'?(index<0?targets.length-1:index-1):(index+1)%targets.length].focus();
        return;
      }
    }
    if(event.key === 'Escape' && (searching || active !== null)) {
      event.preventDefault();event.stopPropagation();
      if(searching){setQuery('');root.current?.querySelector<HTMLInputElement>('input')?.focus();}else open(null);
    }
  }}>
    <div className="bullet-action-search"><Icon name="search" size={16}/><input aria-label="Find a bullet action" placeholder="Find an action…" value={query} onChange={event=>setQuery(event.target.value)}/>{query && <button aria-label="Clear action search" onClick={()=>{setQuery('');root.current?.querySelector<HTMLInputElement>('input')?.focus();}}><Icon name="close" size={14}/></button>}</div>
    <div className="bullet-action-scroll">
      {searching ? <div className="bullet-search-results" aria-label="Matching actions">{matches.length ? matches.map(group=><section key={group.label}><h3>{group.label}</h3><div className="bullet-section-content">{group.actions}</div></section>) : <p className="bullet-no-results" role="status">No matching actions.<br/><span>Try “emoji”, “task” or “link”.</span></p>}</div> : active === null ? <>
        {shortcuts}
        <div className="bullet-category-list">{sections.map((section,i)=><button key={section.label} data-category={i} data-tour={section.tour} aria-controls={`${id}-category`} onClick={()=>open(i)}>{section.icon}<span><strong>{section.label}</strong><small>{descriptions[i]}</small></span><Icon name="chevron" size={14}/></button>)}</div>
        {other.length>0 && <><h3 className="bullet-group-label">More actions</h3>{other}</>}
      </> : <section id={`${id}-category`} aria-label={sections[active].label}>
        <button className="bullet-category-back" onClick={()=>open(null)}><Icon name="categoryBack" size={15}/><span>All actions</span></button>
        <h3 className="bullet-category-title">{sections[active].label}</h3>
        {sections[active].content}
      </section>}
    </div>
  </div>;
}
