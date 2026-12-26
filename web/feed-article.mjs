import { Readability } from '@mozilla/readability';
import { DOMParser } from 'linkedom/worker';

// Return text blocks only. Publisher HTML, embeds and scripts never enter the UI.
export function articleText(html) {
  const document = new DOMParser().parseFromString(html, 'text/html');
  for (const el of document.querySelectorAll(
    'script,style,noscript,iframe,object,embed,form,template,svg,video,audio,[hidden]',
  ))
    el.remove();
  const result = new Readability(document, {
    maxElemsToParse: 30000,
    charThreshold: 150,
    serializer: (node) => node,
  }).parse();
  if (!result?.content) throw Error('Reader unavailable');
  const blocks = [];
  let length = 0,
    truncated = false;
  for (const node of result.content.querySelectorAll('p,h2,h3,h4,li,pre,blockquote')) {
    if (node.parentElement?.closest('li,blockquote,pre')) continue;
    const code = node.tagName === 'PRE';
    // Code keeps its line breaks and indentation. Other text collapses whitespace.
    const text = code
      ? node.textContent.replace(/\r\n?/g, '\n').replace(/^\n+|\s+$/g, '')
      : node.textContent.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    // Keep the beginning of a very long article instead of rejecting all of it.
    if (length + text.length > 200000 || blocks.length >= 2000) {
      truncated = true;
      break;
    }
    length += text.length;
    const kind = code ? 'code' : node.tagName === 'LI' ? 'item' : node.tagName === 'BLOCKQUOTE' ? 'quote' : '';
    blocks.push({ text, heading: /^H/.test(node.tagName), ...(kind && { kind }) });
  }
  if (length < 120) throw Error('Insufficient text');
  return {
    blocks,
    minutes: Math.max(1, Math.ceil(result.textContent.trim().split(/\s+/).length / 220)),
    ...(truncated && { truncated: true }),
  };
}
