import test from 'node:test';
import assert from 'node:assert/strict';
import {archive, empty, parseArchive, withNodes} from './.build/data.mjs';
import {bullet, flashcardSources} from '../src/domain.mjs';
import {snapshotIndex} from '../src/outline-snapshot.mjs';
import {makePage, pageScope, pageFlashcard} from '../src/pages.mjs';
import {applyDocument, mergeUpdates, projectBuckets} from '../src/sync-buckets.mjs';
import {instantiateNoteTemplate, saveNoteTemplate} from '../src/note-templates.mjs';
import {pagePassage, findPagePassage, readPageCardSource} from '../src/page-passages.mjs';
import {exportPortable, preparePortable, applyPortable} from '../src/note-portability.mjs';

function fixture() {
  const existing = [bullet('shelf', {text: 'Projects'}), bullet('outline', {parentId: 'shelf', text: 'Outline'})];
  const ids = ['page', 'body'];
  const {id, nodes} = makePage(existing, snapshotIndex(existing), 'shelf', () => ids.shift());
  assert.equal(id, 'page');
  return withNodes(empty(), nodes.map(node => node.id==='body' ? {...node, text:'# First\n\nA paragraph.\n\n# Last'} : node));
}

test('Pages keep title and body together in a full backup and resolve body search results to the Page', async () => {
  const original = fixture();
  const {doc} = await parseArchive(await archive(original, new Map()));
  const idx = snapshotIndex(doc.tables.bullets);
  assert.deepEqual(idx.children.get('shelf').map(node => node.id), ['outline', 'page']);
  assert.equal(idx.byId.get('page').pageRole, 'page');
  assert.equal(idx.byId.get('body').pageRole, 'body');
  assert.equal(idx.byId.get('body').text, '# First\n\nA paragraph.\n\n# Last');
  assert.equal(pageScope(idx, 'body'), 'page');
  await assert.rejects(archive(original, new Map(), true), /Pages require a full RemoNook backup/);
});

test('Concurrent page changes merge through the existing bullet text CRDT', () => {
  const original = fixture();
  const initial = applyDocument(new Map(), empty(), original, {clientID: 81});
  const edit = (find, replacement, clientID) => {
    const changed = structuredClone(original);
    const body = changed.tables.bullets.find(node => node.id==='body');
    body.text = body.text.replace(find, replacement);
    return applyDocument(initial.states, original, changed, {clientID});
  };
  const a = edit('First','Getting started',82);
  const b = edit('Last','Appendix',83);
  for (const state of [mergeUpdates(a.states,b.updates),mergeUpdates(b.states,a.updates)]) {
    const {doc} = projectBuckets(state);
    assert.equal(doc.tables.bullets.find(node=>node.id==='body').text, '# Getting started\n\nA paragraph.\n\n# Appendix');
    assert.equal(doc.tables.bullets.find(node=>node.id==='page').pageRole, 'page');
  }
});

test('Text-only page templates retain the Page type and body', () => {
  const original = fixture();
  let id = 0;
  const make = () => 'template-' + (++id);
  const saved = saveNoteTemplate(original, 'page', 'Project document', make);
  const result = instantiateNoteTemplate(saved.doc, saved.id, 'shelf', {}, make);
  const idx = snapshotIndex(result.doc.tables.bullets);
  assert.equal(idx.byId.get(result.id).pageRole, 'page');
  assert.equal(idx.children.get(result.id)[0].pageRole, 'body');
  assert.equal(idx.children.get(result.id)[0].text, '# First\n\nA paragraph.\n\n# Last');
});

test('A page selection creates one study question and retains its source in backups', async () => {
  const original=fixture();
  const body=original.tables.bullets.find(row=>row.id==='body');
  const start=body.text.indexOf('A paragraph.');
  const passage=pagePassage(body.text,start,start+'A paragraph.'.length);
  const created=pageFlashcard(original.tables.bullets,snapshotIndex(original.tables.bullets),'page','quiz','What was written?',passage);
  const retry=pageFlashcard(created,snapshotIndex(created),'page','quiz','What was written?',passage);
  assert.equal(retry,created);
  const next=withNodes(original,created);
  const {doc}=await parseArchive(await archive(next,new Map()));
  const [card]=flashcardSources(doc.tables.bullets, doc.tables.decks);
  assert.equal(card.id,'quiz');
  assert.equal(card.answerRows[0].node.text,'A paragraph.');
  const source=readPageCardSource(card.node.pageCardSource);
  assert.equal(source.pageId,'page');
  assert.equal(source.exact,'A paragraph.');

  const exported=await exportPortable(next,new Map());
  const prepared=await preparePortable(new File([exported.blob],'page.zip'));
  const imported=applyPortable(empty(),prepared);
  const copied=imported.tables.bullets.find(node=>node.kind==='QUESTION');
  const copiedSource=readPageCardSource(copied.pageCardSource);
  assert.equal(copiedSource.pageId,copied.parentId);
  assert.notEqual(copiedSource.pageId,source.pageId);
});

test('Page source passages follow edits and use context to resolve repeated text', () => {
  const original='Notes about metals: Heat rises. Notes about gases: Heat rises. Continue here.';
  const start=original.lastIndexOf('Heat rises.');
  const anchor=pagePassage(original,start,start+'Heat rises.'.length);
  const edited='Introduction. '+original;
  assert.deepEqual(findPagePassage(edited,anchor),{start:start+14,end:start+25});
  assert.equal(findPagePassage('Heat rises. Heat rises.',{exact:'Heat rises.',prefix:'',suffix:''}),null);
  assert.equal(findPagePassage('Heat falls.',anchor),null);
});

// ── Phase 3 · advanced blocks (src/page-blocks.ts) ────────────────────────────────────────────────────────────
// Real Tiptap and Markdown in a simulated browser document: what a page stores must survive editing unchanged.
import {JSDOM} from 'jsdom';
import {build as bundle} from 'esbuild';
const phase3=(async()=>{
  const dom=new JSDOM('<div id="host"></div>',{url:'http://localhost',pretendToBeVisual:true});
  for(const k of ['window','document','DOMParser','Node','HTMLElement','navigator','getComputedStyle','MutationObserver'])
    Object.defineProperty(globalThis,k,{value:k==='getComputedStyle'?dom.window.getComputedStyle.bind(dom.window):dom.window[k],configurable:true});
  if(!dom.window.document.createRange().getClientRects)dom.window.Range.prototype.getClientRects=()=>[];
  if(!dom.window.document.createRange().getBoundingClientRect)dom.window.Range.prototype.getBoundingClientRect=()=>({top:0,left:0,right:0,bottom:0,width:0,height:0});
  dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
  await bundle({stdin:{contents:"export * from './src/page-blocks.ts';export {pageText} from './src/page-passage-decoration.ts';",resolveDir:process.cwd(),loader:'ts'},
    bundle:true,packages:'external',outfile:'tests/.build/page-blocks.mjs',format:'esm',platform:'node',loader:{'.css':'empty'},logLevel:'error'});
  const blocks=await import('./.build/page-blocks.mjs');
  const {MarkdownManager,Markdown}=await import('@tiptap/markdown');
  const {Editor}=await import('@tiptap/core');
  const manager=new MarkdownManager({markedOptions:{gfm:true},extensions:blocks.pageContentExtensions()});
  const editor=markdown=>new Editor({element:dom.window.document.createElement('div'),extensions:[...blocks.pageContentExtensions(),Markdown.configure({markedOptions:{gfm:true}})],content:markdown,contentType:'markdown'});
  return {blocks,manager,editor,roundTrip:md=>manager.serialize(manager.parse(md))};
})();

const everyBlock=`# Plan

> [!TIP]
> Start with the **outline**.

> A plain quote stays a quote.

<div align="center">

## Centered heading

</div>

<div align="right" data-indent="1">

Right and indented

</div>

<div data-indent="3">

Deep indent

</div>

| Step | Owner |
| ---- | ----- |
| One  | Sam   |

<img src="https://example.com/a.png" alt="A &quot;quoted&quot; diagram" width="75%" data-align="right">

![Plain](https://example.com/b.png)

- [ ] Ship it`;

test('Phase 3 blocks survive Markdown save and reload unchanged', async()=>{
  const {roundTrip,manager}=await phase3;
  const once=roundTrip(everyBlock);
  assert.equal(roundTrip(once),once,'A second save writes the same Markdown');
  assert.equal(once.replace(/\n{3,}/g,'\n\n'),everyBlock,'Every new block writes the documented syntax (tables keep their usual spacing)');
  const types=manager.parse(everyBlock).content.map(n=>n.type);
  assert.deepEqual(types,['heading','callout','blockquote','heading','paragraph','paragraph','table','image','image','taskList']);
  for(const type of ['NOTE','TIP','IMPORTANT','WARNING','CAUTION']){
    const md=`> [!${type}]\n> Body`;
    assert.equal(roundTrip(md),md);
    assert.equal(manager.parse(md).content[0].attrs.type,type.toLowerCase());
  }
  assert.equal(roundTrip('> [!NOTE] Title on the first line\n> Body'),'> [!NOTE]\n> Title on the first line\n> Body','A same-line title stays inside the callout');
  assert.equal(manager.parse('> [!UNKNOWN]\n> x').content[0].type,'blockquote','Unknown alert types stay quotes');
});

test('Pages without Phase 3 blocks save exactly as before', async()=>{
  const {manager}=await phase3;
  const {MarkdownManager}=await import('@tiptap/markdown');
  const StarterKit=(await import('@tiptap/starter-kit')).default,{TableKit}=await import('@tiptap/extension-table');
  const Image=(await import('@tiptap/extension-image')).default,{TaskList,TaskItem}=await import('@tiptap/extension-list');
  const before=new MarkdownManager({markedOptions:{gfm:true},extensions:[StarterKit.configure({undoRedo:false}),TaskList,TaskItem.configure({nested:true}),TableKit,Image]});
  for(const md of ['# First\n\nA paragraph.\n\n# Last','Text with **bold**, *italic*, `code` and a [link](https://example.com).\n\n> Quote\n\n1. One\n2. Two\n\n```js\nlet a=1\n```\n\n---\n\n| a | b |\n|---|---|\n| 1 | 2 |','![x](https://example.com/x.png)\n\n- [x] done\n  - [ ] nested'])
    assert.equal(manager.serialize(manager.parse(md)),before.serialize(before.parse(md)));
});

test('Phase 3 commands: alignment, indentation, callouts, image layout and block moves', async()=>{
  const {editor,blocks}=await phase3;
  const e=editor('First\n\nSecond\n\nThird');
  const text=()=>blocks.pageText(e.state.doc);
  const plain=text();
  e.commands.setTextSelection(10);                       // inside "Second"
  assert.ok(e.commands.setBlockAlign('center'));
  assert.ok(e.commands.changeIndent(1));
  assert.ok(e.commands.changeIndent(5));
  assert.match(e.getMarkdown(),/<div align="center" data-indent="3">\n\nSecond\n\n<\/div>/,'Indent stops at three levels');
  assert.equal(text(),plain,'Layout never changes the text flashcards anchor on');
  assert.ok(e.commands.changeIndent(-3));assert.ok(e.commands.setBlockAlign(null));
  assert.equal(e.getMarkdown(),'First\n\nSecond\n\nThird');
  assert.ok(e.commands.moveBlock(-1));
  assert.equal(e.getMarkdown(),'Second\n\nFirst\n\nThird');
  assert.equal(e.state.selection.$from.parent.textContent,'Second','The caret moves with its block');
  assert.equal(e.commands.moveBlock(-1),false,'The first block cannot move up');
  assert.ok(e.commands.moveBlock(1));assert.ok(e.commands.moveBlock(1));
  assert.equal(e.getMarkdown(),'First\n\nThird\n\nSecond');
  assert.ok(blocks.moveTopBlock(e,2,0));
  assert.equal(e.getMarkdown(),'Second\n\nFirst\n\nThird','Dragging a block drops it before the target');
  assert.equal(text().split(/\s+/).sort().join(),plain.split(/\s+/).sort().join(),'Moving keeps every word');
  e.commands.setTextSelection(3);
  assert.ok(e.commands.setCallout('warning'));
  assert.match(e.getMarkdown(),/^> \[!WARNING\]\n> Second/);
  assert.ok(e.commands.setCallout('tip'));assert.match(e.getMarkdown(),/^> \[!TIP\]/,'Changing the type keeps one callout');
  assert.ok(e.commands.unsetCallout());assert.equal(e.getMarkdown(),'Second\n\nFirst\n\nThird');
  e.destroy();

  const img=editor('![Chart](https://example.com/c.png)');
  img.commands.setNodeSelection(0);
  assert.ok(img.commands.setImageLayout({width:'50%',align:'center'}));
  assert.equal(img.getMarkdown().trim(),'<img src="https://example.com/c.png" alt="Chart" width="50%" data-align="center">');
  assert.ok(img.commands.setImageLayout({width:'9000px',align:null}));
  assert.equal(img.getMarkdown().trim(),'![Chart](https://example.com/c.png)','Unknown widths are refused and a plain image writes plain Markdown');
  img.destroy();
});

test('Tab indents paragraphs but leaves lists, tables and the last level alone', async()=>{
  const {editor}=await phase3;
  const press=(e,key,shift=false)=>{let handled=false;e.view.someProp('handleKeyDown',f=>{handled=handled||f(e.view,new window.KeyboardEvent('keydown',{key,shiftKey:shift}));});return handled;};
  const e=editor('Para\n\n- item one\n- item two\n\n| a | b |\n| --- | --- |\n| 1 | 2 |');
  e.commands.setTextSelection(2);
  assert.ok(press(e,'Tab'));assert.equal(e.state.selection.$from.parent.attrs.indent,1);
  press(e,'Tab');press(e,'Tab');
  assert.equal(press(e,'Tab'),false,'At the deepest level Tab moves focus on');
  assert.ok(press(e,'Tab',true));assert.equal(e.state.selection.$from.parent.attrs.indent,2);
  let at=0;e.state.doc.descendants((n,p)=>{if(!at&&n.isText&&n.text==='item two')at=p+1;});
  e.commands.setTextSelection(at);press(e,'Tab');
  assert.match(e.getMarkdown(),/- item one\n {2}- item two/,'Tab still nests list items');
  e.destroy();
});

test('Moving a block while another device edits it keeps both changes', async()=>{
  const original=withNodes(empty(),fixture().tables.bullets.map(n=>n.id==='body'?{...n,text:'Alpha one.\n\nBeta two.\n\nGamma three.'}:n));
  const initial=applyDocument(new Map(),empty(),original,{clientID:91});
  const edit=(text,clientID)=>{const changed=structuredClone(original);changed.tables.bullets.find(n=>n.id==='body').text=text;return applyDocument(initial.states,original,changed,{clientID});};
  const moved=edit('Gamma three.\n\nAlpha one.\n\nBeta two.',92);       // Gamma dragged to the top
  const typed=edit('Alpha one.\n\nBeta two.\n\nGamma three, edited.',93); // Gamma edited elsewhere
  const results=[mergeUpdates(moved.states,typed.updates),mergeUpdates(typed.states,moved.updates)].map(s=>projectBuckets(s).doc.tables.bullets.find(n=>n.id==='body').text);
  assert.equal(results[0],results[1],'Both devices converge');
  assert.match(results[0],/edited/,'The concurrent edit is kept');
  assert.match(results[0],/Alpha one\.[\s\S]*Beta two\./,'Untouched blocks keep their text');
});

test('Flashcard passages in callouts and table cells survive moves and layout changes', async()=>{
  const {editor,blocks}=await phase3;
  const e=editor('Intro\n\n> [!NOTE]\n> Mitochondria make energy.\n\n| Term | Meaning |\n| --- | --- |\n| ATP | Energy currency |\n\nOutro');
  const inCallout=pagePassage(blocks.pageText(e.state.doc),blocks.pageText(e.state.doc).indexOf('Mitochondria'),blocks.pageText(e.state.doc).indexOf('Mitochondria')+'Mitochondria make energy.'.length);
  const inCell=pagePassage(blocks.pageText(e.state.doc),blocks.pageText(e.state.doc).indexOf('Energy currency'),blocks.pageText(e.state.doc).indexOf('Energy currency')+'Energy currency'.length);
  assert.ok(blocks.moveTopBlock(e,3,0));                    // Outro to the top
  e.commands.setTextSelection(2);e.commands.setBlockAlign('center');e.commands.changeIndent(2);
  for(const passage of [inCallout,inCell]){
    const text=blocks.pageText(e.state.doc),found=findPagePassage(text,passage);
    assert.ok(found,'Passage still found: '+passage.exact);
    assert.equal(text.slice(found.start,found.end),passage.exact);
  }
  e.destroy();
});

test('Table column alignment and image alt text are stored as plain Markdown', async()=>{
  const {editor,roundTrip,manager}=await phase3;
  const md='| Item | Price | Note |\n| :--- | ---: | :---: |\n| Tea  | 3    | hot  |';
  assert.equal(roundTrip(roundTrip(md)),roundTrip(md),'Alignment markers are stable');
  assert.match(roundTrip(md),/\| :-+ \| -+: \| :-+: \|/,'Left, right and center markers survive');
  const e=editor('| A | B |\n| --- | --- |\n| 1 | 2 |');
  let at=0;e.state.doc.descendants((n,p)=>{if(!at&&n.isText&&n.text==='2')at=p;});
  e.commands.setTextSelection(at);
  const before=e.state.doc;let steps=0;e.on('transaction',({transaction})=>{if(transaction.docChanged)steps++;});
  assert.ok(e.commands.setColumnAlign('center'));
  assert.equal(steps,1,'Aligning a column is one change, so one undo');
  assert.match(e.getMarkdown(),/\| -+ \| :-+: \|/,'The whole second column is centered, header included');
  assert.ok(e.commands.setColumnAlign(null));
  assert.ok(e.state.doc.eq(before),'Clearing alignment restores the original table');
  e.commands.setTextSelection(1);
  e.destroy();
  const outside=editor('Just text');outside.commands.setTextSelection(2);
  assert.equal(outside.commands.setColumnAlign('right'),false,'Outside a table the command does nothing');outside.destroy();

  const img=editor('![Old](https://example.com/c.png)');
  img.commands.setNodeSelection(0);
  assert.ok(img.commands.setImageAlt('  A "quoted" [bracketed]\n   chart  '));
  assert.equal(img.getMarkdown().trim(),'![A "quoted" \\[bracketed\\] chart](https://example.com/c.png)');
  for(const alt of ['a ] b','[unbalanced','x [y] z','back\\slash ]']){
    const md=manager.serialize({type:'doc',content:[{type:'image',attrs:{src:'https://example.com/i.png',alt,title:'Say "hi"'}}]});
    const back=manager.parse(md).content[0];
    assert.equal(back.type,'image','An image with "'+alt+'" in its alt text stays an image');
    assert.equal(back.attrs.alt,alt);assert.equal(back.attrs.title,'Say "hi"');
  }
  assert.equal(roundTrip(img.getMarkdown().trim()),img.getMarkdown().trim(),'Edited alt text survives save and reload');
  img.commands.setImageLayout({width:'25%'});
  assert.equal(img.getMarkdown().trim(),'<img src="https://example.com/c.png" alt="A &quot;quoted&quot; [bracketed] chart" width="25%">');
  assert.equal(roundTrip(img.getMarkdown().trim()),img.getMarkdown().trim());
  img.destroy();
});

test('page directory follows nested titles and last body edit without duplicating mirrors', async () => {
  const {pageDirectory}=await import('../src/pages.mjs');
  const nodes=fixture().tables.bullets;
  const rows=pageDirectory(nodes,snapshotIndex(nodes),{body:{updatedAt:32},page:{updatedAt:10}});
  assert.equal(rows.length,1);
  assert.equal(rows[0].path,'Projects');
  assert.equal(rows[0].updated,32);
  assert.match(rows[0].body,/A paragraph/);
  assert.equal(pageDirectory(nodes.filter(n=>n.id!=='body'),snapshotIndex(nodes.filter(n=>n.id!=='body'))).length,0);
});

test('page word count handles unspaced text and excludes punctuation', async () => {
  const {pageBlockWords}=await import('../src/pages.mjs');
  assert.ok(pageBlockWords({},'今天天气很好')>1);
  assert.equal(pageBlockWords({},'One, two ... three!'),3);
});
