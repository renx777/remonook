import {Extension} from '@tiptap/core';
import {Plugin, PluginKey} from '@tiptap/pm/state';
import {Decoration, DecorationSet} from '@tiptap/pm/view';
import type {Node} from '@tiptap/pm/model';

export const pagePassageKey = new PluginKey<DecorationSet>('pagePassage');
export const PagePassageDecoration = Extension.create({
  name: 'pagePassage',
  addProseMirrorPlugins() {
    return [new Plugin({
      key: pagePassageKey,
      state: {
        init: () => DecorationSet.empty,
        apply(transaction, current) {
          const range = transaction.getMeta(pagePassageKey) as {from:number;to:number}|null|undefined;
          if (range === undefined) return transaction.docChanged ? DecorationSet.empty : current;
          return range ? DecorationSet.create(transaction.doc, [
            Decoration.inline(range.from, range.to, {class: 'page-source-highlight'}),
          ]) : DecorationSet.empty;
        },
      },
      props: {decorations: state => pagePassageKey.getState(state)},
    })];
  },
});

export const pageText = (doc: Node, end = doc.content.size) => doc.textBetween(0, end, '\n');

/** Translate plain-text offsets back to document positions after any reformatting. */
export function pageRange(doc: Node, start: number, end: number) {
  const firstAt = (offset: number) => {
    let low = 0, high = doc.content.size;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (pageText(doc, middle).length < offset) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  return {from: Math.max(1, firstAt(start + 1) - 1), to: firstAt(end)};
}
