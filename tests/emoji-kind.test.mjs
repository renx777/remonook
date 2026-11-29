import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogEmojis, isCatalogEmoji as catalogKind, catalogPosterPath as catalogPoster} from '../src/emoji-catalog.mjs';
import {isCatalogEmoji, catalogPosterPath, catalogFallback} from '../src/emoji-kind.mjs';
test('saved artwork identity, posters and Unicode fallback match every supported catalog entry', () => {
  for (const item of catalogEmojis) {
    const saved = {token: item.token, fileName: item.fileName, label: item.label};
    assert.equal(isCatalogEmoji(saved), catalogKind(item), item.token);
    assert.equal(catalogPosterPath(saved), catalogPoster(item), item.token);
    assert.equal(catalogFallback(saved), item.fallback, item.token);
    assert.equal(isCatalogEmoji({...saved, fileName: '../' + item.fileName}), false);
  }
  for (const item of [{token: ':fluent_unknown:', fileName: 'fluent_unknown.png'}, {token: ':custom:',fileName:'custom.json'}, {}, null]) {
    assert.equal(isCatalogEmoji(item), false);
  }
});
