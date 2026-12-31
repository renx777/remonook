export const blockCommands = [
  // AI commands open the reviewed AI draft for this bullet; nothing is added until you accept it.
  {id:'photo',label:'Photo to notes',detail:'Read a photo into notes or flashcards',keys:'',terms:'photo picture camera scan textbook ocr notes flashcards image to text',icon:'camera'},
  {id:'meeting',label:'Meeting notes',detail:'Record or paste a meeting; get a summary, decisions and tasks',keys:'',terms:'meeting notes record minutes transcript summary decisions action items voice call zoom teams',icon:'mic'},
  {id:'dictate',label:'Dictate',detail:'Speak, and the words appear in this bullet',keys:'',terms:'dictate voice speak speech microphone mic transcribe talk',icon:'mic'},
  {id:'ai-list',label:'AI list',detail:'Answer as child bullets, names only',keys:'',terms:'ai list ai bullets ai answer types items children',icon:'star'},
  {id:'ai-outline',label:'AI outline',detail:'Nested child bullets on this topic',keys:'',terms:'ai outline ai notes ai expand ai explain nested',icon:'star'},
  {id:'ai-diagram',label:'AI diagram',detail:'A Mermaid diagram that explains this',keys:'',terms:'ai diagram ai mermaid ai flowchart ai chart',icon:'star'},
  {id:'ai-mindmap',label:'AI mindmap',detail:'Branches as a mindmap of this bullet',keys:'',terms:'ai mindmap ai map ai branches',icon:'star'},
  {id:'ai-answer',label:'AI answer',detail:'One answer bullet from general knowledge',keys:'',terms:'ai answer ai ask ai question',icon:'star'},
  {id:'ai-answer-children',label:'AI answer children',detail:'Answer each child bullet as its own question',keys:'',terms:'ai answer children ai bulk ai answer all questions each',icon:'star'},
  {id:'ai-image',label:'Generate image',detail:'Generate an image for this bullet',keys:'',terms:'ai image ai picture ai generate image illustration photo',icon:'image'},
  {id:'ai-summarize',label:'AI summary',detail:'Summarize this bullet and its children',keys:'',terms:'ai summarize ai summary ai tldr',icon:'star'},
  {id:'ai-flashcards',label:'AI flashcards',detail:'Study flashcards from this branch',keys:'',terms:'ai flashcards ai cards ai study ai quiz',icon:'study'},
  {id:'ai-mcqs',label:'AI MCQs',detail:'Multiple-choice questions from this branch',keys:'',terms:'ai mcq ai mcqs ai quiz ai test multiple choice',icon:'study'},
  {id:'diagram',label:'Diagram',detail:'Templates and a live Mermaid preview',keys:'',terms:'diagram mermaid flowchart mindmap sequence chart',icon:'diagram'},
  {id:'drawing',label:'Drawing',detail:'Sketch with Excalidraw',keys:'',terms:'drawing draw sketch canvas excalidraw whiteboard',icon:'sketch'},
  {id:'music',label:'Music gallery',detail:'Audio files, YouTube Music and Spotify',keys:'',terms:'music audio playlist spotify',icon:'music'},
  {id:'gallery',label:'Gallery',detail:'Images, GIFs and videos in a media grid',keys:'',terms:'gallery photos images album',icon:'image'},
  {id:'table',label:'Insert table',detail:'Cells with simple spreadsheet formulas',keys:'',terms:'table spreadsheet sum formula',icon:'notes'},
  {id:'bulleted',label:'Bullets',detail:'Unordered list',keys:'Ctrl Shift 8',terms:'bullet unordered list',icon:'notes'},
  {id:'task',label:'Turn into task',detail:'Add a checkbox',keys:'Ctrl Alt T',terms:'task todo to-do checkbox checklist',icon:'check'},
  {id:'h1',label:'Heading 1',detail:'Large heading',keys:'Ctrl Alt 1',terms:'h1 heading title',icon:'H1'},
  {id:'h2',label:'Heading 2',detail:'Medium heading',keys:'Ctrl Alt 2',terms:'h2 heading subtitle',icon:'H2'},
  {id:'h3',label:'Heading 3',detail:'Small heading',keys:'Ctrl Alt 3',terms:'h3 heading',icon:'H3'},
  {id:'paragraph',label:'Paragraph',detail:'Normal text size',keys:'Ctrl Alt 0',terms:'paragraph text normal',icon:'¶'},
  {id:'quote',label:'Quote',detail:'Quoted text',keys:'',terms:'quote blockquote',icon:'quote'},
  {id:'code',label:'Code block',detail:'Syntax highlighting',keys:'Ctrl Alt C',terms:'code programming snippet',icon:'code'},
  {id:'divider',label:'Divider',detail:'Horizontal line',keys:'',terms:'divider horizontal line separator',icon:'divider'},
  {id:'image',label:'Add images',detail:'Add an image from this device',keys:'',terms:'upload image file picture',icon:'image'},
  {id:'numbered',label:'Numbered list',detail:'Numbered list',keys:'Ctrl Shift 7',terms:'number ordered list',icon:'numbered'},
  {id:'complete',label:'Complete',detail:'Complete or reopen this bullet',keys:'Ctrl Enter',terms:'complete done uncomplete',icon:'check'},
  {id:'date',label:'Add date',detail:'Attach a date to this bullet',keys:'',terms:'date calendar due deadline schedule',icon:'calendar'},
  {id:'countdown',label:'Countdown',detail:'Track days left to an exam or target date',keys:'',terms:'countdown target exam days left',icon:'renewal'},
  {id:'pane',label:'Open in pane',detail:'Open a separate view of this bullet',keys:'Alt+click',terms:'pane split view window',icon:'pane'},
  {id:'mindmap',label:'Mindmap',detail:'Turn this branch into a mindmap',keys:'',terms:'mindmap map diagram branch tree visual',icon:'mindmap'},
  {id:'question',label:'Turn into flashcard question',detail:'Child bullets form the answer',keys:'',terms:'question flashcard card answer',icon:'study'},
  {id:'mcq',label:'MCQ editor',detail:'Multiple choice question',keys:'Ctrl Alt M',terms:'mcq quiz multiple choice question',icon:'study'},
  {id:'link',label:'Link to a bullet',detail:'Create a backlink',keys:'[[',terms:'link backlink reference',icon:'link'},
  {id:'mirror',label:'Mirror a bullet',detail:'Live shared branch',keys:'((',terms:'mirror synced live copy',icon:'mirror'},
  {id:'backlinks',label:'View backlinks',detail:'Links and mirror locations',keys:'',terms:'backlinks references connections',icon:'backlinks'},
  {id:'plain',label:'Plain bullet',detail:'Reset block styling',keys:'',terms:'plain note reset',icon:'notes'},
  {id:'page',label:'New child page',detail:'Create a page under this bullet',keys:'',terms:'page document',icon:'page'},
  {id:'media',label:'Insert media link',detail:'Embed a YouTube video or another media URL',keys:'',terms:'youtube video vimeo embed instagram url',icon:'play'},
  {id:'emoji',label:'Insert emoji',detail:'Choose an emoji',keys:'',terms:'emoji emojis emoticon',icon:'emoji'},
  {id:'reminder',label:'Add reminder',detail:'Create a calendar reminder',keys:'',terms:'reminder remind alert notification',icon:'calendar'},
  {id:'template',label:'Use note template',detail:'Insert a saved template',keys:'',terms:'template snippet',icon:'template'},
  {id:'pin',label:'Pin to Pinboard',detail:'Toggle this note on Pinboard',keys:'',terms:'pin pinboard unpin',icon:'pin'},
  {id:'banner',label:'Banner',detail:'Set a background for this bullet',keys:'',terms:'banner cover image gif background solid',icon:'image'},
  {id:'color',label:'Bullet color',detail:'Choose a bullet color',keys:'',terms:'color colour swatch palette',icon:'appearance'},
];

const registry=new Map(blockCommands.map(item=>[item.id,item]));
// Browsing order is independent of search relevance.
const sections = [
  ['Quick actions', 'task date image page pin reminder'],
  ['Format & type', 'paragraph h1 h2 h3 bulleted numbered quote code divider plain color banner'],
  ['Insert', 'table emoji media template gallery music drawing diagram'],
  ['Connections', 'link mirror backlinks'],
  ['Organize branch', 'complete pane mindmap countdown'],
  ['Study', 'question mcq'],
  ['Capture', 'photo dictate meeting'],
  ['AI', 'ai-list ai-outline ai-diagram ai-mindmap ai-answer ai-answer-children ai-image ai-summarize ai-flashcards ai-mcqs'],
];
export const browseCommands = sections.flatMap(([group, ids]) =>
  ids.split(' ').map(id => {
    const command = registry.get(id);
    if (!command) throw new Error('Unknown slash command ' + id);
    return {...command, group};
  }));

const normalize=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const commandKeys=id=>registry.get(id)?.keys||'';
export function commandRoute(id){
 if(['link','mirror','backlinks'].includes(id))return 'relation:'+id;
 if(['task','bulleted','numbered','paragraph','h1','h2','h3','code','quote','plain','question','mcq'].includes(id))return 'block:'+id;
 return 'action:'+id;
}

// Allow one insertion, deletion, substitution or adjacent transposition in longer words.
function near(a,b){
 if(a.length<4||b.length<4||Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)return near(b,a);
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
 return a.slice(i+1)===b.slice(i+1)||
  (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}

export function commandScore(query,label,id='',extra=''){
 if(!query.trim())return 1;
 const q=normalize(query).replace(/\b(?:to do|check box)\b/g,word=>word.replace(' ',''));
 if(!q)return 0;
 const item=registry.get(id),name=normalize(label);
 const terms=normalize([item?.label,item?.terms,extra].join(' ')).split(' ');
 if(q===name||q===id||q===normalize(item?.label||''))return 100;
 if(name.startsWith(q))return 90;
 const words=name.split(' ');
 let score=80;
 for(const token of q.split(' ')){
  if(words.includes(token)||terms.includes(token))continue;
  if([...words,...terms].some(w=>w.startsWith(token)))score=Math.min(score,60);
  else if([...words,...terms].some(w=>near(token,w)))score=Math.min(score,20);
  else return 0;
 }
 return score;
}

// Typos help only when no literal or prefix match exists.
/** @template {{score:number}} T
 * @param {T[]} hits
 * @returns {T[]}
 */
export function rankCommands(hits){
 const threshold=hits.some(hit=>hit.score>20)?21:1;
 return hits.filter(hit=>hit.score>=threshold).sort((a,b)=>b.score-a.score);
}
