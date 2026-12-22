// Pages Phase 3 blocks (docs/PAGES.md): callouts, alignment, indentation, image layout and block movement.
// Markdown stays the stored form. Each block writes syntax other tools understand:
// - callouts use GitHub alerts (> [!NOTE]);
// - alignment and indentation use a <div align> wrapper, which GitHub also renders;
// - sized images use <img width>.
import {Extension, InputRule, Node, mergeAttributes, type Editor, type JSONContent} from '@tiptap/core';
import {TextSelection} from '@tiptap/pm/state';
import {isInTable, selectedRect} from '@tiptap/pm/tables';
import StarterKit from '@tiptap/starter-kit';
import Paragraph from '@tiptap/extension-paragraph';
import Heading from '@tiptap/extension-heading';
import Image, {inputRegex as imageInput} from '@tiptap/extension-image';
import {TaskList, TaskItem} from '@tiptap/extension-list';
import {TableKit} from '@tiptap/extension-table';
import {pageFormatMarks} from './page-format-marks';
import {safeLink} from './media.mjs';

export const CALLOUT_TYPES = ['note', 'tip', 'important', 'warning', 'caution'] as const;
export type CalloutType = typeof CALLOUT_TYPES[number];
export const calloutLabel: Record<CalloutType, string> = {note: 'Note', tip: 'Tip', important: 'Important', warning: 'Warning', caution: 'Caution'};
const calloutType = (value: unknown): CalloutType =>
  CALLOUT_TYPES.includes(String(value).toLowerCase() as CalloutType) ? String(value).toLowerCase() as CalloutType : 'note';

export type TextAlign = 'center' | 'right';
export type ColumnAlign = 'left' | 'center' | 'right';
export const MAX_ALT = 300;
export const MAX_INDENT = 3;
const align = (value: unknown): TextAlign | null => value === 'center' || value === 'right' ? value : null;
const indent = (value: unknown) => Math.max(0, Math.min(MAX_INDENT, Math.trunc(Number(value) || 0)));
export const IMAGE_WIDTHS = ['25%', '50%', '75%', '100%'] as const;
const imageWidth = (value: unknown) => IMAGE_WIDTHS.includes(value as typeof IMAGE_WIDTHS[number]) ? value as string : null;
const imageAlign = (value: unknown) => value === 'left' || value === 'center' || value === 'right' ? value : null;
const attr = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    pageBlocks: {
      setCallout: (type: CalloutType) => ReturnType;
      unsetCallout: () => ReturnType;
      setBlockAlign: (value: TextAlign | null) => ReturnType;
      changeIndent: (delta: number) => ReturnType;
      moveBlock: (direction: -1 | 1) => ReturnType;
      moveBlockTo: (index: number, target: number) => ReturnType;
      setImageLayout: (layout: {width?: string | null; align?: string | null}) => ReturnType;
      setImageAlt: (alt: string) => ReturnType;
      setColumnAlign: (value: ColumnAlign | null) => ReturnType;
    };
  }
}

// ── Callouts ──────────────────────────────────────────────────────────────────────────────────────────────────
const CALLOUT = /^ {0,3}> ?\[!(note|tip|important|warning|caution)\]([^\n]*)(?:\n|$)((?: {0,3}>[^\n]*(?:\n|$))*)/i;

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {type: {default: 'note', parseHTML: el => calloutType(el.getAttribute('data-callout')),
      renderHTML: attrs => ({'data-callout': calloutType(attrs.type)})}};
  },
  parseHTML() { return [{tag: 'div[data-callout]', priority: 60}]; },
  renderHTML({node, HTMLAttributes}) {
    return ['div', mergeAttributes(HTMLAttributes, {class: 'page-callout', role: 'note', 'aria-label': calloutLabel[calloutType(node.attrs.type)]}), 0];
  },
  markdownTokenName: 'pageCallout',
  markdownTokenizer: {
    name: 'pageCallout',
    level: 'block',
    start: (src: string) => src.search(/^ {0,3}> ?\[!/im),
    tokenize(src, _tokens, lexer) {
      const match = CALLOUT.exec(src);
      if (!match) return undefined;
      const first = match[2].trim();
      const rest = match[3].split('\n').map(line => line.replace(/^ {0,3}> ?/, '')).join('\n');
      const inner = (first ? first + '\n' : '') + rest;
      return {type: 'pageCallout', raw: match[0], calloutType: match[1].toLowerCase(), tokens: lexer.blockTokens(inner.trim())};
    },
  },
  parseMarkdown(token, helpers) {
    const content = helpers.parseChildren(token.tokens || []);
    return helpers.createNode('callout', {type: calloutType(token.calloutType)}, content.length ? content : [{type: 'paragraph'}]);
  },
  renderMarkdown(node, helpers) {
    const inner = helpers.renderChildren(node.content || [], '\n\n').trim();
    return `> [!${calloutType(node.attrs?.type).toUpperCase()}]\n` + inner.split('\n').map(line => line ? '> ' + line : '>').join('\n');
  },
  addCommands() {
    return {
      setCallout: type => ({editor, commands}) => editor.isActive('callout')
        ? commands.updateAttributes('callout', {type: calloutType(type)})
        : commands.wrapIn('callout', {type: calloutType(type)}),
      unsetCallout: () => ({commands}) => commands.lift('callout'),
    };
  },
});

// ── Alignment and indentation for paragraphs and headings ─────────────────────────────────────────────────────
const layoutAttributes = {
  textAlign: {default: null, parseHTML: (el: HTMLElement) => align(el.getAttribute('data-align')),
    renderHTML: (attrs: Record<string, unknown>) => attrs.textAlign ? {'data-align': attrs.textAlign, style: `text-align:${attrs.textAlign}`} : {}},
  indent: {default: 0, parseHTML: (el: HTMLElement) => indent(el.getAttribute('data-indent')),
    renderHTML: (attrs: Record<string, unknown>) => attrs.indent ? {'data-indent': String(attrs.indent)} : {}},
};
/** Wrap a block's Markdown in the layout <div> when it is aligned or indented. */
export function wrapLayout(markdown: string, attrs: Record<string, unknown> | undefined) {
  const a = align(attrs?.textAlign), n = indent(attrs?.indent);
  if (!a && !n) return markdown;
  return `<div${a ? ` align="${a}"` : ''}${n ? ` data-indent="${n}"` : ''}>\n\n${markdown}\n\n</div>`;
}
const LAYOUT = /^<div((?: align="(?:center|right)"| data-indent="[1-3]")+)>\n\n([\s\S]*?)\n\n<\/div>(?:\n|$)/;

const PageParagraph = Paragraph.extend({
  addAttributes() { return {...this.parent?.(), ...layoutAttributes}; },
  renderMarkdown(node, helpers, ctx) { return wrapLayout(this.parent!(node, helpers, ctx), node.attrs); },
});
const PageHeading = Heading.extend({
  addAttributes() { return {...this.parent?.(), ...layoutAttributes}; },
  renderMarkdown(node, helpers, ctx) { return wrapLayout(this.parent!(node, helpers, ctx), node.attrs); },
});

const laidOut = new Set(['paragraph', 'heading']);
export const PageLayout = Extension.create({
  name: 'pageLayout',
  markdownTokenName: 'pageLayout',
  markdownTokenizer: {
    name: 'pageLayout',
    level: 'block',
    start: (src: string) => src.search(/^<div (?:align|data-indent)=/m),
    tokenize(src, _tokens, lexer) {
      const match = LAYOUT.exec(src);
      if (!match) return undefined;
      return {type: 'pageLayout', raw: match[0], align: /align="(\w+)"/.exec(match[1])?.[1],
        indent: /data-indent="(\d)"/.exec(match[1])?.[1], tokens: lexer.blockTokens(match[2])};
    },
  },
  parseMarkdown(token, helpers) {
    return helpers.parseChildren(token.tokens || []).map((node: JSONContent) => laidOut.has(node.type || '')
      ? {...node, attrs: {...node.attrs, textAlign: align(token.align), indent: indent(token.indent)}} : node);
  },
  addCommands() {
    const each = (update: (attrs: Record<string, unknown>) => Record<string, unknown>) => () => ({tr, state, dispatch}: any) => {
      const {from, to} = state.selection;
      let changed = false;
      state.doc.nodesBetween(from, to, (node: any, pos: number) => {
        if (!laidOut.has(node.type.name)) return true;
        const attrs = {...node.attrs, ...update(node.attrs)};
        if (attrs.textAlign !== node.attrs.textAlign || attrs.indent !== node.attrs.indent) {
          tr.setNodeMarkup(pos, undefined, attrs); changed = true;
        }
        return false;
      });
      if (changed && dispatch) dispatch(tr);
      return changed;
    };
    return {
      setBlockAlign: value => each(() => ({textAlign: align(value)}))(),
      changeIndent: delta => each(attrs => ({indent: indent(Number(attrs.indent || 0) + delta)}))(),
    };
  },
  addKeyboardShortcuts() {
    // Tab indents a paragraph or heading. Lists, tables and code keep their own Tab. At the limit Tab moves focus on.
    const plain = (editor: Editor) => !['listItem', 'taskItem', 'tableCell', 'tableHeader', 'codeBlock'].some(name => editor.isActive(name));
    const level = (editor: Editor) => Number(editor.state.selection.$from.parent.attrs.indent || 0);
    return {
      Tab: ({editor}) => plain(editor) && laidOut.has(editor.state.selection.$from.parent.type.name) && level(editor) < MAX_INDENT && editor.commands.changeIndent(1),
      'Shift-Tab': ({editor}) => plain(editor) && level(editor) > 0 && editor.commands.changeIndent(-1),
      'Mod-Shift-l': ({editor}) => editor.commands.setBlockAlign(null),
      'Mod-Shift-e': ({editor}) => editor.commands.setBlockAlign('center'),
      'Mod-Shift-r': ({editor}) => editor.commands.setBlockAlign('right'),
      'Alt-Shift-ArrowUp': ({editor}) => editor.commands.moveBlock(-1),
      'Alt-Shift-ArrowDown': ({editor}) => editor.commands.moveBlock(1),
    };
  },
});

// ── Block movement ────────────────────────────────────────────────────────────────────────────────────────────
/** Move the top-level block at `index` so it lands before the block now at `target` (0…childCount). */
function moveTop(tr: any, index: number, target: number) {
  const doc = tr.doc;
  if (index < 0 || index >= doc.childCount || target < 0 || target > doc.childCount || target === index || target === index + 1) return false;
  const offsets: number[] = [];
  let pos = 0;
  doc.forEach((child: any) => { offsets.push(pos); pos += child.nodeSize; });
  offsets.push(pos);
  const node = doc.child(index), from = offsets[index], to = from + node.nodeSize;
  const {from: selFrom, to: selTo} = tr.selection;
  const inside = selFrom >= from && selTo <= to;
  tr.delete(from, to);
  const insertAt = target > index ? offsets[target] - node.nodeSize : offsets[target];
  tr.insert(insertAt, node);
  if (inside) {
    try { tr.setSelection(TextSelection.create(tr.doc, insertAt + (selFrom - from), insertAt + (selTo - from))); } catch { /* keep the mapped selection */ }
  }
  tr.scrollIntoView();
  return true;
}
/** Drag and drop: move the top-level block at `index` before the block at `target`. One undo step. */
export const moveTopBlock = (editor: Editor, index: number, target: number) => editor.commands.moveBlockTo(index, target);
export const BlockMove = Extension.create({
  name: 'pageBlockMove',
  addCommands() {
    return {
      moveBlockTo: (index, target) => ({tr, dispatch}) => {
        if (!dispatch) return index >= 0 && index < tr.doc.childCount && target >= 0 && target <= tr.doc.childCount && target !== index && target !== index + 1;
        return moveTop(tr, index, target);
      },
      moveBlock: direction => ({state, commands}) => {
        const index = state.selection.$from.index(0);
        if (direction < 0 ? index === 0 : index >= state.doc.childCount - 1) return false;
        return commands.moveBlockTo(index, direction < 0 ? index - 1 : index + 2);
      },
    };
  },
});

// ── Table column alignment (GFM :--- / :---: / ---:) ───────────────────────────────────────────────────────────
export const ColumnAlign = Extension.create({
  name: 'pageColumnAlign',
  addCommands() {
    return {
      setColumnAlign: value => ({state, tr, dispatch}) => {
        if (!isInTable(state)) return false;
        const align = value === 'left' || value === 'center' || value === 'right' ? value : null;
        const rect = selectedRect(state), seen = new Set<number>();
        for (let column = rect.left; column < rect.right; column++) {
          for (let row = 0; row < rect.map.height; row++) {
            const offset = rect.map.map[row * rect.map.width + column];
            if (seen.has(offset)) continue;
            seen.add(offset);
            const cell = rect.table.nodeAt(offset);
            if (cell && cell.attrs.align !== align) tr.setNodeMarkup(rect.tableStart + offset, undefined, {...cell.attrs, align});
          }
        }
        if (dispatch) dispatch(tr);
        return true;
      },
    };
  },
});

// ── Images ────────────────────────────────────────────────────────────────────────────────────────────────────
export const PageImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      src: {default: null, renderHTML: attributes => {
        const src = typeof attributes.src === 'string' ? safeLink(attributes.src) : null;
        return src ? {src, loading: 'lazy', referrerpolicy: 'no-referrer'} : {};
      }},
      width: {default: null, parseHTML: el => imageWidth(el.getAttribute('width')),
        renderHTML: attrs => imageWidth(attrs.width) ? {width: attrs.width, style: `width:${attrs.width}`} : {}},
      align: {default: null, parseHTML: el => imageAlign(el.getAttribute('data-align')),
        renderHTML: attrs => imageAlign(attrs.align) ? {'data-align': attrs.align} : {}},
    };
  },
  // The stock rule leaves the typed ")" behind when the image replaces a paragraph's text.
  addInputRules() {
    return [new InputRule({find: imageInput, handler: ({state, range, match}) => {
      const [, syntax, alt, src, title] = match;
      if (!safeLink(src)) return null;
      const from = range.to - syntax.length, $from = state.doc.resolve(from);
      if ($from.parent.type.spec.code) return null;
      const node = this.type.create({src, alt: alt || null, title: title || null});
      const whole = from === $from.start() && range.to === $from.end() && $from.depth > 0;
      if (whole) state.tr.replaceWith($from.before(), $from.after(), node);
      else state.tr.replaceRangeWith(from, range.to, node);
    }})];
  },
  renderMarkdown(node, helpers, ctx) {
    const width = imageWidth(node.attrs?.width), place = imageAlign(node.attrs?.align);
    if (!width && !place) {
      // Escape brackets so alt text such as "a ] b" cannot end the image syntax early and lose the image.
      const alt = String(node.attrs?.alt || '').replace(/\\+$/, '').replace(/[[\]]/g, m => '\\' + m);
      const title = String(node.attrs?.title || '').replace(/"/g, '\\"');
      return `![${alt}](${String(node.attrs?.src || '')}${title ? ` "${title}"` : ''})`;
    }
    const {src = '', alt = '', title = ''} = node.attrs || {};
    return `<img src="${attr(String(src || ''))}" alt="${attr(String(alt || ''))}"${title ? ` title="${attr(String(title))}"` : ''}`
      + `${width ? ` width="${width}"` : ''}${place ? ` data-align="${place}"` : ''}>`;
  },
  addCommands() {
    return {
      ...this.parent?.(),
      setImageAlt: alt => ({commands}) => commands.updateAttributes('image', {alt: String(alt).replace(/\s+/g, ' ').trim().slice(0, MAX_ALT) || null}),
      setImageLayout: layout => ({commands}) => commands.updateAttributes('image', {
        ...('width' in layout ? {width: imageWidth(layout.width)} : {}),
        ...('align' in layout ? {align: imageAlign(layout.align)} : {}),
      }),
    };
  },
});

/** Every content extension a page uses; the editor adds Markdown and its passage decoration. */
export function pageContentExtensions() {
  return [
    StarterKit.configure({undoRedo: false, link: {openOnClick: false}, paragraph: false, heading: false}),
    PageParagraph,
    PageHeading,
    TaskList,
    TaskItem.configure({nested: true}),
    TableKit,
    PageImage,
    Callout,
    PageLayout,
    BlockMove,
    ColumnAlign,
    ...pageFormatMarks,
  ];
}
