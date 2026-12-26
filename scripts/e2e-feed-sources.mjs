import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const url = process.env.FEEDS_URL || 'http://127.0.0.1:5476';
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
    p.setDefaultTimeout(60000);
    const requests = [];
    await p.route('**/api/feeds?*', (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
    await p.route('https://tracker.example.org/**', (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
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
      if (!mobile) {
        await p
          .locator('.sidebar-nav')
          .getByRole('button', { name: /^Inbox/ })
          .click();
        await btn('New capture').click();
        await p.locator('.tiptap:focus').waitFor();
        await p.keyboard.type('Inbox dispatch', { delay: 15 });
        await p.keyboard.press('Escape');
      }
      await open();
      const modal = p.getByRole('dialog', { name: 'Import newsletter' });
      await btn('Import newsletter').click();
      await modal.getByRole('button', { name: 'File' }).click();
      await modal.locator('input[type=file]').setInputFiles({
        name: 'mail.eml',
        mimeType: 'message/rfc822',
        buffer: Buffer.from(
          'Subject: Weekly digest\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>Welcome reader</p><img src="https://tracker.example.org/pixel"><script>bad()</script><p>Private newsletter body</p>',
        ),
      });
      await btn('Import issue').click();
      await entry('Weekly digest');
      await p.locator('.fr-paper p').filter({ hasText: 'Private newsletter body' }).waitFor();
      assert.equal(await btn('AI reader').count(), 0);
      assert.equal(await btn('AI briefing and comparison').count(), 0);
      assert.equal(await p.locator('.fr-paper img, .fr-paper a,.fr-actions').count(), 0);
      await p.keyboard.press('s');
      await btn('Back to articles').click();
      // Opening the issue marked it read.
      await btn('Mark unread').waitFor();
      await p.reload({ waitUntil: 'domcontentloaded' });
      await open();
      await btn('Mark unread').waitFor();
      await p.context().setOffline(true);
      await entry('Weekly digest');
      await p.locator('.fr-paper p').filter({ hasText: 'Welcome reader' }).waitFor();
      await btn('Back to articles').click();
      await btn('Import newsletter').click();
      await modal.getByLabel('Issue title').fill('Another issue');
      await modal.getByLabel('Newsletter text').fill('Reading offline');
      await btn('Import issue').click();
      await p.locator('.feeds-summary').filter({ hasText: 'Another issue' }).waitFor();
      await btn('Remove newsletter').click();
      await btn('Remove issue').click();
      await p.waitForFunction(() => document.querySelectorAll('.feeds-summary').length === 1);
      if (!mobile) {
        await btn('Import newsletter').click();
        await modal.getByRole('button', { name: 'Inbox' }).click();
        await modal.getByLabel('Inbox message').selectOption({ label: 'Inbox dispatch' });
        await btn('Import issue').click();
        await entry('Inbox dispatch');
        await p.locator('.fr-paper p').filter({ hasText: 'Inbox dispatch' }).waitFor();
      }
      assert.deepEqual(requests, []);
      assert.deepEqual(errors, []);
      console.log('Passed', mobile ? 'phone' : 'desktop');
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
