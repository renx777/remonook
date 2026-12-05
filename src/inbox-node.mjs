// The Inbox is an ordinary top-level bullet with a fixed id (docs/INBOX.md). Quick capture, shares and
// the web clipper create it, first at the top level, when it is missing.
import {bullet} from './domain.mjs';
import {withNodes} from './workspace-nodes.mjs';
export const INBOX_ID='quick-capture-inbox';
export function ensureInbox(doc){
 if(doc.tables.bullets.some(n=>n.id===INBOX_ID))return doc;
 const shifted=doc.tables.bullets.map(n=>n.parentId===null?{...n,position:n.position+1}:n);
 return withNodes(doc,[bullet(INBOX_ID,{text:'Inbox'}),...shifted]);
}
