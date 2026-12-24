import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const url = process.env.FEEDS_URL || 'http://127.0.0.1:5414';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url) && url !== 'https://staging.remonook.com')
  throw Error('Guest tests only');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--no-sandbox'],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile ? { width: 390, height: 820 } : { width: 1310, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    let offline = false;
    await p.route('**/api/feeds?*', (route) => {
      assert.equal(route.request().headers()['x-remo-feeds'], '1');
      return route.fulfill(
        offline
          ? { status: 422, json: {} }
          : {
              json: {
                url: 'https://feeds.example.org/feed',
                title: 'Science today',
                entries: ['The hidden life of forests', 'What makes a blue moon?', 'Gardens in space'].map(
                  (title, i) => ({
                    title,
                    url: 'https://feeds.example.org/' + i,
                    summary: 'Explore the science behind this week’s discoveries.',
                    date: 1700000000000 - i * 10000,
                  }),
                ),
              },
            },
      );
    });
    const btn = (name) => p.locator('.rn-feeds').getByRole('button', { name, exact: true }).first();
    async function open() {
      if (mobile) {
        await p.locator('.mobile-nav button').last().click();
        await p.getByRole('menuitem', { name: 'Feeds' }).click();
      } else await p.locator('.sidebar-nav').getByRole('button', { name: 'Feeds' }).click();
    }
    try {
      await p.goto(url + '/#app', { waitUntil: 'domcontentloaded' });
      await open();
      await p.locator('#feed-address').fill('https://feeds.example.org/feed');
      await btn('Subscribe').click();
      await p.locator('.feeds-summary').first().waitFor();
      if (process.env.FEED_SHOTS) await p.screenshot({ path: '/tmp/feeds-' + mobile + '.png' });
      assert.equal(await p.locator('.rn-feeds').evaluate((el) => el.scrollWidth <= el.clientWidth), true);
      const search = p.getByRole('searchbox', { name: 'Search articles' });
      await search.fill('BLUE moon');
      assert.equal(await p.locator('.feeds-summary').count(), 1);
      await search.fill('');
      await btn('Save to Bookmarks').click();
      await btn('Saved').click();
      assert.equal(await p.locator('.feeds-summary').count(), 1);
      await btn('Mark read').click();
      await btn('Unread').click();
      assert.equal(await p.locator('.feeds-summary').count(), 2);
      await p.reload();
      await open();
      await btn('Unread').click();
      assert.equal(await p.locator('.feeds-summary').count(), 2);
      await btn('Saved').click();
      await btn('Open in Bookmarks').waitFor();
      offline = true;
      await btn('Refresh feeds').click();
      await p.locator('.rn-feeds [role=alert]').waitFor();
      assert.equal(await p.locator('.feeds-summary').count(), 1);
      await p.locator('.feeds-summary').first().click();
      assert.equal(await p.locator('.feeds-detail a').getAttribute('href'), 'https://feeds.example.org/0');
      if (mobile) await p.locator('.feeds-results select').selectOption({ index: 1 });
      else await p.locator('.feeds-body aside button').last().click();
      await btn('Unsubscribe').click();
      await p.locator('.feeds-add').getByText('Unsubscribe', { exact: true }).click();
      await p.locator('#feed-address').waitFor();
      assert.deepEqual(errors, []);
      console.log('Passed', mobile ? 'phone' : 'desktop');
    } catch (e) {
      console.log(errors, (await p.locator('body').innerText()).slice(0, 390));
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
