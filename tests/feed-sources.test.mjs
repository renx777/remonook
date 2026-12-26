import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, fetchFeed } from '../web/feeds.mjs';
import { subscriptionUrl } from '../src/feeds.mjs';
import { parseLetterFile, makeLetter, addLetter, letterArticle } from '../src/newsletters.mjs';
const url = 'https://example.org/feed.json';
const json = JSON.stringify({
  version: 'https://jsonfeed.org/version/1.1',
  title: 'Bulletin',
  items: [
    {
      url: '/post',
      content_html: '<b>Text &amp; detail</b>',
      date_published: '2026-01-01T00:00:00Z',
      image: 'https://127.0.0.1/private',
    },
    { url: '/post', title: 'Copy' },
    { external_url: 'https://example.org/other', content_text: 'Story' },
    { url: 'http://localhost/admin' },
    { url: 'javascript:alert(1)' },
  ],
});
test('JSON Feed accepts linked stories, filters private URLs, deduplicates and extracts excerpts', () => {
  for (const version of ['1', '1.1']) {
    const data = parseFeed(json.replace('version/1.1', 'version/' + version), url);
    assert.equal(data.entries.length, 2);
    assert.equal(data.entries[0].summary, 'Text & detail');
    assert.equal(data.entries[0].thumbnail, undefined);
    assert.equal(data.entries[0].url, 'https://example.org/post');
  }
  assert.throws(() => parseFeed('{"items":[]}', url));
});
test('discovery checks both public hosts and accepts JSON Feed validators', async () => {
  const hosts = [];
  const result = await fetchFeed('https://news.example.org/', {
    resolveHost: async (host) => hosts.push(host),
    fetcher: async (address, init) => {
      assert.match(init.headers.Accept, /feed\+json/);
      return address === url
        ? new Response(json, { headers: { etag: '"ed1"' } })
        : new Response(
            '<html><link rel="alternate" type="application/feed+json" href="' + url + '"></html>',
          );
    },
  });
  assert.equal(result.etag, '"ed1"');
  assert.deepEqual(hosts, ['news.example.org', 'example.org']);
});
test('publication shortcuts only rewrite matching public paths', () => {
  for (const [input, output] of [
    ['daily.substack.com/archive', 'daily.substack.com/feed'],
    ['medium.com/@journal', 'medium.com/feed/@journal'],
    ['github.com/owner/repo', 'github.com/owner/repo/releases.atom'],
    ['github.com/owner/repo/releases', 'github.com/owner/repo/releases.atom'],
    ['github.com/owner/repo/pulls.atom', 'github.com/owner/repo/pulls.atom'],
    ['news.example.org/feed.json', 'news.example.org/feed.json'],
  ]) {
    assert.equal(subscriptionUrl('https://' + input), 'https://' + output);
  }
  assert.throws(() => subscriptionUrl('https://daily.substack.com/?token=secret'));
});
test('HTML email stays inert, readable and duplicate-safe', async () => {
  const raw =
    'Subject: The weekly\r\nFrom: Publisher <editor@example.org>\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>Hello</p><img src="https://tracker.example.org/pixel"><script>bad()</script><p>Next</p>';
  const draft = await parseLetterFile(new File([raw], 'weekly.eml'));
  assert.equal(draft.publisher, 'Publisher');
  assert.deepEqual(
    letterArticle(draft.body).blocks.map((b) => b.text),
    ['Hello', 'Next'],
  );
  const issue = await makeLetter(draft);
  assert.throws(() => addLetter([issue], issue), /already/);
  assert.throws(() => addLetter(Array(100).fill({}), issue), /full/);
  await assert.rejects(parseLetterFile(new File(['abc'], 'test.exe')));
  await assert.rejects(makeLetter({ ...draft, body: 'x'.repeat(100001) }));
});
