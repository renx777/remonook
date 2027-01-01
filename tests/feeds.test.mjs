import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { parseFeed, fetchFeed, handleFeed } from '../web/feeds.mjs';
import { mergeEntries, opmlAddresses, subscriptionsXml, feedUrl } from '../src/feeds.mjs';
const url = 'https://news.example.org/feed';
const rss =
  '<rss><channel><title>News &amp; events</title><item><title>Story</title><link>/story?a=1&amp;b=2</link><description><![CDATA[<b>Good</b> day <img src="x">]]></description></item><item><link>/story?a=1&amp;b=2</link></item><item><link>javascript:alert(1)</link></item></channel></rss>';
test('RSS renders text, de-duplicates safe URLs, preserves read state across refresh', () => {
  const data = parseFeed(rss, url);
  assert.equal(data.title, 'News & events');
  assert.equal(data.entries.length, 1);
  assert.equal(data.entries[0].summary, 'Good day');
  assert.equal(data.entries[0].url, 'https://news.example.org/story?a=1&b=2');
  const [story] = data.entries;
  const updated = mergeEntries([{ ...story, read: true }], [{ ...story, title: 'Correction' }]);
  assert.equal(updated.length, 1);
  assert.equal(updated[0].read, true);
  assert.equal(updated[0].title, 'Correction');
  assert.throws(() => parseFeed('<!DOCTYPE foo>' + rss, url));
  assert.throws(() => parseFeed('<rss><channel>', url));
});
test('Atom and YouTube feeds choose alternate links and support channel IDs', () => {
  const result = parseFeed(
    '<feed xmlns="http://www.w3.org/2005/Atom"><title>Videos</title><entry><title>A</title><link rel="self" href="/meta"/><link href="/watch" rel="alternate"/><published>2026-12-24T00:00:00Z</published></entry></feed>',
    url,
  );
  assert.equal(result.entries[0].url, 'https://news.example.org/watch');
  assert.ok(result.entries[0].date);
  assert.equal(
    feedUrl('https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv'),
    'https://www.youtube.com/feeds/videos.xml?channel_id=UCabcdefghijklmnopqrstuv',
  );
});
test('website discovery and redirects are bounded and checked at every host', async () => {
  const seen = [],
    resolveHost = async (host) => seen.push(host);
  const feed = await fetchFeed(url, {
    resolveHost,
    fetcher: async (target) =>
      target === url
        ? new Response(
            '<!DOCTYPE html><link href="https://rss.example.org/latest" type="application/rss+xml" rel="alternate">',
          )
        : new Response(rss),
  });
  assert.equal(feed.entries.length, 1);
  assert.deepEqual(seen, ['news.example.org', 'rss.example.org']);
  for (const unsafe of [
    'https://localhost/x',
    'https://127.0.0.1/x',
    'http://example.org/',
    'https://user:pass@example.org/',
    'https://example.org/?token=secret',
  ]) {
    assert.throws(() => feedUrl(unsafe));
    await assert.rejects(fetchFeed(url, { resolveHost, fetcher: async () => Response.redirect(unsafe) }));
  }
  await assert.rejects(
    fetchFeed(url, { resolveHost, fetcher: async () => new Response('x'.repeat(1500001)) }),
    /Too large/,
  );
});
test('route rejects cross-site and over-limit requests', async () => {
  const endpoint = 'https://staging.remonook.com/api/feeds?url=' + url;
  const headers = { 'X-Remo-Feeds': '1' };
  assert.equal((await handleFeed(new Request(endpoint), {})).status, 403);
  assert.equal(
    (
      await handleFeed(
        new Request(endpoint, { headers: { ...headers, origin: 'https://bad.example.org' } }),
        {},
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await handleFeed(new Request(endpoint, { headers }), {
        LINK_PREVIEW_LIMITER: { limit: async () => ({ success: false }) },
      })
    ).status,
    429,
  );
});
test('OPML escapes names, exports subscriptions only, ignores unsafe addresses', () => {
  const xml = subscriptionsXml([
    { title: '<one> & "two"', url, entries: [{ title: 'private' }] },
    { title: 'Again', url },
    { title: 'Unsafe', url: 'http://localhost/foo' },
  ]);
  assert.ok(!xml.includes('private'));
  const dom = new JSDOM(xml, { contentType: 'text/xml' });
  assert.deepEqual(opmlAddresses(dom.window.document), { urls: [url], skipped: 1 });
  dom.window.close();
});

test('reader requests only public HTML and returns inert text, with publisher thumbnails on feeds', async () => {
  const resolveHost = async () => {};
  const html =
    '<html><body><article><h2>Welcome</h2><p>' +
    'A forest that shelters many species. '.repeat(10) +
    '</p><script>danger()</script><iframe src="https://example.org"></iframe></article></body></html>';
  const result = await fetchFeed(url, {
    article: true,
    resolveHost,
    fetcher: async () => new Response(html, { headers: { 'content-type': 'text/html' } }),
  });
  assert.match(result.blocks.map((b) => b.text).join(' '), /forest/);
  assert.doesNotMatch(JSON.stringify(result), /danger|iframe|<p>/);
  await assert.rejects(
    fetchFeed(url, { article: true, resolveHost, fetcher: async () => new Response(html) }),
  );
  const item = parseFeed(rss.replace('<item>', '<item><media:thumbnail url="/cover.jpg"/>'), url)
    .entries[0];
  assert.equal(item.thumbnail, 'https://news.example.org/cover.jpg');
});

import { feedMatches, datedEntries } from '../src/feeds.mjs';
test('smart feeds match literal phrases, ignore case and respect exclusions', () => {
  const rule = { smart: true, include: ' Deep learning , c++ ,', exclude: 'sponsored', urls: [] };
  const match = feedMatches(rule);
  assert.ok(match({ searchText: 'c++ news' }));
  assert.ok(match({ searchText: 'deep learning' }));
  assert.ok(!match({ searchText: 'deeplearning' }));
  assert.ok(!match({ searchText: 'sponsored deep learning' }));
  assert.ok(feedMatches({ ...rule, include: '' })({ searchText: 'news' }));
  assert.ok(!feedMatches({ ...rule, smart: false, urls: ['a'] })({ source: { url: 'b' } }));
});
test('time windows include the boundary, omit undated items and keep inputs immutable', () => {
  const day = 86400000;
  const rows = [3, 2, 1, 0].map((date) => ({ item: { date: date * day } }));
  assert.deepEqual(datedEntries(rows, 1, true, day * 3), [rows[1], rows[0]]);
  assert.deepEqual(datedEntries(rows, 0, true, day * 3), [rows[2], rows[1], rows[0], rows[3]]);
  assert.equal(rows[0].item.date, 3 * day);
});

import { downloadSize, readableArticle } from '../src/feeds.mjs';
test('offline text rejects malformed updates and bounds storage without evicting a saved article', () => {
  const article = { minutes: 2, blocks: [{ heading: false, text: '研究 🔬' }] };
  assert.equal(downloadSize([], article), Buffer.byteLength(JSON.stringify(article)));
  for (const data of [
    null,
    {},
    { ...article, blocks: [] },
    { ...article, blocks: [{ text: '  ' }] },
    { ...article, blocks: [{ text: 42 }] },
  ])
    assert.equal(readableArticle(data), false);
  assert.throws(() => downloadSize([{ bytes: 20 * 1024 * 1024 }], article), /limit/);
  const entries = Array(100).fill({ bytes: 50 });
  assert.throws(() => downloadSize(entries, article), /limit/);
  assert.ok(downloadSize(entries.slice(1), article) > 0);
});

import { opmlPlan } from '../src/feeds.mjs';
test('OPML reuses one address across folders, escaping names and excluding private rules', () => {
  const xml = subscriptionsXml(
    [
      { url, title: 'A & B' },
      { url: url + '/2', title: 'Other' },
    ],
    [
      { name: 'R&D', urls: [url] },
      { name: '"Books"', urls: [url] },
      { smart: true, name: 'Private', urls: [url] },
    ],
  );
  assert.ok(!xml.includes('Private'));
  const dom = new JSDOM(xml, { contentType: 'text/xml' });
  assert.deepEqual(opmlPlan(dom.window.document).rows, [
    { url, title: 'A & B', folders: ['R&D', '"Books"'] },
    { url: url + '/2', title: 'Other', folders: [] },
  ]);
  dom.window.close();
});
test('OPML preserves nested paths and skips invalid subscriptions', () => {
  const dom = new JSDOM(
    '<opml><body><outline title="First"><outline text="Second"><outline xmlUrl="' +
      url +
      '"/><outline xmlUrl="http://localhost"/></outline></outline></body></opml>',
    { contentType: 'text/xml' },
  );
  assert.deepEqual(opmlPlan(dom.window.document), {
    rows: [{ url, title: '', folders: ['First / Second'] }],
    skipped: 1,
  });
  dom.window.close();
});

test('reader keeps lists, code and quotes, shortens very long articles and accepts large pages', async () => {
  const resolveHost = async () => {};
  const page = (inner, pad = '') =>
    new Response('<html><body><article>' + inner + '</article>' + pad + '</body></html>', {
      headers: { 'content-type': 'text/html' },
    });
  const intro = '<p>' + 'A forest that shelters many species. '.repeat(10) + '</p>';
  const rich = await fetchFeed(url, {
    article: true,
    resolveHost,
    fetcher: async () =>
      page(intro + '<ul><li>Oak</li><li>Ash</li></ul><pre>if (x) {\n  grow();\n}</pre><blockquote>Leaves fall.</blockquote>'),
  });
  assert.deepEqual(
    rich.blocks.slice(1).map((b) => [b.kind, b.text]),
    [
      ['item', 'Oak'],
      ['item', 'Ash'],
      ['code', 'if (x) {\n  grow();\n}'],
      ['quote', 'Leaves fall.'],
    ],
  );
  assert.ok(readableArticle(rich));
  assert.equal(rich.truncated, undefined);
  const long = await fetchFeed(url, {
    article: true,
    resolveHost,
    fetcher: async () => page(Array.from({ length: 2500 }, (_, i) => '<p>Paragraph ' + i + ' about the canopy and its many residents.</p>').join('')),
  });
  assert.equal(long.blocks.length, 2000);
  assert.equal(long.truncated, true);
  assert.ok(readableArticle(long));
  // A news page with heavy markup still opens. Feeds keep the smaller bound.
  const heavy = await fetchFeed(url, {
    article: true,
    resolveHost,
    fetcher: async () => page(intro, '<div hidden>' + 'x'.repeat(2000000) + '</div>'),
  });
  assert.match(heavy.blocks[0].text, /forest/);
  await assert.rejects(
    fetchFeed(url, { article: true, resolveHost, fetcher: async () => page(intro, 'x'.repeat(5000001)) }),
    /Too large/,
  );
  assert.ok(!readableArticle({ ...rich, blocks: [{ text: 'x', heading: false, kind: 'script' }] }));
});
