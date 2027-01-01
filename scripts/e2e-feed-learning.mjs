import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const url = process.env.FEEDS_URL || 'http://127.0.0.1:5471';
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
      await btn('Pin to board').click();
      await btn('Pinned').waitFor();
      await p
        .locator('.fr-paper [data-passage]')
        .first()
        .evaluate((el) => window.getSelection().selectAllChildren(el));
      await btn('Create flashcard').click();
      const card = p.getByRole('dialog', { name: 'New flashcard' });
      assert.equal(await card.getByLabel('Answer').inputValue(), 'The article has a memorable passage.');
      await card.getByLabel('Question').fill('What did I read?');
      await btn('Add to Study Desk').click();
      await p.getByText('Saved to Study Desk', { exact: true }).waitFor();
      await btn('Create page').click();
      await p.locator('.page-body').filter({ hasText: 'Two moons' }).waitFor();
      await p.reload({ waitUntil: 'domcontentloaded' });
      await open();
      await entry('Space science');
      await btn('Open page').waitFor();
      await btn('Pinned').waitFor();
      if (mobile) await btn('Back to articles').click();
      await entry('Space video');
      await btn('Watch and take notes').click();
      await p.locator('.youtube-lesson').waitFor();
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
