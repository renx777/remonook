import {useId,useRef,useState} from 'react';
import type {Editor} from '@tiptap/core';
import {Info,Lightbulb,BadgeAlert,TriangleAlert,OctagonAlert,Heading1,Heading2,Heading3,List,ListOrdered,ListTodo,Quote,SquareCode,Minus,Table,Rows3,Columns3,ImagePlus,FileUp,FileDown,Search,Link2,Plus} from 'lucide-react';

type Props={
  menu:React.RefObject<HTMLDetailsElement|null>;
  editor:Editor|null;
  disabled:boolean;
  attach:()=>void;
  load:()=>void;
  save:()=>void;
  link:()=>void;
};

export function PageCommands({menu,editor,disabled,attach,load,save,link}:Props){
  const input=useRef<HTMLInputElement>(null);
  const [query,setQuery]=useState('');
  const [index,setIndex]=useState(0);
  const id=useId();
  const chain=()=>editor!.chain().focus();
  const commands=[
    {label:'Heading 1',icon:Heading1,terms:'h1 title',run:()=>chain().setHeading({level:1}).run()},
    {label:'Heading 2',icon:Heading2,terms:'h2 section',run:()=>chain().setHeading({level:2}).run()},
    {label:'Heading 3',icon:Heading3,terms:'h3 subsection',run:()=>chain().setHeading({level:3}).run()},
    {label:'Bulleted list',icon:List,terms:'unordered bullets',run:()=>chain().toggleBulletList().run()},
    {label:'Numbered list',icon:ListOrdered,terms:'ordered',run:()=>chain().toggleOrderedList().run()},
    {label:'Checklist',icon:ListTodo,terms:'todo task checkbox',run:()=>chain().toggleTaskList().run()},
    {label:'Quote',icon:Quote,terms:'blockquote',run:()=>chain().toggleBlockquote().run()},
    ...([['note','Note',Info,'info aside'],['tip','Tip',Lightbulb,'hint idea'],['important','Important',BadgeAlert,'key'],['warning','Warning',TriangleAlert,'alert'],['caution','Caution',OctagonAlert,'danger']] as const)
      .map(([type,name,icon,terms])=>({label:'Callout: '+name,icon,terms:'callout admonition box '+terms,run:()=>chain().setCallout(type).run()})),
    {label:'Code block',icon:SquareCode,terms:'snippet',run:()=>chain().toggleCodeBlock().run()},
    {label:'Divider',icon:Minus,terms:'horizontal rule line',run:()=>chain().setHorizontalRule().run()},
    {label:'Link',icon:Link2,terms:'url',run:link},
    ...(editor?.isActive('table')?[
      {label:'Add table row',icon:Rows3,run:()=>chain().addRowAfter().run()},
      {label:'Add table column',icon:Columns3,run:()=>chain().addColumnAfter().run()},
    ]:[{label:'Table',icon:Table,run:()=>chain().insertTable({rows:3,cols:3,withHeaderRow:true}).run()}]),
    {label:'Attach image',icon:ImagePlus,terms:'picture photo upload',run:attach},
    {label:'Import Markdown',icon:FileUp,terms:'md file',run:load},
    {label:'Export Markdown',icon:FileDown,terms:'md download',run:save},
  ].filter(c=>(!disabled||c.run===save)&&(c.label+' '+('terms' in c?c.terms:'')).toLowerCase().includes(query.trim().toLowerCase()));
  const selected=index<commands.length?index:0;
  function close(){
    if(menu.current)menu.current.open=false;
    setQuery('');setIndex(0);
  }
  function choose(i:number){
    if(!editor||!commands[i])return;
    close();
    commands[i].run();
  }
  return <details ref={menu} className="page-popover" onToggle={event=>{
    if(event.currentTarget.open){
      event.currentTarget.querySelector('.page-command-menu')!.scrollTop=0;
      input.current?.focus({preventScroll:true});
    }else{setQuery('');setIndex(0);}
  }} onKeyDown={event=>{
    if(event.nativeEvent.isComposing)return;
    if(event.key==='Escape'&&menu.current?.open){
      event.preventDefault();event.stopPropagation();close();editor?.view.dom.focus({preventScroll:true});
    }
  }}>
    <summary aria-label="Insert"><Plus size={17}/>Insert</summary>
    <div className="page-popover-menu page-command-menu">
      <label><Search size={15}/><input ref={input} aria-label="Search page commands" placeholder="Search commands" autoComplete="off"
        value={query} onChange={e=>{setQuery(e.target.value);setIndex(0);e.target.closest('.page-command-menu')!.scrollTop=0;}}
        onKeyDown={e=>{
          if(e.nativeEvent.isComposing)return;
          if(e.key==='/'&&!query&&!disabled){e.preventDefault();close();chain().insertContent('/').run();return;}
          if(!commands.length)return;
          if(e.key==='Enter'){e.preventDefault();choose(selected);}
          if(e.key==='ArrowDown'||e.key==='ArrowUp'){
            e.preventDefault();
            const next=(selected+(e.key==='ArrowDown'?1:-1)+commands.length)%commands.length;
            setIndex(next);
            document.getElementById(id+next)?.scrollIntoView({block:'nearest'});
          }
        }}/>
      </label>
      {commands.map(({icon:Icon,label},i)=><button type="button" id={id+i} key={label} disabled={!editor}
        aria-current={i===selected?'true':undefined} onClick={()=>choose(i)}><Icon size={16}/>{label}</button>)}
      {!commands.length&&<p role="status">No matching commands</p>}
    </div>
  </details>;
}
