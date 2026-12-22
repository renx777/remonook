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

test('catalog tokens read as emoji in plain text and before their record syncs', async () => {
  const {catalogTokensAsText, emojiPlainText, hasEmojiToken} = await import('../src/emoji-kind.mjs');
  assert.equal(catalogTokensAsText('Ideas :noto_1f680: and :fluent_1f525:'), 'Ideas 🚀 and 🔥');
  assert.equal(catalogTokensAsText('Flag :twemoji_1f1ee_1f1f3: ok'), 'Flag 🇮🇳 ok');
  assert.equal(catalogTokensAsText('time 10:30: :not_an_emoji:'), 'time 10:30: :not_an_emoji:');
  const custom = new Map([[':party:', {token: ':party:', fileName: 'party.json', fallback: '🎉'}]]);
  assert.equal(emojiPlainText('Launch :party: :noto_1f680:', custom), 'Launch 🎉 🚀');
  assert.equal(hasEmojiToken('plain title', null), false);
  assert.equal(hasEmojiToken('Trip :noto_1f680:', null), true);
  assert.equal(hasEmojiToken('Launch :party:', /:party:/g), true);
});
