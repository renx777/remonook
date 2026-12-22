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
// Catalog tokens carry their code points, so they can be shown even before the
// emoji's record has synced to this device.
const CATALOG_TOKEN = /:(?:noto|fluent|twemoji|openmoji)_[0-9a-f]{2,6}(?:_[0-9a-f]{2,6})*:/g;
const catalogChar = token => {
  try {return String.fromCodePoint(...token.slice(1, -1).replace(/^[a-z]+_/, '').split('_').map(part => parseInt(part, 16)));}
  catch {return token;}
};
/** Replace catalog emoji tokens with the emoji characters they stand for. */
export const catalogTokensAsText = text => String(text ?? '').replace(CATALOG_TOKEN, catalogChar);
/**
 * Text for places that can't hold artwork (aria labels, tooltips, toasts, search):
 * catalog tokens become their emoji, custom tokens their fallback character.
 */
export function emojiPlainText(text, emojis) {
  let result = String(text ?? '');
  if (!result.includes(':')) return result;
  if (emojis?.size) for (const [token, item] of emojis) if (result.includes(token) && !isCatalogEmoji(item)) result = result.split(token).join(item.fallback || '◈');
  return catalogTokensAsText(result);
}
/** Whether text holds an emoji token that renders as artwork (a known token or any catalog token). */
export const hasEmojiToken = (text, matcher) => !!text && (new RegExp(CATALOG_TOKEN.source).test(text) || !!matcher && new RegExp(matcher.source).test(text));
