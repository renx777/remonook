// Markdown typed or pasted into a Page (docs/PAGES.md → Markdown syntax).
// Pure helpers so the decisions can be tested without an editor.

const BLOCK = [
  /^ {0,3}#{1,6}\s+\S/,               // heading
  /^ {0,3}(?:[-*+]|\d{1,9}[.)])\s+\S/, // list item
  /^ {0,3}[-*+]\s+\[[ xX]\]\s/,        // task
  /^ {0,3}>\s?/,                       // quote or callout
  /^ {0,3}(?:```|~~~)/,                // fenced code
  /^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/, // rule
  /^ {0,3}\|.*\|\s*$/,                 // table row
];
const INLINE = [
  /\*\*[^*\s](?:[^*]*[^*\s])?\*\*/,     // **bold**
  /__[^_\s](?:[^_]*[^_\s])?__/,         // __bold__
  /(?:^|[\s(])\*[^*\s](?:[^*]*[^*\s])?\*(?=$|[\s).,;:!?])/, // *italic*
  /(?:^|[\s(])_[^_\s](?:[^_]*[^_\s])?_(?=$|[\s).,;:!?])/,   // _italic_
  /~~[^~\s](?:[^~]*[^~\s])?~~/,         // ~~strike~~
  /==[^=\s](?:[^=]*[^=\s])?==/,         // ==highlight==
  /`[^`\n]+`/,                          // `code`
  /!?\[[^\]\n]+\]\([^)\s]+(?:\s+"[^"]*")?\)/, // [link](url) and ![image](url)
];

/** Whether plain text pasted into a Page is meant as Markdown rather than literal text. */
export function looksLikeMarkdown(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  if (lines.some(line => BLOCK.some(rule => rule.test(line)))) return true;
  return INLINE.some(rule => rule.test(text));
}

// HTML that only wraps plain text, as code editors and terminals put on the clipboard.
const SEMANTIC = /<(?:h[1-6]|strong|b|em|i|u|s|del|mark|ul|ol|li|a|table|blockquote|pre|code|img|hr)[\s>/]/i;

/**
 * Decide how to paste plain text. Rich HTML from a web page or document, and anything in code, pastes as usual
 * ('default'). Markdown source, such as text copied from a code editor, is parsed ('markdown'). Other text, and
 * Ctrl/⌘+Shift+V, goes in exactly as written ('literal'), without the editor turning `2 * 3 * 4` into italics.
 */
export function pastePlan({text, html = '', plain = false, inCode = false}) {
  if (!text || inCode || (!plain && html && SEMANTIC.test(html))) return {kind: 'default'};
  if (plain || !looksLikeMarkdown(text)) return {kind: 'literal', text: text.replace(/\r\n?/g, '\n')};
  return {kind: 'markdown', markdown: highlightToHtml(text.replace(/\r\n?/g, '\n'))};
}

/** `==text==` has no CommonMark meaning, so store it as the highlight mark Pages already writes. Code stays literal. */
export function highlightToHtml(markdown) {
  let fence = null;
  return markdown.split('\n').map(line => {
    const open = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (fence) { if (open && open[1][0] === fence[0] && open[1].length >= fence.length) fence = null; return line; }
    if (open) { fence = open[1]; return line; }
    return line.split(/(`+[^`]*`+)/).map((part, i) => i % 2 ? part
      : part.replace(/==([^=\s](?:[^=]*[^=\s])?)==/g, '<mark data-remo-highlight="FFE082">$1</mark>')).join('');
  }).join('\n');
}

/** Cells of a typed table header such as `| Name | Due |`, or null when the line is not one. */
export function tableHeaderCells(line) {
  const match = /^\s*\|(.*)\|\s*$/.exec(line);
  if (!match) return null;
  const cells = match[1].split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
  if (cells.length < 2 || cells.every(cell => /^:?-+:?$/.test(cell))) return null;
  return cells.length <= 20 ? cells : null;
}

/** A typed `[label](url)` at the end of the text, with a safe http(s) address. */
export function typedLink(text, safe) {
  const match = /(?:^|[^!\\])(\[([^\]\n]+)\]\(\s*([^)\s]+)\s*\))$/.exec(text);
  if (!match) return null;
  const href = safe(match[3]);
  return href ? {label: match[2], href, length: match[1].length} : null;
}
