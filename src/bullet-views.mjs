import {hasTag} from './tags.mjs';
import {hasRankedItems} from './tier-list.mjs';
import {smartMembers, traitView} from './traits-block.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
// Board and calendar layouts are held back from this release; a saved 'board'/'calendar' view shows the outline.
export const BULLET_VIEWS=['outline','grid','list','table','tier'];
export function bulletView(doc,id){const idx=snapshotIndex(doc.tables.bullets),node=idx.byId.get(id),source=node?.mirrorSourceId?idx.byId.get(node.mirrorSourceId)||node:node,value=doc.web.bulletViews?.[source?.id||id];return BULLET_VIEWS.includes(value)?value:value==null&&hasTag(source?.text||'','views')?'grid':'outline';}
/** Open a ranked collection automatically until the user chooses a layout. */
export function childCollectionView(doc, id) {
  const idx = snapshotIndex(doc.tables.bullets);
  const node = idx.byId.get(id);
  const owner = idx.byId.get(node?.mirrorSourceId) || node;
  if (!owner) return {enabled: false, tierAvailable: false, mode: 'outline'};
  const tagged = hasTag(owner.text, 'views');
  const saved = doc.web.bulletViews?.[owner.id];
  const view = traitView(doc, owner.id);
  const items = view.source !== 'children' ? smartMembers(doc, owner.id, view) : idx.children.get(owner.id) || [];
  const ranked = hasRankedItems(doc, items, idx);
  const tierAvailable = ranked || saved === 'tier';
  const enabled = tagged || tierAvailable;
  const mode = !enabled ? 'outline' : BULLET_VIEWS.includes(saved) ? saved : ranked ? 'tier' : bulletView(doc, id);
  return {enabled, tierAvailable, mode};
}

export function setBulletView(doc,id,view){if(!BULLET_VIEWS.includes(view))throw Error('Choose a supported view.');const node=doc.tables.bullets.find(n=>n.id===id);if(!node)return doc;return {...doc,web:{...doc.web,bulletViews:{...doc.web.bulletViews,[node.mirrorSourceId||id]:view}}};}
