import test from 'node:test';
import assert from 'node:assert/strict';
import {viewportRows} from '../src/outline-viewport.mjs';

test('viewport selection matches full filtering at variable heights and keeps offscreen editors', () => {
  let top = 44;
  const layout = Array.from({length: 6000}, (_, i) => {
    const row = {top, height: 20 + i % 17, bullet: {id: String(i)}};
    top += row.height;
    return row;
  });
  for (const start of [-300, 0, 44, 1000, 45000, top, top + 100]) {
    for (const editing of [null, '0', '2500', '5999', 'deleted']) {
      const expected = layout.filter(row => row.bullet.id === editing || row.top + row.height > start && row.top < start + 900);
      assert.deepEqual(viewportRows(layout, start, start + 900, editing), expected);
    }
  }
  assert.deepEqual(viewportRows([], 0, 900, 'missing'), []);
});
