/** Sorted, non-overlapping layout rows. Preserve a mounted editor outside the window. */
export function viewportRows(layout, top, bottom, editing) {
  let low = 0, high = layout.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (layout[middle].top + layout[middle].height <= top) low = middle + 1;
    else high = middle;
  }
  const visible = [];
  for (let i = low; i < layout.length && layout[i].top < bottom; i++) visible.push(layout[i]);
  if (!editing || visible.some(row => row.bullet.id === editing)) return visible;
  const editor = layout.find(row => row.bullet.id === editing);
  if (editor) {
    if (editor.top < top) visible.unshift(editor);
    else visible.push(editor);
  }
  return visible;
}
