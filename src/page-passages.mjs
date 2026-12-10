/** @typedef {{exact:string, prefix:string, suffix:string}} PagePassage */
const contextLength = 36;
export const MAX_PAGE_PASSAGE = 4000;

/** Capture text and nearby context so edits elsewhere in a page do not move the link.
 * @param {string} text
 * @param {number} from
 * @param {number} to
 * @returns {PagePassage|null}
 */
export function pagePassage(text, from, to) {
  const selected = text.slice(from, to);
  const exact = selected.trim();
  if (!exact) return null;
  const start = from + selected.indexOf(exact);
  return {
    exact,
    prefix: text.slice(Math.max(0, start - contextLength), start),
    suffix: text.slice(start + exact.length, start + exact.length + contextLength),
  };
}

/** Find the quotation, using nearby text to distinguish repeated passages.
 * @param {string} text
 * @param {PagePassage} passage
 */
export function findPagePassage(text, passage) {
  if (!passage.exact) return null;
  let best = null, score = -1, tied = false;
  for (let start = text.indexOf(passage.exact); start >= 0; start = text.indexOf(passage.exact, start + 1)) {
    const end = start + passage.exact.length;
    let prefix = 0, suffix = 0;
    while (prefix < passage.prefix.length && prefix < start &&
      passage.prefix.at(-prefix - 1) === text[start - prefix - 1]) prefix++;
    while (suffix < passage.suffix.length && end + suffix < text.length &&
      passage.suffix[suffix] === text[end + suffix]) suffix++;
    const weight = prefix + suffix;
    if (weight > score) {
      best = {start, end};
      score = weight;
      tied = false;
    } else if (weight === score) {
      tied = true;
    }
  }
  return tied ? null : best;
}

export function readPageCardSource(value) {
  if (typeof value !== 'string' || value.length > 26000) return null;
  try {
    const {pageId, exact, prefix, suffix} = JSON.parse(value);
    if (typeof pageId !== 'string' || !pageId || pageId.length > 200 ||
        typeof exact !== 'string' || !exact.trim() || exact.length > MAX_PAGE_PASSAGE ||
        typeof prefix !== 'string' || prefix.length > contextLength ||
        typeof suffix !== 'string' || suffix.length > contextLength) return null;
    return {pageId, exact, prefix, suffix};
  } catch {
    return null;
  }
}
