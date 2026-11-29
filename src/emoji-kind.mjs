// Saved artwork and retention need only its stable identity, never the search catalog.
const matches = (item, pattern, extension) => typeof item?.token === 'string' &&
  pattern.test(item.token) &&
  item.fileName === item.token.slice(1, -1) + extension;
export const isNotoEmoji = item => matches(item, /^:noto_[0-9a-f]{2,6}(?:_[0-9a-f]{2,6})*:$/, '.webp');
export const isFluentEmoji = item => matches(item, /^:fluent_[0-9a-f]{2,6}(?:_[0-9a-f]{2,6})*:$/, '.png');
export const isStaticEmoji = item => matches(item, /^:(?:twemoji|openmoji)_[0-9a-f]{2,6}(?:_[0-9a-f]{2,6})*:$/, '.svg');
export const isCatalogEmoji = item => isNotoEmoji(item) || isFluentEmoji(item) || isStaticEmoji(item);
export const catalogPosterPath = item => 'emoji/' + (isStaticEmoji(item) ? item.fileName :
  isFluentEmoji(item) ? item.fileName.replace(/\.png$/, '.poster.png') : item.fileName.replace(/\.webp$/, '.svg'));
export function catalogFallback(item) {
  if (!isCatalogEmoji(item)) return item.fallback || '◈';
  const code = item.token.slice(1, -1).replace(/^[a-z]+_/, '');
  try {return String.fromCodePoint(...code.split('_').map(part => parseInt(part, 16)));}
  catch {return item.fallback || '◈';}
}
export {catalogAssetPaths} from './emoji-asset-paths.mjs';
