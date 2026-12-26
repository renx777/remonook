import test from 'node:test';
import assert from 'node:assert/strict';
import { publicStory, readingRequests } from '../src/feed-ai.mjs';

const item = {
  title: 'News',
  summary: 'Headline',
  url: 'https://example.com/news?key=private',
  notes: 'private',
};
test('exclude local newsletters and pass only public text into the AI reader', () => {
  assert.equal(publicStory({ ...item, letter: 'private' }), null);
  assert.equal(publicStory({ ...item, url: 'local:newsletter' }), null);
  assert.deepEqual(publicStory(item), { title: 'News', text: 'Headline', full: false });
  assert.deepEqual(publicStory(item, { blocks: [{ text: 'One' }, { text: 'Two' }] }), {
    title: 'News',
    text: 'One\n\nTwo',
    full: true,
  });
});
test('multilingual sections fit the contract and preserve all content', () => {
  const text = 'ಕನ್ನಡ 💡 café '.repeat(1400);
  const parts = readingRequests('Translate', [{ title: 'News', text }], 'Hindi');
  assert.ok(parts.length > 1);
  assert.equal(parts.map((p) => p.context.slice('[1] News\n'.length)).join(''), text);
  for (const p of parts) assert.ok(Buffer.byteLength(p.context) <= 6000);
});
test('bounded, numbered source excerpts with explicit interests and no metadata', () => {
  const stories = Array.from({ length: 5 }, (_, i) =>
    publicStory({ ...item, title: i + '文'.repeat(300), summary: '💡'.repeat(1500) }),
  );
  assert.deepEqual(readingRequests('Compare', stories.slice(0, 1)), []);
  assert.deepEqual(readingRequests('Briefing', stories.concat(stories)), []);
  for (const mode of ['Compare', 'Briefing']) {
    const [r] = readingRequests(mode, stories, 'science');
    assert.equal(r.mode, 'general');
    assert.ok(Buffer.byteLength(r.context) <= 6000);
    assert.doesNotMatch(r.context, /private/);
    assert.match(r.context, /\[5\] 4/);
    assert.equal(r.question.includes('science'), mode === 'Briefing');
  }
});
