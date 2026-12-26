import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const url = process.env.FEEDS_URL || 'http://127.0.0.1:5475';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url) && url !== 'https://staging.remonook.com')
  throw Error('Guest staging only');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--no-sandbox'],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      serviceWorkers: 'block',
      viewport: mobile ? { width: 390, height: 820 } : { width: 1340, height: 850 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    const sent = [];
    await p.addInitScript(() => {
      localStorage.setItem('remo-ai-provider', 'gemini');
      localStorage.setItem('remo-movie-key-gemini', 'test-gemini-key');
    });
    await p.route('https://generativelanguage.googleapis.com/**', (route) => {
      sent.push(route.request().postData());
      return route.fulfill({
        json: { candidates: [{ content: { parts: [{ text: 'Reply ' + sent.length }] } }] },
      });
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(35000);
    const address = 'https://feeds.example.org/news';
    const video = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';
    let videoFetches = 0;
    await p.route('**/api/feeds?*', (route) => {
      const search = new URL(route.request().url()).searchParams;
      if (search.get('url') === video) videoFetches++;
      return route.fulfill({
        json: search.has('article')
          ? { minutes: 1, blocks: [{ text: 'The article has a memorable passage.' }] }
          : {
              url: address,
              title: 'Research',
              entries: [
                { title: 'Space science', url: address + '/one', summary: 'Two moons', date: Date.now() },
                { title: 'Space video', url: video, summary: 'Launch', date: 1 },
              ],
            },
      });
    });
    await p.route('https://**youtube**/**', (route) => route.abort());
    const btn = (name) => p.getByRole('button', { name, exact: true }).first();
    const open = async () => {
      if (mobile) {
        await p.locator('.mobile-nav button').last().click();
        await p.getByRole('menuitem', { name: 'Feeds' }).click();
      } else await p.locator('.sidebar-nav').getByRole('button', { name: 'Feeds' }).click();
    };
    const entry = (title) => p.locator('.feeds-summary').filter({ hasText: title }).click();
    try {
      await p.goto(url + '/#app', { waitUntil: 'domcontentloaded' });
      await open();
      await p.locator('#feed-address').fill(address);
      await btn('Subscribe').click();
      await entry('Space science');

      await p.getByText('The article has a memorable passage.').waitFor();
      await btn('AI reader').click();
      const dialog = p.getByRole('dialog', { name: 'AI reader' });
      await dialog.waitFor();
      assert.equal(sent.length, 0);
      async function generate() {
        const n = sent.length + 1;
        await btn('Generate').click();
        await dialog.getByText('Reply ' + n).waitFor();
        assert.equal(sent.length, n);
        return sent[n - 1];
      }
      assert.match(await generate(), /memorable passage/);
      await btn('Translate').click();
      await dialog.getByLabel('Translate into').fill('Kannada');
      assert.match(await generate(), /Kannada/);
      await btn('Compare').click();
      assert.match(await generate(), /Launch/);
      await dialog.getByLabel('Space video').uncheck();
      assert.equal(await btn('Generate').isDisabled(), true);
      await btn('Close AI reader').click();
      if (mobile) await btn('Back to articles').click();
      await btn('AI briefing and comparison').click();
      await dialog.getByLabel('Space video').uncheck();
      await dialog.getByLabel('What matters to you?').fill('Space research');
      const brief = await generate();
      assert.match(brief, /Space research/);
      assert.doesNotMatch(brief, /Launch|memorable passage/);
      await p.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(videoFetches, 0);
      assert.deepEqual(errors, []);
      console.log('Passed', mobile ? 'phone' : 'desktop');
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
