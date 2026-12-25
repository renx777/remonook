import {configureTaskRepeat} from './recurring-tasks.mjs';
import {validTaskField} from './task-fields.mjs';
// The RemoNook MCP tools as pure functions over a workspace document. Used by the cloud MCP
// server (cloud/mcp.mjs) and by the desktop app's local MCP (src/local-mcp.ts), so both offer
// the same tools with the same behaviour.
import {bullet,index,move,descendants} from './domain.mjs';
import {withNodes} from './workspace-nodes.mjs';
import {applySupertags,superRegistry,effectiveSuper} from './supertags.mjs';
import {parseMarkdown,parseInline,itemsToBullets,outlineMarkdown,bulletVersion,bulletMarkdown} from './ai-markdown.mjs';
import {displayText,notePath} from './relations.mjs';
import {searchMatcher} from './search.mjs';
import {configureMcq} from './mcq.mjs';
import {addBookmark,patchBookmark,bookmarkNote,bookmarkUrl,refreshBookmark} from './bookmarks.mjs';
import {INBOX_ID,ensureInbox} from './inbox-node.mjs';
import {notoEmojis,getNotoEmoji} from './noto-emojis.mjs';
import {noteTraits,setNoteTrait,newCollectionItem,setTraitView,traitView,TRAIT_RECIPES} from './traits-block.mjs';
import {setBulletView,BULLET_VIEWS} from './bullet-views.mjs';
import {eventKinds,saveCalendarEvent} from './calendar-events.mjs';
import {noteTemplates,instantiateNoteTemplate,templateVariables} from './note-templates.mjs';
import {tagIndex,SYSTEM_TAGS,sanitizeTagSettings} from './tags.mjs';
import {mergeList,syncListProgress,listKindOf,isListContainer,PROGRESS} from './lookup-progress.mjs';

const LIMITS={create:500,delete:200,read:400};
const fail=(message,status=400,extra={})=>{throw Object.assign(Error(message),{status,...extra});};

/* Animated emoji: AI apps write shortcodes (:rocket:, :party_popper:, :tada:). They become RemoNook's Google Noto
   tokens, and the emoji joins the workspace library; each device then fetches the animation itself (the app's
   catalog repair). Code blocks and inline code are left alone; unknown shortcodes stay as text. */
const ALIASES={tada:'party-popper',thumbsup:'thumbs-up','+1':'thumbs-up',joy:'joy',heart_eyes:'heart-eyes',sob:'loudly-crying',eyes:'eyes',star:'star',white_check_mark:'check-mark',heavy_check_mark:'check-mark',x:'cross-mark',warning:'warning',bulb:'light-bulb',memo:'memo',books:'books',pray:'folded-hands',clap:'clapping-hands',muscle:'muscle',wave:'wave'};
const SHORTCODES=new Map();for(const e of notoEmojis)for(const t of e.tags||[]){const k=t.slice(1,-1).toLowerCase();if(!SHORTCODES.has(k))SHORTCODES.set(k,e.token);}
const shortcode=name=>{const k=name.toLowerCase().replace(/_/g,'-');return SHORTCODES.get(k)||SHORTCODES.get((ALIASES[name.toLowerCase()]||'').replace(/_/g,'-'))||null;};
export function animateShortcodes(md){
 if(typeof md!=='string'||!md.includes(':'))return md;
 return md.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/).map((part,i)=>i%2?part:part.replace(/:([a-z0-9][a-z0-9_+-]{0,40}):/gi,(m,name)=>shortcode(name)||m)).join('');
}
function registerEmojis(doc){
 const have=new Set((doc.tables.emojis||[]).map(e=>e.token)),add=[];
 for(const n of doc.tables.bullets){if(n.codeLanguage||!n.text.includes(':noto_'))continue;for(const m of n.text.matchAll(/:noto_[0-9a-f]{2,6}(?:_[0-9a-f]{2,6})*:/g)){const e=getNotoEmoji(m[0]);if(e&&!have.has(e.token)){have.add(e.token);add.push({token:e.token,fileName:e.fileName,label:e.label});}}}
 return add.length?{...doc,tables:{...doc.tables,emojis:[...(doc.tables.emojis||[]),...add]}}:doc;
}
const withEmojiArgs=args=>({...args,
 ...(typeof args.markdown==='string'?{markdown:animateShortcodes(args.markdown)}:{}),
 ...(Array.isArray(args.cards)?{cards:args.cards.map(c=>({...c,question:animateShortcodes(c?.question),answer:animateShortcodes(c?.answer)}))}:{}),
 ...(Array.isArray(args.questions)?{questions:args.questions.map(q=>({...q,question:animateShortcodes(q?.question),options:Array.isArray(q?.options)?q.options.map(animateShortcodes):q?.options,explanation:animateShortcodes(q?.explanation)}))}:{}),
});

const S=(props,required=[])=>({type:'object',properties:props,required,additionalProperties:false});
const str=d=>({type:'string',description:d}),int=d=>({type:'integer',description:d}),ids=d=>({type:'array',items:{type:'string'},description:d});
const key={idempotency_key:str('Optional. Reuse the same key when retrying a call so it is applied only once.')};
export const TOOLS=[
 {name:'search',scope:'read',description:'Find bullets. Plain words match text; #tag matches a tag and its sub-tags; filters such as is:todo, date:today, has:children work too. Returns matching bullets with ids, versions and their page path.',inputSchema:S({query:str('What to look for.'),limit:int('Maximum results, 1–50 (default 20).')},['query'])},
 {name:'list_pages',scope:'read',description:'List the bullets directly under a parent (the top level when parent_id is omitted), with ids, child counts and kinds. Use it to find where to read or write.',inputSchema:S({parent_id:str('A bullet id, or omit for the top level.')})},
 {name:'read_page',scope:'read',description:'Read a bullet and everything under it (or the whole outline) as nested Markdown. Each line ends with <!-- id=… v=… -->: the id and version you need to edit it. Long pages are paginated with offset.',inputSchema:S({id:str('The bullet to read; omit for the whole outline.'),offset:int('Bullets to skip, from next_offset of the previous call.'),max_bullets:int('Up to 400 (default 200).')})},
 {name:'write_notes',scope:'write',description:'Add notes from Markdown under a parent bullet. Nested lists become nested bullets; # headings nest what follows them; - [ ] / - [x] are tasks; ```lang code, ```mermaid diagrams and | tables | become their RemoNook blocks; --- is a divider. Inline: **bold**, *italic*, `code`, ==highlight==, <u>underline</u>, #tags, [[Title|id]] links. Colours: <mark color="green">highlight</mark> (yellow, lemon, amber, orange, peach, coral, pink, rose, magenta, lavender, violet, indigo, blue, sky, cyan, teal, mint, green, lime, sage, sand, brown, gray); text colour <mark data-style="COLOR_red">text</mark> (black, gray, brown, red, coral, orange, amber, yellow, lemon, lime, green, mint, teal, cyan, sky, blue, indigo, violet, purple, magenta, pink, rose, slate); hand-drawn marks <mark data-style="ROUGH_CIRCLE_red">, ROUGH_BOX_…, ROUGH_UNDERLINE_…, ROUGH_HIGHLIGHT_… (colour name or AUTO); hidden-until-revealed text for study <mark data-style="MASK">answer</mark>. Hex colours also work. Marks can nest. Animated emoji: write a shortcode such as :rocket:, :fire:, :sparkles:, :brain:, :party_popper: (Google Noto names); it becomes a RemoNook animated emoji. Plain emoji characters stay static. Strikethrough is not supported.',inputSchema:S({parent_id:str('Where to add them; omit for the top level.'),position:int('Index among the existing children (default: at the end).'),markdown:str('The notes.'),...key},['markdown'])},
 {name:'write_mindmap',scope:'write',description:'Add a mindmap. Branches come from a nested Markdown list (indent to nest). Pass root_id to add the branches under an existing bullet and show it as a mindmap, or pass title (and optionally parent_id) to create a new mindmap bullet. The mindmap also appears in Mindmaps.',inputSchema:S({root_id:str('Existing bullet to turn into the mindmap root.'),title:str('Central topic for a new mindmap (when root_id is not given).'),parent_id:str('Where a new mindmap goes; omit for the top level.'),markdown:str('The branches as a nested Markdown list.'),...key},['markdown'])},
 {name:'update_note',scope:'write',description:'Change one bullet. Pass the version from read_page or search; if the bullet changed since, the edit is refused and you must read it again. markdown replaces its content (one bullet: inline Markdown, optionally starting with [ ] or [x], or a single code block / mermaid block / table). It accepts the same formatting as write_notes, including <mark color="…"> highlights and <mark data-style="COLOR_…"> text colours, so you can recolour or highlight existing text. Keep any <mark data-style=…> parts you are not changing, so formatting is kept.',inputSchema:S({id:str('The bullet.'),version:str('The v= value you read.'),markdown:str('New content for this bullet only (not its children).'),mindmap:{type:'boolean',description:'Show this branch as a mindmap.'},collapsed:{type:'boolean',description:'Fold its children.'},due_date:str('Deadline YYYY-MM-DD, or empty to clear.'),scheduled_date:str('Work date YYYY-MM-DD, or empty to clear; separate from the deadline.'),task_repeat:{type:'string',enum:['NONE','DAILY','WEEKLY','MONTHLY','YEARLY']},refresh_repeat:{type:'boolean'},task_state:{type:'string',enum:['NONE','TODO','DONE']},task_planning:{type:'string',enum:['ACTIVE','SOMEDAY','WAITING']},task_priority:{type:'integer',minimum:0,maximum:3},task_duration_minutes:{type:'integer',minimum:0,maximum:1440},task_start_time:str('Local HH:mm, or empty to clear.'),task_block_minutes:{type:'integer',minimum:0,maximum:1440},...key},['id','version'])},
 {name:'move_notes',scope:'write',description:'Move bullets (with their children) under a new parent, keeping their order.',inputSchema:S({ids:ids('Bullets to move.'),parent_id:{type:['string','null'],description:'New parent id, or null for the top level.'},position:int('Index among the new parent\'s children (default: at the end).'),...key},['ids','parent_id'])},
 {name:'delete_notes',scope:'delete',description:'Move bullets and everything under them to RemoNook\'s Trash, where the owner can restore them. Up to 200 bullets per call.',inputSchema:S({ids:ids('Bullets to delete.'),...key},['ids'])},
 {name:'create_flashcards',scope:'write',description:'Create flashcards for Study Desk under a parent bullet. Each card is a question bullet with its answer underneath (answer may be Markdown, including lists).',inputSchema:S({parent_id:str('Where to add them; omit for the top level.'),cards:{type:'array',items:S({question:str('Front of the card.'),answer:str('Back of the card.')},['question','answer']),description:'Up to 100 cards.'},...key},['cards'])},
 {name:'create_mcqs',scope:'write',description:'Create multiple-choice questions for Study Desk. Each has exactly four options and one correct answer.',inputSchema:S({parent_id:str('Where to add them; omit for the top level.'),questions:{type:'array',items:S({question:str('The question.'),options:{type:'array',items:{type:'string'},minItems:4,maxItems:4},correct_index:int('0–3: which option is right.'),explanation:str('Optional explanation shown after answering.')},['question','options','correct_index']),description:'Up to 50 questions.'},...key},['questions'])},
 {name:'clip',scope:'write',description:'Save what the person is reading into their Inbox (the RemoNook web clipper uses this): kind "page" also saves the page to Bookmarks (with a reader copy when the app sends one), "link" saves a link to Bookmarks without a copy, "selection" saves quoted text. Every clip adds one Inbox note with the title, its source link, the selection as bullets and an optional note.',inputSchema:S({url:str('The page address (http or https).'),title:str('Page title.'),kind:{type:'string',enum:['page','selection','link'],description:'What is being saved.'},selection:str('Optional selected text; paragraphs become bullets.'),note:str('Optional note from the person.'),tags:{type:'array',items:{type:'string'},description:'Optional bookmark tags.'},snapshot:{type:'object',description:'Optional reader copy built in the browser: {schema:1,url,title,html,text,byline?,excerpt?}.'},...key},['url','kind'])},
 {name:'add_bookmark',scope:'write',description:'Save a web page to Bookmarks, with optional title, tags and a note.',inputSchema:S({url:str('An http or https address.'),title:str('Optional title.'),tags:{type:'array',items:{type:'string'}},note:str('Optional note saved with it.'),...key},['url'])},
 {name:'set_traits',scope:'write',description:'Set Traits (Name: value properties shown in collections) on a bullet, e.g. {"Author":"Frank Herbert","Rating":"5","Status":"Reading"}. A value of null removes that Trait. Creates the Traits block when needed. Use it on collection items (see create_collection).',inputSchema:S({id:str('The bullet.'),traits:{type:'object',additionalProperties:{type:['string','null']},description:'Trait name → value (null removes it). Up to 40.'},...key},['id','traits'])},
 {name:'create_collection',scope:'write',description:'Create a collection: a bullet whose children show as a grid, compact list, table, Kanban board or tier list of items with Traits. kind picks a Trait recipe for new items; movie, tv, book, album, anime, manga, game, podcast and video collections also get RemoNook lookups (fill from TMDB, Open Library, MusicBrainz, AniList, YouTube…) in the app. For YouTube videos use kind video with Traits Channel, Minutes (a number), Status (To watch/Watched), Cover (thumbnail URL) and YouTube (the link). Add items with add_collection_items.',inputSchema:S({title:str('Collection name.'),parent_id:str('Where it goes; omit for the top level.'),kind:{type:'string',enum:['none',...Object.keys(TRAIT_RECIPES)],description:'Trait recipe (default none).'},layout:{type:'string',enum:BULLET_VIEWS.filter(v=>v!=='outline'),description:'How items show (default grid).'},...key},['title'])},
 {name:'add_collection_items',scope:'write',description:'Add items to a collection (from create_collection, or any bullet tagged #views). Each item gets a title and optional Traits; image URLs in a Cover or Poster Trait show as covers.',inputSchema:S({collection_id:str('The collection bullet.'),items:{type:'array',items:S({title:str('Item title.'),traits:{type:'object',additionalProperties:{type:'string'}}},['title']),description:'Up to 100 items.'},...key},['collection_id','items'])},
 {name:'add_episode_list',scope:'write',description:'Add an episode or track list as checkboxes under a note in a TV, anime, podcast or album collection: groups such as "Season 1", "Season 2", "Specials", "Episodes", "Tracks" or "Disc 1", each with items like "S1E1 · Pilot · 20 Jan 2008" or "1. Airbag · 4:44". Existing items (matched by the text before the first " · ") and ticks are kept; the note gets a Watched or Listened count.',inputSchema:S({id:str('The show, anime, podcast or album note.'),groups:{type:'array',items:S({name:str('Season N, Specials, Episodes, Tracks or Disc N.'),items:{type:'array',items:{type:'string'}}},['name','items']),description:'Up to 40 groups, 2,000 items in all.'},...key},['id','groups'])},
 {name:'list_tags',scope:'read',description:'The tags in use (with counts), the owner\'s pinned tags, and RemoNook\'s system tags with what each does (#views, #traits, #review, #today, #MovieSearch…). Use it to tag notes the way the owner does.',inputSchema:S({})},
 {name:'list_templates',scope:'read',description:'The note templates available (built-in and the owner\'s), with the variables each one asks for.',inputSchema:S({})},
 {name:'apply_template',scope:'write',description:'Insert a note template (from list_templates) under a parent, filling its variables. {{date}} and {{time}} fill themselves.',inputSchema:S({template_id:str('From list_templates.'),parent_id:str('Where to insert it; omit for the top level.'),variables:{type:'object',additionalProperties:{type:'string'},description:'Values for the template variables, e.g. {"title":"Kickoff"}.'},...key},['template_id'])},
 {name:'add_calendar_event',scope:'write',description:'Add a dated reminder to the Calendar (birthday, exam, bill, appointment, renewal, travel, target…), optionally repeating, with a heads-up a number of days before.',inputSchema:S({title:str('What it is.'),date:str('YYYY-MM-DD.'),time:str('Optional local HH:mm.'),kind:{type:'string',enum:eventKinds.map(k=>k.id),description:'Default other.'},repeat:{type:'string',enum:['none','daily','weekly','monthly','yearly'],description:'Default: the kind\'s usual repeat.'},lead_days:int('Days of notice before (0–365).'),notes:str('Optional notes.'),...key},['title','date'])},
 {name:'add_image',scope:'write',description:'Add an image to the notes: a picture you generated or found. Pass image_base64 (PNG, JPEG, WebP or GIF; a data: URL also works) or an https image_url, up to 2 MB. It goes on a new bullet with the caption (under parent_id), or onto an existing bullet with attach_to. Images sync to the owner\'s devices and count toward their 20 MB attachment space.',inputSchema:S({image_base64:str('The image bytes as base64, or a data:image/… URL.'),image_url:str('An https address of the image (used when image_base64 is not given).'),caption:str('Text for the new bullet (e.g. what the image shows).'),parent_id:str('Where the new bullet goes; omit for the top level.'),position:int('Index among the parent\'s children (default: at the end).'),attach_to:str('Instead of a new bullet, add the image to this existing bullet.'),source_url:str('Optional page the image came from.'),credit:str('Optional credit, e.g. "Generated by ChatGPT".'),...key})},
 {name:'recent_changes',scope:'read',description:'What connected AI apps changed recently (newest first): tool, summary, bullet ids and time.',inputSchema:S({limit:int('Up to 50 (default 20).')})},
];
export const INSTRUCTIONS='RemoNook is an outliner: notes are nested bullets. Read with read_page/search before editing; every bullet line ends with <!-- id=… v=… -->. Edits must quote the version you read. Write new content with write_notes in Markdown. Deleted bullets go to Trash. Keep formatting written as <mark data-style="…">…</mark> unchanged unless asked. Structured notes: Traits are Name: value properties (set_traits); collections show items as grids or tables (create_collection, add_collection_items). Call list_tags before tagging so you reuse the owner\'s tags; system tags such as #views change how a bullet behaves. To add a picture you generated, use add_image.';

const clampInt=(v,min,max,def)=>Number.isInteger(v)?Math.max(min,Math.min(max,v)):def;
const need=(v,name)=>{if(typeof v!=='string'||!v.trim())fail(`${name} is required.`);return v;};
const live=(doc,id,what='Bullet')=>{const n=doc.tables.bullets.find(x=>x.id===id);if(!n)fail(`${what} ${id} was not found. It may have been deleted; search again.`,404);return n;};
const parentOf=(doc,id)=>{if(id===undefined||id===null||id==='')return null;const p=live(doc,id,'Parent');if(p.codeLanguage||p.blockStyle==='divider')fail('Notes cannot be added inside a code block or divider.');return p.mirrorSourceId||p.id;};
const titled=(idx,n)=>displayText(n.text).replace(/\s+/g,' ').slice(0,140)||'Untitled';
const pathOf=(doc,idx,n)=>notePath(doc.tables.bullets,n.parentId,idx)||'Top level';

/** Inserts new bullets under parent at position (default end), returning the updated nodes. */
function insertAt(nodes,created,parentId,position){
 let next=[...nodes,...created];const top=created.filter(n=>n.parentId===parentId),start=(index(nodes).children.get(parentId)||[]).length;
 if(Number.isInteger(position)&&position<start)top.forEach((n,i)=>{next=move(next,n.id,parentId,position+i);});
 else top.forEach((n,i)=>{next=next.map(x=>x.id===n.id?{...x,position:start+i}:x);});
 return next;
}
function contentFromMarkdown(md){
 const src=String(md);
 if(/^\s*(```|~~~|\|)/.test(src)||/^\s*-{3,}\s*$/.test(src)){const items=parseMarkdown(src);if(items.length!==1)fail('markdown must describe this one bullet. Use write_notes to add children.');return items[0];}
 const task=/^\s*\[([ xX])\]\s+/.exec(src),body=task?src.slice(task[0].length):src;
 return {...parseInline(body),taskState:task?task[1]===' '?'TODO':'DONE':'NONE'};
}
function trashEntry(doc,rootIds){
 const nodes=doc.tables.bullets,all=new Set();for(const id of rootIds)for(const d of descendants(nodes,id))all.add(d);
 const first=nodes.find(n=>n.id===rootIds[0]);
 return {all,entry:{id:crypto.randomUUID(),title:rootIds.length===1&&first?(first.text||'Empty bullet'):`${rootIds.length} bullets`,deletedAt:Date.now(),nodeCount:all.size,payload:JSON.stringify({nodes:nodes.filter(n=>all.has(n.id)),media:doc.tables.media.filter(m=>all.has(m.bulletId)),decks:doc.tables.decks.filter(d=>all.has(d.rootId))})}};
}

/** Runs a read tool (search, list_pages, read_page) on a document. `childCounts` gives child
 counts when the document is only part of the outline. */
export function readTool(doc,name,args,{revision=doc.revision,childCounts}={}){
 args=args&&typeof args==='object'?args:{};
 const idx=index(doc.tables.bullets),childCount=id=>childCounts?.[id]??(idx.children.get(id)||[]).length;
  if(name==='search'){
   const q=need(args.query,'query').trim(),match=searchMatcher(doc.tables.bullets,doc.tables.media||[],doc.web.noteTimes||{}),limit=clampInt(args.limit,1,50,20),hits=[];
   for(const n of doc.tables.bullets){if(hits.length>=limit)break;if(match(n,q))hits.push(n);}
   return {text:hits.length?hits.map(n=>`- ${bulletMarkdown(n).split('\n')[0]} <!-- id=${n.id} v=${bulletVersion(n)} -->\n  in: ${pathOf(doc,idx,n)}`).join('\n'):`No bullets match "${q}".`,structured:{revision,count:hits.length}};
  }
  if(name==='list_pages'){
   const parent=args.parent_id?live(doc,args.parent_id).id:null,kids=idx.children.get(parent)||[];
   return {text:kids.length?kids.map(n=>`- ${titled(idx,n)} <!-- id=${n.id} children=${childCount(n.id)}${n.kind!=='NOTE'?' kind='+n.kind:''}${n.mindmap?' mindmap':''} -->`).join('\n'):'No bullets here.',structured:{revision,count:kids.length}};
  }
  if(name==='list_tags'){
   const used=[...tagIndex(doc.tables.bullets).values()].sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key)),settings=sanitizeTagSettings(doc.web?.tags),pinned=Object.keys(settings).filter(k=>settings[k].pinned).sort();
   const lines=['Pinned: '+(pinned.length?pinned.map(k=>'#'+k).join(' '):'none'),'','In use:',...(used.length?used.slice(0,200).map(t=>`- #${t.label} (${t.count})`):['- none']),'','System tags (they change how a bullet behaves):',...SYSTEM_TAGS.map(t=>`- #${t.label}: ${t.about}`)];
   const supertags=superRegistry(doc).tags.map(t=>({id:t.id,tag:'#'+t.key,fields:effectiveSuper(doc,t.id).fields.map(f=>({id:f.id,name:f.name,type:f.type,required:!!f.required}))}));
   if(supertags.length)lines.push('','Supertags (applying one adds missing defaults and template content):',...supertags.map(t=>'- '+t.tag+': '+t.fields.map(f=>f.name+' ('+f.type+')').join(', ')));
   return {text:lines.join('\n'),structured:{revision,pinned,used:used.length,...(supertags.length?{supertags}:{})}};
  }
  if(name==='list_templates'){
   const list=noteTemplates(doc);
   return {text:list.map(t=>`- ${t.name} <!-- template_id=${t.id} -->${t.description?': '+t.description:''}${(()=>{const v=templateVariables(t).filter(x=>x!=='date'&&x!=='time');return v.length?` · variables: ${v.join(', ')}`:'';})()}`).join('\n')||'No templates.',structured:{revision,count:list.length}};
  }
  if(name==='read_page'){
   const root=args.id?live(doc,args.id):null,out=outlineMarkdown(idx,root?root.id:null,{offset:clampInt(args.offset,0,1e6,0),maxNodes:clampInt(args.max_bullets,1,LIMITS.read,200)});
   const head=root?`# ${titled(idx,root)} <!-- id=${root.id} v=${bulletVersion(root)} -->\nPath: ${pathOf(doc,idx,root)}\n\n`:'# All notes\n\n';
   return {text:head+(out.markdown||'(no bullets under it)')+(out.next_offset!==null?`\n\n…more: call read_page again with offset ${out.next_offset}.`:''),structured:{revision,count:out.count,next_offset:out.next_offset}};
  }
 fail(`Unknown tool ${name}.`,404);
}

/** Pure workspace change for a write tool: returns {doc, result:{summary, ids, text}}. */
export function applyTool(doc,name,args,{image,snapshot}={}){
 args=withEmojiArgs(args);
 const nodes=doc.tables.bullets,makeId=()=>crypto.randomUUID();
 // Every change also keeps Watched/Listened counts in step with ticked episodes and tracks.
 const done=(next,summary,ids,text,extra={})=>{const structured=applySupertags(next,ids||[]);return {doc:registerEmojis(syncListProgress(doc,structured===next?next:withNodes(structured,structured.tables.bullets),makeId)),result:{summary,ids,text},...extra};};
 if(name==='write_notes'){
  const parent=parentOf(doc,args.parent_id),items=parseMarkdown(need(args.markdown,'markdown'));
  if(!items.length)fail('markdown has no content.');
  const created=itemsToBullets(items,parent,makeId,bullet),next=withNodes(doc,insertAt(nodes,created,parent,args.position));
  const idx=index(next.tables.bullets);
  return done(next,`Added ${created.length} bullet${created.length===1?'':'s'}`,created.map(n=>n.id),`Added ${created.length} bullet${created.length===1?'':'s'}:\n${created.filter(n=>n.parentId===parent).map(n=>`- ${titled(idx,n)} <!-- id=${n.id} -->`).join('\n')}`);
 }
 if(name==='write_mindmap'){
  const items=parseMarkdown(need(args.markdown,'markdown'));if(!items.length)fail('markdown has no branches.');
  let next=nodes,root;
  if(args.root_id){root=live(doc,args.root_id);if(root.mirrorSourceId)root=live(doc,root.mirrorSourceId);if(root.codeLanguage||root.blockStyle==='divider')fail('A code block or divider cannot be a mindmap.');}
  else{const t=parseInline(need(args.title,'title or root_id')),parent=parentOf(doc,args.parent_id);root=bullet(makeId(),{parentId:parent,text:t.text,formatting:t.formatting});next=insertAt(next,[root],parent,undefined);}
  const created=itemsToBullets(items,root.id,makeId,bullet);if(created.length+(args.root_id?0:1)>LIMITS.create)fail(`At most ${LIMITS.create} bullets per call.`);
  next=insertAt(next,created,root.id,undefined).map(n=>n.id===root.id?{...n,mindmap:true}:n);
  const after=withNodes(doc,next),idx=index(after.tables.bullets),count=created.length;
  return done(after,`Added a mindmap with ${count} branch${count===1?'':'es'}`,[root.id,...created.map(n=>n.id)],`Mindmap "${titled(idx,after.tables.bullets.find(n=>n.id===root.id))}" <!-- id=${root.id} --> now has ${count} branch${count===1?'':'es'} under it. It shows in Mindmaps.`);
 }
 if(name==='update_note'){
  const n=live(doc,need(args.id,'id'));
  if(n.mirrorSourceId)fail(`This bullet mirrors ${n.mirrorSourceId}. Edit that one instead.`);
  if(args.version!==bulletVersion(n))fail('This bullet changed since you read it. Read it again with read_page, then retry with the new version.',409,{code:'VERSION_CONFLICT'});
  let patch={};
  if(args.markdown!==undefined){const c=contentFromMarkdown(args.markdown);patch={...patch,text:c.text,formatting:c.formatting,taskState:c.taskState??n.taskState,...(c.codeLanguage!==undefined?{codeLanguage:c.codeLanguage}:{}),...(c.blockStyle?{blockStyle:c.blockStyle}:{})};}
  if(typeof args.mindmap==='boolean')patch.mindmap=args.mindmap||undefined;
  if(typeof args.collapsed==='boolean')patch.collapsed=args.collapsed;
  if(typeof args.due_date==='string'){if(args.due_date&&!/^\d{4}-\d{2}-\d{2}$/.test(args.due_date))fail('due_date must be YYYY-MM-DD.');patch.dueDate=args.due_date;}
  if(args.task_state!==undefined){if(!['NONE','TODO','DONE'].includes(args.task_state))fail('Invalid task_state.');patch.taskState=args.task_state;}
  for(const [arg,field]of [['task_repeat','taskRepeat'],['task_start_time','taskStartTime'],['task_block_minutes','taskBlockMinutes'],['scheduled_date','scheduledDate'],['task_planning','taskPlanning'],['task_priority','taskPriority'],['task_duration_minutes','taskDurationMinutes']])if(args[arg]!==undefined){if(args[arg]===null||!validTaskField(field,args[arg]))fail('Invalid '+arg+'.');patch[field]=args[arg];}
  if(!Object.keys(patch).length&&!args.refresh_repeat)fail('Nothing to change: pass note content or task planning fields.');
  const updated=configureTaskRepeat(n,patch,{refreshRepeat:!!args.refresh_repeat,doc});if(updated.mindmap===undefined)delete updated.mindmap;
  const next=withNodes(doc,nodes.map(x=>x.id===n.id?updated:x));
  return done(next,'Updated 1 bullet',[n.id],`Updated. New version: ${bulletVersion(next.tables.bullets.find(x=>x.id===n.id))}`);
 }
 if(name==='move_notes'){
  const list=[...new Set(Array.isArray(args.ids)?args.ids:[])];if(!list.length||list.length>LIMITS.delete)fail(`Pass 1–${LIMITS.delete} ids.`);
  const parent=args.parent_id===null?null:parentOf(doc,args.parent_id);let next=nodes,at=Number.isInteger(args.position)?args.position:Infinity;
  for(const id of list){live(doc,id);if(parent&&descendants(next,id).has(parent))fail('A bullet cannot move inside itself.');const count=(index(next).children.get(parent)||[]).filter(x=>x.id!==id).length;next=move(next,id,parent,Math.min(at,count));if(at!==Infinity)at++;}
  return done(withNodes(doc,next),`Moved ${list.length} bullet${list.length===1?'':'s'}`,list);
 }
 if(name==='delete_notes'){
  const list=[...new Set(Array.isArray(args.ids)?args.ids:[])].map(id=>{const n=live(doc,id);return n.mirrorSourceId&&n.mirrorRootId!==id?n.mirrorSourceId:id;});
  if(!list.length)fail('Pass the ids to delete.');
  const {all,entry}=trashEntry(doc,list);if(all.size>LIMITS.delete)fail(`That would delete ${all.size} bullets. Delete at most ${LIMITS.delete} per call (smaller branches first).`);
  const next=withNodes(doc,nodes.filter(n=>!all.has(n.id)));next.tables={...next.tables,trash:[...doc.tables.trash,entry]};
  return done(next,`Moved ${all.size} bullet${all.size===1?'':'s'} to Trash`,[...all],`Moved ${all.size} bullet${all.size===1?'':'s'} to Trash. The owner can restore them from Trash.`);
 }
 if(name==='create_flashcards'){
  const parent=parentOf(doc,args.parent_id),cards=Array.isArray(args.cards)?args.cards:[];if(!cards.length||cards.length>100)fail('Pass 1–100 cards.');
  const created=[];
  cards.forEach((c,i)=>{const q=parseInline(need(c?.question,`cards[${i}].question`)),qid=makeId();created.push(bullet(qid,{parentId:parent,position:i,text:q.text,formatting:q.formatting,kind:'QUESTION'}));created.push(...itemsToBullets(parseMarkdown(need(c?.answer,`cards[${i}].answer`)),qid,makeId,bullet));});
  if(created.length>LIMITS.create)fail(`At most ${LIMITS.create} bullets per call.`);
  const next=withNodes(doc,insertAt(nodes,created,parent,undefined));
  return done(next,`Created ${cards.length} flashcard${cards.length===1?'':'s'}`,created.filter(n=>n.kind==='QUESTION').map(n=>n.id));
 }
 if(name==='create_mcqs'){
  const parent=parentOf(doc,args.parent_id),qs=Array.isArray(args.questions)?args.questions:[];if(!qs.length||qs.length>50)fail('Pass 1–50 questions.');
  const created=[],plan=[];
  qs.forEach((q,i)=>{const opts=Array.isArray(q?.options)?q.options:[];if(opts.length!==4||opts.some(o=>typeof o!=='string'||!o.trim()))fail(`questions[${i}] needs exactly four non-empty options.`);if(!Number.isInteger(q.correct_index)||q.correct_index<0||q.correct_index>3)fail(`questions[${i}].correct_index must be 0–3.`);
   const qt=parseInline(need(q.question,`questions[${i}].question`)),qid=makeId(),optionIds=opts.map(()=>makeId());created.push(bullet(qid,{parentId:parent,position:i,text:qt.text,formatting:qt.formatting}));
   opts.forEach((o,k)=>{const ot=parseInline(o);created.push(bullet(optionIds[k],{parentId:qid,position:k,text:ot.text,formatting:ot.formatting}));});plan.push({qid,correct:optionIds[q.correct_index],explanation:typeof q.explanation==='string'?q.explanation:''});});
  let next=withNodes(doc,insertAt(nodes,created,parent,undefined));for(const p of plan)next=configureMcq(next,p.qid,{correctOptionId:p.correct,explanation:p.explanation});next=withNodes(next,next.tables.bullets);
  return done(next,`Created ${qs.length} multiple-choice question${qs.length===1?'':'s'}`,plan.map(p=>p.qid));
 }
 if(name==='set_traits'){
  const n=live(doc,need(args.id,'id')),id=n.mirrorSourceId||n.id,entries=Object.entries(args.traits&&typeof args.traits==='object'?args.traits:{});
  if(!entries.length||entries.length>40)fail('Pass 1–40 traits.');
  let next=doc;
  for(const [k,v] of entries){
   if(v===null){const row=noteTraits(next,id).find(t=>!t.duplicate&&t.key.toLocaleLowerCase()===String(k).trim().toLocaleLowerCase());if(row)next=withNodes(next,next.tables.bullets.filter(b=>b.id!==row.id));continue;}
   if(typeof v!=='string'||v.length>2000)fail(`The value of ${k} must be text (up to 2,000 characters).`);
   try{next=setNoteTrait(next,id,k,v.trim(),makeId);}catch(e){fail(e.message);}
  }
  return done(next,`Set ${entries.length} Trait${entries.length===1?'':'s'}`,[id],`Set ${entries.length} Trait${entries.length===1?'':'s'} on <!-- id=${id} -->.`);
 }
 if(name==='create_collection'){
  const t=parseInline(need(args.title,'title').replace(/\s*#views\b/gi,'')),parent=parentOf(doc,args.parent_id),id=makeId();
  const root=bullet(id,{parentId:parent,text:(t.text.trim()+' #views').trim(),formatting:t.formatting});
  let next=withNodes(doc,insertAt(nodes,[root],parent,undefined));
  const kind=args.kind&&args.kind!=='none'?args.kind:'';if(kind&&!TRAIT_RECIPES[kind])fail('Unknown kind.');
  if(kind)next=setTraitView(next,id,{recipe:kind},makeId);
  next=setBulletView(next,id,BULLET_VIEWS.includes(args.layout)&&args.layout!=='outline'?args.layout:'grid');
  return done(next,'Created a collection',[id],`Created the collection <!-- id=${id} -->${kind?` with the ${kind} recipe (${TRAIT_RECIPES[kind].join(', ')})`:''}. Add items with add_collection_items.`);
 }
 if(name==='add_collection_items'){
  const col=live(doc,need(args.collection_id,'collection_id')),cid=col.mirrorSourceId||col.id,items=Array.isArray(args.items)?args.items:[];
  if(!items.length||items.length>100)fail('Pass 1–100 items.');
  let recipe='';try{recipe=traitView(doc,cid).recipe;}catch{}
  let next=doc;const created=[];
  for(const [i,it] of items.entries()){
   const title=parseInline(need(it?.title,`items[${i}].title`)),r=newCollectionItem(next,cid,TRAIT_RECIPES[recipe]||[],makeId);
   next=withNodes(r.doc,r.doc.tables.bullets.map(b=>b.id===r.id?{...b,text:title.text,formatting:title.formatting}:b));
   for(const [k,v] of Object.entries(it.traits&&typeof it.traits==='object'?it.traits:{}).slice(0,40)){if(typeof v!=='string')continue;try{next=setNoteTrait(next,r.id,k,v.trim().slice(0,2000),makeId);}catch(e){fail(`items[${i}]: ${e.message}`);}}
   created.push(r.id);
  }
  if(next.tables.bullets.length-nodes.length>LIMITS.create)fail(`At most ${LIMITS.create} bullets per call.`);
  return done(next,`Added ${created.length} item${created.length===1?'':'s'}`,created,`Added ${created.length} item${created.length===1?'':'s'} to <!-- id=${cid} -->:\n${created.map(id=>`- <!-- id=${id} -->`).join('\n')}`);
 }
 if(name==='add_episode_list'){
  const n=live(doc,need(args.id,'id')),id=n.mirrorSourceId||n.id,groups=Array.isArray(args.groups)?args.groups:[];
  if(!groups.length||groups.length>40)fail('Pass 1–40 groups.');
  let total=0;for(const [i,g] of groups.entries()){if(!isListContainer(g?.name))fail(`groups[${i}].name must be Season N, Specials, Episodes, Tracks or Disc N.`);if(!Array.isArray(g.items)||g.items.some(x=>typeof x!=='string'||!x.trim()||x.length>300))fail(`groups[${i}].items must be non-empty text.`);total+=g.items.length;}
  if(total>2000)fail('At most 2,000 items per call.');
  const kind=listKindOf(doc,id)||(groups.some(g=>/^(Tracks|Disc)/.test(g.name))?'album':'tv');
  const r=mergeList(doc,id,kind,groups.map(g=>({name:g.name.trim(),items:g.items.map(text=>({text:text.trim()}))})),makeId);
  return done(r.doc,`Added ${r.added} list item${r.added===1?'':'s'}`,[id],`Added ${r.added} item${r.added===1?'':'s'} under <!-- id=${id} -->${r.added<total?` (${total-r.added} were already there)`:''}. Its ${PROGRESS[kind]?.trait||'progress'} count is kept up to date as boxes are ticked.`);
 }
 if(name==='apply_template'){
  const parent=parentOf(doc,args.parent_id),vars=Object.fromEntries(Object.entries(args.variables&&typeof args.variables==='object'?args.variables:{}).filter(([,v])=>typeof v==='string'));
  let r;try{r=instantiateNoteTemplate(doc,need(args.template_id,'template_id'),parent,vars,makeId);}catch(e){fail(e.message);}
  return done(r.doc,`Inserted a template (${r.count} bullets)`,[r.id],`Inserted ${r.count} bullets <!-- id=${r.id} -->.`);
 }
 if(name==='add_calendar_event'){
  const kind=eventKinds.find(k=>k.id===(args.kind||'other'));if(!kind)fail('Unknown kind.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(args.date||'')))fail('date must be YYYY-MM-DD.');
  if(args.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(args.time))fail('time must be HH:mm.');
  const lead=Number.isInteger(args.lead_days)?args.lead_days:kind.lead;if(lead<0||lead>365)fail('lead_days must be 0–365.');
  const id=makeId();let next;
  try{next=saveCalendarEvent(doc,{title:need(args.title,'title').slice(0,200),kind:kind.id,date:args.date,time:args.time||'',repeat:args.repeat||kind.repeat,leadDays:lead,notes:typeof args.notes==='string'?args.notes.slice(0,2000):''},()=>id);}catch(e){fail(e.message);}
  return done(next,'Added a calendar reminder',[id],`Added "${args.title}" on ${args.date}${args.time?' at '+args.time:''} to the Calendar.`);
 }
 if(name==='add_image'){
  if(!image)fail('Pass image_base64 or image_url.');
  const media={id:makeId(),fileName:image.fileName,mimeType:image.mimeType,sourceUrl:typeof args.source_url==='string'&&/^https?:\/\//.test(args.source_url)?args.source_url.slice(0,2000):'',credit:typeof args.credit==='string'?args.credit.slice(0,200):'AI app',licenseUrl:''};
  let next=nodes,target;
  if(args.attach_to){const n=live(doc,args.attach_to);if(n.codeLanguage||n.blockStyle==='divider')fail('Images cannot go on a code block or divider.');target=n.mirrorSourceId||n.id;}
  else{const parent=parentOf(doc,args.parent_id),c=parseInline(typeof args.caption==='string'&&args.caption.trim()?args.caption.trim().slice(0,500):'Image');target=makeId();next=insertAt(nodes,[bullet(target,{parentId:parent,text:c.text,formatting:c.formatting})],parent,args.position);}
  const after=withNodes(doc,next);after.tables={...after.tables,media:[...(doc.tables.media||[]),{...media,bulletId:target}]};
  return done(after,'Added an image',[target],`Added the image to <!-- id=${target} -->.`,{assets:[{path:'media/'+image.fileName,hash:image.hash,size:image.size,type:image.mimeType}]});
 }
 if(name==='clip'){
  const url=bookmarkUrl(need(args.url,'url')),kind=['page','selection','link'].includes(args.kind)?args.kind:fail('kind must be page, selection or link.');
  const clean=v=>typeof v==='string'?v.replace(/\u0000/g,'').trim():'';
  const title=(clean(args.title)||new URL(url).hostname).replace(/\s+/g,' ').slice(0,300);
  const selection=clean(args.selection).slice(0,20000),note=clean(args.note).slice(0,5000);
  if(kind==='selection'&&!selection)fail('selection is required for kind "selection".');
  let next=ensureInbox(doc);const noteId=makeId();
  const kids=[`Source: ${url}`,...selection.split(/\n\s*\n|\r?\n/).map(p=>p.replace(/\s+/g,' ').trim()).filter(Boolean).slice(0,60),...(note?[note]:[])];
  const inboxKids=next.tables.bullets.filter(n=>n.parentId===INBOX_ID);
  const added=[bullet(noteId,{parentId:INBOX_ID,position:inboxKids.reduce((m,n)=>Math.max(m,n.position),-1)+1,text:title}),...kids.map((t,i)=>bullet(makeId(),{parentId:noteId,position:i,text:t}))];
  next=withNodes(next,[...next.tables.bullets,...added]);
  let bookmarkId='',copy=false;
  if(kind!=='selection'){
   const r=addBookmark(next,url);next=r.doc;bookmarkId=r.bookmark.id;
   const tags=Array.isArray(args.tags)?args.tags.filter(t=>typeof t==='string'&&t.trim()).map(t=>t.trim().replace(/^#/,'').slice(0,40)).slice(0,20):[];
   next=patchBookmark(next,bookmarkId,{title,...(tags.length?{tags:[...new Set([...(r.bookmark.tags||[]),...tags])]}:{})});
   if(kind==='page'&&snapshot){copy=true;next=refreshBookmark(next,bookmarkId,{snapshotHash:snapshot.hash,snapshotSize:snapshot.size,capturedAt:snapshot.capturedAt||Date.now(),excerpt:snapshot.excerpt||'',readingMinutes:snapshot.readingMinutes||undefined});}
   const b=next.web.bookmarks[bookmarkId];
   // The Inbox note opens the saved page (and its reader copy) like a bookmark note.
   next={...next,web:{...next.web,bookmarkSources:{...next.web.bookmarkSources,[noteId]:{bookmarkId,url:b.url,title:b.title,...(b.snapshotHash?{snapshotHash:b.snapshotHash}:{})}}}};
  }
  const what=kind==='selection'?'the selection':kind==='link'?'the link':copy?'the page with a reader copy':'the page';
  return done(next,'Clipped to Inbox',[noteId,...(bookmarkId?[bookmarkId]:[])],`Saved ${what} to the Inbox <!-- id=${noteId} -->${bookmarkId?` and Bookmarks (id ${bookmarkId})`:''}.`);
 }
 if(name==='add_bookmark'){
  bookmarkUrl(need(args.url,'url'));let {doc:next,bookmark}=addBookmark(doc,args.url);
  const tags=Array.isArray(args.tags)?args.tags.filter(t=>typeof t==='string'&&t.trim()).map(t=>t.trim().replace(/^#/,'').slice(0,40)).slice(0,20):[];
  const patch={...(typeof args.title==='string'&&args.title.trim()?{title:args.title.trim().slice(0,300)}:{}),...(tags.length?{tags:[...new Set([...(bookmark.tags||[]),...tags])]}:{})};
  if(Object.keys(patch).length)next=patchBookmark(next,bookmark.id,patch);
  if(typeof args.note==='string'&&args.note.trim()){next=bookmarkNote(next,next.web.bookmarks[bookmark.id],args.note.trim().slice(0,5000));next=withNodes(next,next.tables.bullets);}
  return done(next,'Saved a bookmark',[bookmark.id],`Saved to Bookmarks (id ${bookmark.id}). The page text is captured the next time RemoNook opens it.`);
 }
 fail(`Unknown tool ${name}.`,404);
}

/* ---------- Images from AI apps (add_image) ---------- */
export const IMAGE_LIMIT=2*1024*1024;
const IMAGE_TYPES=[['image/png','png',b=>b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47],['image/jpeg','jpg',b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff],['image/gif','gif',b=>b[0]===0x47&&b[1]===0x49&&b[2]===0x46],['image/webp','webp',b=>b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50]];
/** Bytes from image_base64 (plain base64 or a data:image/…;base64 URL), or null when it was not given. */
export function imageBytesFromArgs(args){
 const raw=typeof args?.image_base64==='string'?args.image_base64.trim():'';if(!raw)return null;
 const b64=raw.startsWith('data:')?(/^data:image\/[a-z0-9.+-]+;base64,(.*)$/is.exec(raw)?.[1]||fail('image_base64 must be base64, or a data:image/…;base64 URL.')):raw;
 const clean=b64.replace(/\s+/g,'');if(clean.length>Math.ceil(IMAGE_LIMIT/3)*4+8)fail(`The image is larger than ${IMAGE_LIMIT/1048576} MB. Send a smaller or JPEG version.`,413);
 if(!/^[A-Za-z0-9+/_-]+={0,2}$/.test(clean))fail('image_base64 is not valid base64.');
 const bin=atob(clean.replace(/-/g,'+').replace(/_/g,'/')),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return bytes;
}
/** Checks real image bytes (by their signature, not the declared type) and names the file by its SHA-256. */
export async function prepareImage(bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.length)fail('The image is empty.');
 if(bytes.length>IMAGE_LIMIT)fail(`The image is ${(bytes.length/1048576).toFixed(1)} MB; RemoNook keeps images up to ${IMAGE_LIMIT/1048576} MB. Send a smaller or JPEG version.`,413);
 const type=IMAGE_TYPES.find(([,,test])=>test(bytes));if(!type)fail('That is not a PNG, JPEG, WebP or GIF image.');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 return {bytes,hash,size:bytes.length,mimeType:type[0],fileName:`ai-${hash.slice(0,24)}.${type[1]}`};
}
/** Downloads an https image_url with a size cap; used when image_base64 is not given. */
export async function fetchImageUrl(url,fetcher=fetch){
 let u;try{u=new URL(String(url||''));}catch{fail('image_url must be an https address.');}
 if(u.protocol!=='https:')fail('image_url must be an https address.');
 let r;try{r=await fetcher(u.href,{redirect:'follow',credentials:'omit',headers:{accept:'image/*'}});}catch{fail('Could not download image_url. Send the image as image_base64 instead.');}
 if(!r.ok)fail(`Could not download image_url (${r.status}). Send the image as image_base64 instead.`);
 const declared=Number(r.headers.get('content-length')||0);if(declared>IMAGE_LIMIT)fail(`The image is larger than ${IMAGE_LIMIT/1048576} MB. Send a smaller or JPEG version.`,413);
 const reader=r.body?.getReader?.();if(!reader)return new Uint8Array(await r.arrayBuffer());
 const parts=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>IMAGE_LIMIT){reader.cancel().catch(()=>{});fail(`The image is larger than ${IMAGE_LIMIT/1048576} MB. Send a smaller or JPEG version.`,413);}parts.push(value);}
 const out=new Uint8Array(size);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;
}

