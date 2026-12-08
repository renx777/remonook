import {RemoColor, RemoHighlight, RemoMask} from './editor';
import {RemoRough} from './RoughAnnotation';
import {parseRoughStyle, roughStyle} from './rough-annotations.mjs';

const hex = (value: unknown, fallback: string) =>
  typeof value === 'string' && /^[\da-f]{6}$/i.test(value) ? value : fallback;

// Markdown has no native syntax for these marks. Inline HTML keeps the same
// attributes that the outline already understands, including in exported files.
export const pageFormatMarks = [
  RemoColor.extend({
    parseHTML: () => [{tag: 'span[data-remo-color]', getAttrs: el => ({value: hex(el.dataset.remoColor, '5F6F64')})}],
    renderMarkdown: (node, helpers) => `<span data-remo-color="${hex(node.attrs?.value, '5F6F64')}">${helpers.renderChildren(node)}</span>`,
  }),
  RemoHighlight.extend({
    parseHTML: () => [{tag: 'mark', getAttrs: el => ({value: hex(el.dataset.remoHighlight, 'FFE082')})}],
    renderMarkdown: (node, helpers) => `<mark data-remo-highlight="${hex(node.attrs?.value, 'FFE082')}">${helpers.renderChildren(node)}</mark>`,
  }),
  RemoMask.extend({
    renderMarkdown: (node, helpers) => `<span data-remo-mask="true">${helpers.renderChildren(node)}</span>`,
  }),
  RemoRough.extend({
    renderMarkdown: (node, helpers) => {
      const config = parseRoughStyle(roughStyle(node.attrs?.type, node.attrs?.color));
      const text = helpers.renderChildren(node);
      return config ? `<span data-remo-rough="${config.type}" data-remo-rough-color="${config.color}">${text}</span>` : text;
    },
  }),
];
