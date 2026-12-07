import {bullet, move, uuid} from './domain.mjs';

export const isPage = node => node?.pageRole === 'page';
export const isPageBody = node => node?.pageRole === 'body';

export function pageScope(index, id) {
  const node = index.byId.get(id);
  if (isPageBody(node) && isPage(index.byId.get(node.parentId))) return node.parentId;
  return id;
}

export function makePage(nodes, index, parentId, make = uuid) {
  const id = make();
  const owner = index.byId.get(parentId);
  const parent = owner?.mirrorSourceId || owner?.id || null;
  const next = move([...nodes, bullet(id, {text: 'Untitled page', pageRole: 'page'})],
    id, parent, (index.children.get(parent) || []).length);
  return {id, nodes: [...next, bullet(make(), {parentId: id, pageRole: 'body'})]};
}
