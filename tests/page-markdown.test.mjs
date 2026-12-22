import test from 'node:test';
import assert from 'node:assert/strict';
import {looksLikeMarkdown, pastePlan, highlightToHtml, tableHeaderCells, typedLink} from '../src/page-markdown.mjs';
import {safeLink} from '../src/media.mjs';

test('Markdown source is recognised and ordinary text is left alone', () => {
  for (const text of ['# Title', '- one\n- two', '1. first', '- [ ] task', '> quoted', '```js\nx\n```', '---', '| a | b |',
    'a **bold** word', 'an *italic* word', '~~gone~~', '==marked==', 'run `npm test`', 'see [docs](https://example.org)'])
    assert.equal(looksLikeMarkdown(text), true, text);
  for (const text of ['', '   ', 'Plain sentence.', '2 * 3 * 4 = 24', 'snake_case_name', 'C# and F#', '#hashtag', 'a - b', 'email me at a@b.c'])
    assert.equal(looksLikeMarkdown(text), false, text);
});

test('Paste: rich HTML as usual, Markdown source parsed, other text and plain paste literal', () => {
  const text = '## Plan\n\n- ship';
  assert.deepEqual(pastePlan({text}), {kind: 'markdown', markdown: text});
  assert.deepEqual(pastePlan({text, html: '<meta charset="utf-8"><div style="color:#ccc"><span>## Plan</span></div>'}), {kind: 'markdown', markdown: text});
  assert.deepEqual(pastePlan({text, html: '<h2>Plan</h2><ul><li>ship</li></ul>'}), {kind: 'default'});
  assert.deepEqual(pastePlan({text, plain: true}), {kind: 'literal', text});
  assert.deepEqual(pastePlan({text, plain: true, html: '<h2>Plan</h2>'}), {kind: 'literal', text});
  assert.deepEqual(pastePlan({text, inCode: true}), {kind: 'default'});
  assert.deepEqual(pastePlan({text: '2 * 3 * 4'}), {kind: 'literal', text: '2 * 3 * 4'});
  assert.deepEqual(pastePlan({text: 'Plain words', html: '<p>Plain <b>words</b></p>'}), {kind: 'default'});
  assert.deepEqual(pastePlan({text: ''}), {kind: 'default'});
  assert.deepEqual(pastePlan({text: '# A\r\n\r\nB'}), {kind: 'markdown', markdown: '# A\n\nB'});
});

test('==highlight== becomes the Pages highlight mark outside code', () => {
  assert.equal(highlightToHtml('a ==b c== d'), 'a <mark data-remo-highlight="FFE082">b c</mark> d');
  assert.equal(highlightToHtml('keep `==code==` and ==this=='), 'keep `==code==` and <mark data-remo-highlight="FFE082">this</mark>');
  assert.equal(highlightToHtml('```\n==fenced==\n```\n==after=='), '```\n==fenced==\n```\n<mark data-remo-highlight="FFE082">after</mark>');
  assert.equal(highlightToHtml('a == b == c'), 'a == b == c');
});

test('A typed table header gives its cells', () => {
  assert.deepEqual(tableHeaderCells('| Name | Due |'), ['Name', 'Due']);
  assert.deepEqual(tableHeaderCells('|a|b \\| c|'), ['a', 'b | c']);
  assert.equal(tableHeaderCells('| only |'), null);
  assert.equal(tableHeaderCells('| --- | :-: |'), null);
  assert.equal(tableHeaderCells('not | a table'), null);
});

test('A typed link needs a safe address and is not an image', () => {
  assert.deepEqual(typedLink('see [docs](https://example.org)', safeLink), {label: 'docs', href: 'https://example.org/', length: 27});
  assert.deepEqual(typedLink('[x](http://a.b/c)', safeLink)?.href, 'http://a.b/c');
  assert.equal(typedLink('[x](javascript:alert(1))', safeLink), null);
  assert.equal(typedLink('![alt](https://example.org/a.png)', safeLink), null);
  assert.equal(typedLink('\\[x](https://example.org)', safeLink), null);
});
