import {hasTag} from './tags.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
// Board and calendar layouts are held back from this release; a saved 'board'/'calendar' view shows the outline.
export const BULLET_VIEWS=['outline','grid','list','table'];
export function bulletView(doc,id){const idx=snapshotIndex(doc.tables.bullets),node=idx.byId.get(id),source=node?.mirrorSourceId?idx.byId.get(node.mirrorSourceId)||node:node,value=doc.web.bulletViews?.[source?.id||id];return BULLET_VIEWS.includes(value)?value:value==null&&hasTag(source?.text||'','views')?'grid':'outline';}
export function setBulletView(doc,id,view){if(!BULLET_VIEWS.includes(view))throw Error('Choose a supported view.');const node=doc.tables.bullets.find(n=>n.id===id);if(!node)return doc;return {...doc,web:{...doc.web,bulletViews:{...doc.web.bulletViews,[node.mirrorSourceId||id]:view}}};}
