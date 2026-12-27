import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {Icon} from './icons';
import './settings-layout.css';

type Destination = {label:string; terms:string; selector?:string; jump?:string};
type Panel = Destination & {id:string; icon:string; topics?:Destination[]};
const sections: {name:string; panels:Panel[]}[] = [
  {name:'Workspace', panels:[
    {id:'appearance', label:'Appearance', icon:'appearance', terms:'personalize customise customize', topics:[
      {label:'Theme', terms:'dark light classic white colour color system', selector:'.workspace-theme-picker', jump:'Theme'},
      {label:'Accent colour', terms:'custom color palette area colours', selector:'.workspace-accent-picker', jump:'Accent'},
      {label:'Font and reading size', terms:'text typography headings page titles serif sans font size atkinson hyperlegible next literata newsreader source serif 4 mono rounded', selector:'[data-setting="text"]', jump:'Text'},
      {label:'Layout and contrast', terms:'compact density comfortable buttons high', selector:'[data-setting="layout"]', jump:'Layout'},
      {label:'Animate emojis', terms:'animation motion emoji', selector:'.emoji-setting'},
      {label:'Suggest system tags', terms:'hashtag suggestions views moviesearch', selector:'.tag-settings-toggle'},
    ]},
    {id:'features', label:'Features', icon:'sliders', terms:'navigation sidebar hide show views dashboard pinboard tasks inbox calendar study pages bookshelf bookmarks feeds mindmaps canvas starred tags now bar', topics:[
      {label:'Automatic capitalization', terms:'auto capitalization capitalisation autocapitalization uppercase first letter typing', selector:'[data-feature="capitalize"]'},
      {label:'Slash commands', terms:'quick actions menu', selector:'[data-feature="slash"]'},
      {label:'Emoji suggestions', terms:'typing', selector:'[data-feature="emoji"]'},
      {label:'Trait suggestions', terms:'typing', selector:'[data-feature="traits"]'},
      {label:'Backlinks', terms:'connections', selector:'[data-feature="connections"]'},
    ]},
    {id:'supertags', label:'Supertags', icon:'tags', terms:'traits fields inheritance templates child bullets'},
    {id:'study', label:'Study', icon:'study', terms:'flashcards reviews spaced repetition fsrs scheduling mcq retention'},
    {id:'desktop', label:'Desktop', icon:'desktop', terms:'device local folder sync'},
  ]},
  {name:'Account & data', panels:[
    {id:'account', label:'Account and sync', icon:'people', terms:'sign in login sign out security cloud offline', topics:[
      {label:'Attachment storage', terms:'quota limits usage images files', selector:'.upload-storage-status'},
    ]},
    {id:'storage', label:'Storage', icon:'folder', terms:'books bookshelf pdf epub upload space usage'},
    {id:'backups', label:'Backups', icon:'backups', terms:'restore backup export import download zip portability', topics:[
      {label:'Recovery options', terms:'trash recover deleted android persistent storage', selector:'.settings-advanced-disclosure'},
    ]},
  ]},
  {name:'Integrations', panels:[
    {id:'connections', label:'Connections', icon:'connections', terms:'providers integrations', topics:[
      {label:'Google Tasks', terms:'tasks sync', selector:'.google-tasks-connection', jump:'Google Tasks'},
      {label:'Gemini API key', terms:'ai assist youtube summaries byok', selector:'[aria-label="AI keys"]', jump:'Gemini'},
      {label:'Movie API keys', terms:'movies tmdb omdb poster byok', selector:'[aria-label="Movie metadata"]', jump:'Movies'},
      {label:'Game, podcast and music keys', terms:'games api rawg podcast index last.fm lastfm albums byok', selector:'[aria-label="Lookup keys"]', jump:'Games & audio'},
    ]},
    {id:'ai', label:'AI apps', icon:'ai', terms:'mcp claude chatgpt gemini access assistant'},
    {id:'connected-projects', label:'Connected Projects', icon:'projects', terms:'github agents orchestration coordination harness desk handoff preview'},
  ]},
  {name:'Reference', panels:[
    {id:'shortcuts', label:'Keyboard shortcuts', icon:'keyboard', terms:'hotkeys commands keys bindings'},
    {id:'about', label:'About', icon:'info', terms:'version release build remonook'},
  ]},
];

const normalize=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
type Props={
  panel:string; list:boolean; onPanel:(id:string)=>void; onList:(show:boolean)=>void;
  native:boolean; mobile:boolean; supertags:boolean; connectedProjects?:boolean; children:ReactNode;
};

export function SettingsLayout({panel,list,onPanel,onList,native,mobile,supertags,connectedProjects=false,children}:Props){
  const [query,setQuery]=useState('');
  const search=useRef<HTMLInputElement>(null), nav=useRef<HTMLElement>(null), content=useRef<HTMLDivElement>(null);
  const groups=sections.map(section=>({...section,panels:section.panels
    .filter(p=>(p.id!=='desktop'||native)&&(p.id!=='supertags'||supertags)&&(p.id!=='connected-projects'||connectedProjects))
    .map(p=>p.id==='desktop'&&mobile?{...p,label:'This device'}:p)}));
  const panels=groups.flatMap(g=>g.panels);
  const current=panels.find(p=>p.id===panel);
  const jumps=current?.topics?.filter(t=>t.jump)??[];
  const term=normalize(query);
  const matches=term?panels.flatMap(p=>[p,...(p.topics||[])].map(topic=>{
    const words=normalize([topic.label,topic.terms,p.label].join(' ')).split(' ');
    const score=normalize(topic.label).startsWith(term)?3:term.split(' ').every(w=>words.some(word=>word.startsWith(w)))?topic===p?2:1:0;
    return {p,topic,score};
  }).filter(m=>m.score)).sort((a,b)=>b.score-a.score):[];

  const [request,setRequest]=useState<{id:string; selector?:string}|null>(null);
  const previousResult=useRef<HTMLButtonElement|null>(null);
  function visit(id:string,selector?:string,source?:HTMLButtonElement){
    if(source)previousResult.current=source;
    onPanel(id); onList(false);
    setRequest({id,selector});
  }
  useLayoutEffect(()=>{
    if(!request||request.id!==panel||list||!content.current)return;
    const area=content.current;
    const target=request.selector?area.querySelector<HTMLElement>(request.selector):null;
    if(target?.tagName==='DETAILS')target.setAttribute('open','');
    const focus=target||area;
    focus.tabIndex=-1;
    focus.focus({preventScroll:true});
    area.scrollTop=target?area.scrollTop+target.getBoundingClientRect().top-area.getBoundingClientRect().top-14:0;
    setRequest(null);
  },[request,panel,list]);
  function clear(){
    setQuery(''); search.current?.focus();
  }
  function back(){
    onList(true);
    requestAnimationFrame(()=>{
      const previous=previousResult.current;
      if(previous?.isConnected)previous.focus();
      else (nav.current?.querySelector<HTMLElement>('button[aria-current="page"]')||search.current)?.focus();
    });
  }
  return <>
    <nav ref={nav} className="settings-navigation" aria-label="Settings sections" data-mobile-shown={list}
      onKeyDown={e=>{
        if(e.nativeEvent.isComposing)return;
        if(e.key==='Escape'&&query){e.preventDefault();e.stopPropagation();clear();return;}
        const buttons=Array.from(nav.current?.querySelectorAll<HTMLButtonElement>('.settings-directory button')||[]);
        if(e.key==='Enter'&&e.target===search.current&&term){e.preventDefault();buttons[0]?.click();}
        if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
        e.preventDefault();
        const i=buttons.indexOf(e.target as HTMLButtonElement);
        const next=e.key==='ArrowDown'?i+1:i<0?buttons.length-1:i-1;
        (buttons[next]||search.current)?.focus();
      }}>
      <div className="settings-finder">
        <Icon name="search" size={16}/>
        <input ref={search} placeholder="Find a setting…" aria-label="Find a setting" value={query} onChange={e=>setQuery(e.target.value)}/>
        {query&&<button aria-label="Clear settings search" onClick={clear}><Icon name="close" size={14}/></button>}
      </div>
      <div className="settings-directory" key={term}>
        {term?<div className="settings-group">
          <span className="settings-group-title" role="status">{matches.length?'Search results':'No settings found'}</span>
          {!matches.length&&<p>Try “font”, “sync” or “API key”.</p>}
          {matches.map(({p,topic})=><button key={p.id+topic.label} onClick={e=>visit(p.id,topic.selector,e.currentTarget)}>
            <Icon name={p.icon} size={16}/><span>{topic.label}{topic!==p&&<small>{p.label}</small>}</span>
          </button>)}
        </div>:groups.map(group=><div key={group.name} className="settings-group">
          <span className="settings-group-title">{group.name}</span>
          {group.panels.map(p=><button key={p.id} aria-current={panel===p.id?'page':undefined} onClick={e=>visit(p.id,undefined,e.currentTarget)}>
            <Icon name={p.icon} size={16}/><span>{p.label}</span><Icon name="forward" size={14}/>
          </button>)}
        </div>)}
      </div>
    </nav>
    <div className="settings-pane" data-mobile-shown={!list}>
      <div className="settings-toolbar">
        <button className="settings-back" onClick={back}><Icon name="back" size={16}/>All settings</button>
        {jumps.length>0&&<div role="group" aria-label="Jump to section">{jumps.map(t=>
          <button key={t.jump} onClick={()=>visit(panel,t.selector)}>{t.jump}</button>)}</div>}
      </div>
      <div ref={content} className="settings-content" key={panel} data-mobile-shown={!list} role="region" aria-label={current?.label}>
        {children}
      </div>
    </div>
  </>;
}
