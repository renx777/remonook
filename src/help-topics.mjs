// Static help only. Never index the contents of a workspace.
export const answers = [
  {area:'notes',title:'Find a bullet action',terms:'slash / quick menu checkbox todo',body:'Type / at the start of a bullet or after a space. Try /task, /image or /reminder. Press Enter to choose a result or Escape to keep your text. You can also search from the three-dot menu beside a bullet.'},
  {area:'notes',title:'Write a full page',terms:'page document font zoom editor slash focus mode reading time',body:'Type /page to create a page under the current bullet. On an empty line type / to search commands, or // for a slash. Select text to format it, link it or make a flashcard. Focus mode hides the formatting controls. Zoom changes the view independently of font size.'},
  {area:'pinboard',title:'Pin a note and its children',terms:'pinboard keep unpin',body:'Choose Pin from the bullet menu or type /pin. Open Pinboard to see the branch. Use Unpin to remove it from the board and keep the original note.'},
  {area:'pinboard',title:'Mask a pinned note with a password',terms:'pinboard mask hide lock password private secret',body:'Open a card\'s menu and choose Mask with password. The first time, choose a Pinboard password; it works on all your devices. A masked card shows only a lock on the Pinboard, the Dashboard and the sidebar until you enter the password. Use Lock again to hide it, or Remove mask to show it always. The mask hides the note on screen; the note is not encrypted and stays readable in your notes outline. If you forget the password, choose Forgot password? and sign in to your RemoNook account again to remove it; your masked notes are shown again and nothing is deleted.'},
  {area:'notes',title:'Switch between grid, table, Kanban and tier views',terms:'kanban board rank ranking traits #views collection covers status columns',body:'Add #views to the parent bullet and open it. Choose Outline, Grid, Compact list, Table, Kanban or Tier list above the results. Kanban groups cards by a Trait such as Status (To do, In progress, Done); drag cards between columns or use Move to. For a tier list, give a child a Rank trait such as S+, A or B.'},
  {area:'notes',title:'Share traits with child bullets',terms:'supertags fields movie shelf inherit',body:'In Supertags, define fields for a tag like #Movie and enable “Share traits with direct children”. Tag the shelf once. Its direct children can use those fields without repeating the tag.',panel:'supertags',link:'Open Supertags'},
  {area:'tasks',title:'Turn a bullet into a task',terms:'checkbox todo checklist complete',body:'Type /task or search for “checkbox” in the bullet menu. Check the box to complete the task. Open Tasks to review your list.'},
  {area:'calendar',title:'Schedule time on the calendar',terms:'timeline day plan tasks events reminders',body:'Open Calendar, choose a day and switch Plan to Timeline. Select an empty time slot, choose what to schedule, then check the time and save.'},
  {area:'dashboard',title:'Personalize your dashboard',terms:'widgets today weekly review',body:'Open Dashboard and edit the layout. Search the widget picker for a tool, add it to the current tab and move it where you want it.'},
  {area:'bookshelf',title:'Take notes while reading',terms:'pdf epub book highlight annotate',body:'Open a book in Bookshelf. Select a passage to highlight it, or open book notes to write beside the page. On a phone, notes open in a separate panel.'},
  {area:'study',title:'Make a flashcard from a note',terms:'question answer study desk review',body:'Write a question as a bullet and put the answer in its children. Type /flashcard on the question and choose “Turn into flashcard question”. Open Study Desk to review.'},
  {area:'notes',title:'Watch YouTube beside your notes',terms:'video embed split screenshot',body:'Use /youtube to insert a media link. For videos imported as YouTube lessons, open the video note to use the split player and write in the adjacent bullets.'},
  {area:'settings',title:'Change the theme or text size',terms:'appearance accent colour color dark light font',body:'In Appearance, choose Theme or Accent to change colours. Choose Text to change the font and reading size.',panel:'appearance',link:'Open Appearance'},
  {area:'settings',title:'Connect an API key',terms:'gemini ai tmdb omdb rawg movies games music podcasts',body:'In Connections, choose a provider and enter the key in its own field. Check the storage option before saving. Keep keys out of notes.',panel:'connections',link:'Open Connections'},
  {area:'settings',title:'Check sync and attachment storage',terms:'offline account quota full cloud files',body:'Check the sync indicator for errors. In Account and sync, check your sign-in status and attachment usage. Book storage is listed separately in Storage. Keep a backup before clearing local data.',panel:'account',link:'Open Account and sync'},
  {area:'settings',title:'Back up or recover notes',terms:'backup export restore deleted trash zip',body:'Download a full backup before restoring a file. To find deleted bullets, expand Recovery & more and open Trash. Restoring a backup replaces local notes and settings.',panel:'backups',link:'Open Backups'},
];

const words = text => text.toLowerCase().replace(/[^a-z0-9/]+/g,' ').trim().split(/\s+/);
export function findHelp(items, query) {
  const raw=words(query);
  const keywords=raw.filter(t=>!['how','do','i','a','an','to','the','my','can','where','is'].includes(t));
  const tokens=keywords.length?keywords:raw;
  if(!query.trim()) return items;
  if(!tokens[0]) return [];
  return items.map(item=>{
    const title=words(item.title),terms=words(item.terms||'');
    const index=words([item.title,item.terms,item.detail,item.body,item.area].join(' '));
    const score=tokens.reduce((sum,t)=>sum+(title.includes(t)?3:title.some(w=>w.startsWith(t))?2:terms.some(w=>w.startsWith(t))?1:0),0);
    return {item,score,index};
  }).filter(hit=>tokens.every(t=>hit.index.some(w=>w.startsWith(t))))
    .sort((a,b)=>b.score-a.score).map(hit=>hit.item);
}
