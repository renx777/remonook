// Markdown shortcuts while typing in a Page, on top of the ones StarterKit already provides
// (headings, lists, tasks, quotes, code, rules, bold, italic, strike, inline code). See docs/PAGES.md.
import {Extension, InputRule, markInputRule} from '@tiptap/core';
import type {EditorState, Transaction} from '@tiptap/pm/state';
import {TextSelection} from '@tiptap/pm/state';
import {CALLOUT_TYPES} from './page-blocks';
import {safeLink} from './media.mjs';
import {tableHeaderCells, typedLink} from './page-markdown.mjs';

const CALLOUT_MARKER = new RegExp(`^\\[!(${CALLOUT_TYPES.join('|')})\\]$`, 'i');

/** `[!NOTE]` typed as the first line of a quote turns the quote into that callout. */
function calloutFromQuote(state: EditorState, tr: Transaction, markerEnd: number, type: string) {
  const {$from} = state.selection;
  const callout = state.schema.nodes.callout;
  if (!callout || $from.depth < 2 || $from.parent.type.name !== 'paragraph' || $from.node(-1).type.name !== 'blockquote' || $from.index(-1) !== 0) return false;
  tr.delete($from.start(), markerEnd).setNodeMarkup($from.before(-1), callout, {type: type.toLowerCase()});
  return true;
}

export const PageMarkdownInput = Extension.create({
  name: 'pageMarkdownInput',
  priority: 200,

  addInputRules() {
    const {schema} = this.editor;
    const rules: InputRule[] = [];
    if (schema.marks.remoHighlight) rules.push(markInputRule({
      find: /(?:^|\s)(==(?!\s)([^=]+?)(?<!\s)==)$/, type: schema.marks.remoHighlight, getAttributes: {value: 'FFE082'}}));
    if (schema.marks.underline) rules.push(markInputRule({
      find: /(?:^|\s)(\+\+(?!\s)([^+]+?)(?<!\s)\+\+)$/, type: schema.marks.underline}));
    if (schema.marks.link) rules.push(new InputRule({
      find: /(?:^|[^!\\])\[[^\]\n]+\]\(\s*[^)\s]+\s*\)$/,
      handler: ({state, range, match}) => {
        const found = typedLink(match[0], safeLink);
        if (!found) return null;
        const from = range.to - found.length, $from = state.doc.resolve(from);
        if ($from.parent.type.spec.code || state.doc.rangeHasMark(from, range.to, schema.marks.code)) return null;
        const marks = [...$from.marks().filter(mark => mark.type !== schema.marks.link), schema.marks.link.create({href: found.href})];
        state.tr.replaceWith(from, range.to, schema.text(found.label, marks)).removeStoredMark(schema.marks.link);
      },
    }));
    if (schema.nodes.callout) rules.push(new InputRule({
      find: new RegExp(`^\\[!(${CALLOUT_TYPES.join('|')})\\]\\s$`, 'i'),
      handler: ({state, range, match}) => {
        // The rule's own transaction, so Backspace right after can undo the conversion.
        if (!calloutFromQuote(state, state.tr, range.to, match[1])) return null;
      },
    }));
    return rules;
  },

  addKeyboardShortcuts() {
    return {
      Enter: ({editor}) => {
        const {state} = editor, {selection} = state, {$from} = selection;
        if (!selection.empty || $from.parent.type.name !== 'paragraph' || $from.parentOffset !== $from.parent.content.size) return false;
        const text = $from.parent.textContent;
        const marker = CALLOUT_MARKER.exec(text.trim());
        if (marker) {
          const tr = state.tr;
          if (!calloutFromQuote(state, tr, $from.end(), marker[1])) return false;
          editor.view.dispatch(tr);
          return true;
        }
        const cells = $from.depth === 1 ? tableHeaderCells(text) : null;
        const {table, tableRow, tableHeader, tableCell, paragraph} = state.schema.nodes;
        if (!cells || !table || !tableRow || !tableHeader || !tableCell) return false;
        const cell = (type: typeof tableCell, value = '') => type.create(null, paragraph.create(null, value ? state.schema.text(value) : undefined));
        const header = tableRow.create(null, cells.map(value => cell(tableHeader, value)));
        const body = tableRow.create(null, cells.map(() => cell(tableCell)));
        const start = $from.before(), tr = state.tr.replaceWith(start, $from.after(), table.create(null, [header, body]));
        const after = start + header.nodeSize + body.nodeSize + 2;
        if (after >= tr.doc.content.size) tr.insert(tr.doc.content.size, paragraph.create());
        // Caret into the first body cell: table, header row, body row, cell, paragraph.
        tr.setSelection(TextSelection.create(tr.doc, start + 1 + header.nodeSize + 3));
        editor.view.dispatch(tr.scrollIntoView());
        return true;
      },
    };
  },
});
