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
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(35000);
    const address = 'https://feeds.example.org/rss';
    const btn = (name) => p.getByRole('button', { name, exact: true }).first();
    const story = 'https://example.org/launch';
    await p.route('**/api/feeds?*', (route) =>
      route.fulfill({
        json: {
          title: 'Journal',
          url: address,
          entries: ['Moon launch', 'Moon launch', 'Mars', 'Space'].map((title, i) => ({
            title,
            date: Date.now() - 1000 * i,
            summary: 'moon launch',
            url: i < 2 ? story + '?utm_source=' + i : story + '?id=' + i,
          })),
        },
      }),
    );
    const pick = async (value) => {
      if (mobile) await p.getByLabel('Subscription', { exact: true }).selectOption(value);
      else
        await p
          .locator('.feeds-body aside button')
          .filter({
            hasText:
              value === 'queue' ? 'Reading queue' : value === 'alerts' ? 'Keyword alerts' : 'All feeds',
          })
          .click();
    };
    const count = (n) =>
      p.waitForFunction((n) => document.querySelectorAll('.feeds-summary').length === n, n);
    const open = async () => {
      if (mobile) {
        await p.locator('.mobile-nav button').last().click();
        await p.getByRole('menuitem', { name: 'Feeds' }).click();
      } else await p.locator('.sidebar-nav').getByRole('button', { name: 'Feeds' }).click();
    };

    try {
      await p.goto(url + '/#app', { waitUntil: 'domcontentloaded' });
      await open();
      await p.locator('#feed-address').fill(address);
      await btn('Subscribe').click();

      await count(3);
      await btn('Show duplicates (1)').click();
      await count(4);
      await btn('Group duplicates (1)').click();
      await count(3);
      await btn('Add to reading queue').click();
      await btn('Remove from reading queue').waitFor();
      await btn('Add to reading queue').click();
      await pick('queue');
      await count(2);
      await btn('Move to front').click();
      await p.locator('.feeds-summary').first().filter({ hasText: 'Mars' }).waitFor();
      await pick('alerts');
      await btn('Monitor keywords').click();
      const editor = p.getByRole('dialog', { name: 'Organize feeds' });
      await editor.getByLabel('Name', { exact: true }).fill('Lunar');
      await editor.getByLabel('Include', { exact: true }).fill('Moon, Launch');
      await editor.getByLabel('Match all included phrases').check();
      await editor.getByLabel('Titles only').check();
      await btn('Create smart feed').click();
      await count(1);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await open();
      await pick('queue');
      await count(2);
      assert.match(await p.locator('.feeds-summary').first().innerText(), /Mars/);
      await btn('Remove from reading queue').click();
      await count(1);
      await pick('alerts');
      await count(1);
      await p.locator('.feeds-summary').filter({ hasText: 'Lunar' }).waitFor();
      await btn('Mark read').click();
      await count(0);
      await pick('');
      await count(3);
      await btn('Mark unread').waitFor();
      assert.deepEqual(errors, []);
      console.log('Passed', mobile ? 'phone' : 'desktop');
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
