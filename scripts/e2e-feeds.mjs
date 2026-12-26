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
      // Keep simulated publisher requests in Playwright's page routes across reloads.
      serviceWorkers: 'block',
      viewport: mobile ? { width: 390, height: 820 } : { width: 1310, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.setDefaultTimeout(60000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    let feedRequests = 0,
      icons = 0;
    await p.route('https://feeds.example.org/favicon.ico?v=1', (route) => {
      icons++;
      return route.fulfill({ status: 404, body: '' });
    });
    let retryCheck = false;
    const validators = [];
    let offline = false,
      articleRequests = 0;
    await p.route('**/api/feeds?*', (route) => {
      assert.equal(route.request().headers()['x-remo-feeds'], '1');
      if (route.request().url().includes('article=1')) articleRequests++;
      else feedRequests++;
      if (retryCheck) {
        validators.push(route.request().headers()['x-remo-etag']);
        return validators.length === 1
          ? route.fulfill({ status: 429, json: {} })
          : route.fulfill({ json: { unchanged: true } });
      }
      if (!offline && route.request().url().includes('article=1'))
        return route.fulfill({
          json: {
            minutes: 4,
            blocks: Array.from({ length: 36 }, (_, i) => ({
              text:
                'The forest canopy shelters a remarkable variety of life. Read about the plants, insects and birds in section ' +
                i +
                '.',
            })),
          },
        });
      return route.fulfill(
        offline
          ? { status: 422, json: {} }
          : {
              json: {
                url: 'https://feeds.example.org/feed',
                title: 'Science today',
                etag: '"edition-one"',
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
      await btn('Mark read').click();
      retryCheck = true;
      await btn('Refresh feeds').click();
      await p.getByText(/Refresh limit reached/).waitFor();
      await btn('Mark unread').waitFor();
      await p.context().setOffline(true);
      await p.waitForFunction(() => !navigator.onLine);
      await p.context().setOffline(false);
      await p.getByText('Refreshed 1 feed.').waitFor();
      assert.deepEqual(validators, ['"edition-one"', '"edition-one"']);
      retryCheck = false;
      await btn('Mark unread').click();
      // Opening an article marks it read, and the reader stays open under Unread.
      await btn('Unread').click();
      await p.locator('.feeds-summary').first().click();
      await p.locator('.fr-bar [aria-label="Mark unread"]').waitFor();
      assert.equal(await p.locator('.feeds-summary').count(), 3);
      await p.keyboard.press('m');
      await p.locator('.fr-bar [aria-label="Mark read"]').waitFor();
      await p.keyboard.press('m');
      await p.locator('.fr-bar [aria-label="Mark unread"]').waitFor();
      assert.equal(await p.locator('.feed-reader').count(), 1);
      await p.keyboard.press('m');
      await btn('Back to articles').click();
      await btn('All').click();
      assert.equal(await p.locator('.feed-reader').count(), 0);
      // The remaining checks control read state by hand.
      await btn('Manage subscriptions').click();
      await p
        .getByRole('dialog', { name: 'Manage subscriptions' })
        .getByLabel('Mark articles read when opened')
        .uncheck();
      await btn('Close subscriptions').click();
      const count = async (n) =>
        p.waitForFunction((n) => document.querySelectorAll('.feeds-summary').length === n, n);
      const organizer = p.getByRole('dialog', { name: 'Organize feeds' });
      await btn('New folder or smart feed').click();
      await organizer.getByLabel('Name', { exact: true }).fill('Research');
      await organizer.getByRole('checkbox').check();
      await btn('Create folder').click();
      await organizer.waitFor({ state: 'detached' });
      await btn('Newest').click();
      assert.match(await p.locator('.feeds-summary').first().innerText(), /Gardens/);
      await btn('Oldest').click();
      await p.getByLabel('Publication date').selectOption('1');
      await count(0);
      await p.getByLabel('Publication date').selectOption('0');
      await count(3);
      await btn('New folder or smart feed').click();
      await btn('Smart feed').click();
      await organizer.getByLabel('Name', { exact: true }).fill('Space');
      await organizer.getByLabel('Include', { exact: true }).fill('Moon, Space');
      await organizer.getByLabel('Exclude', { exact: true }).fill('Gardens');
      await btn('Create smart feed').click();
      await count(1);
      assert.match(await p.locator('.feeds-summary').first().innerText(), /moon/);
      await p.reload();
      await open();
      const pick = async (name) => {
        if (mobile) {
          // Option labels end with an unread count, such as "Space (1)".
          const picker = p.getByLabel('Subscription', { exact: true });
          const value = await picker.evaluate(
            (el, name) => [...el.options].find((o) => o.text.replace(/ \(\d+\)$/, '') === name)?.value,
            name,
          );
          await picker.selectOption(value);
        }
        else await p.locator('.feeds-body aside button').filter({ hasText: name }).first().click();
      };
      await pick('Space');
      await count(1);
      await btn('Edit feed group').click();
      await btn('Delete').click();
      await btn('Confirm deletion').click();
      await count(3);
      await pick('Research');
      await btn('Edit feed group').click();
      await organizer.getByLabel('Name', { exact: true }).fill('Science folder');
      await btn('Save changes').click();
      await organizer.waitFor({ state: 'detached' });
      await pick('All feeds');
      if (process.env.FEED_SHOTS) await p.screenshot({ path: '/tmp/feeds-' + mobile + '.png' });
      assert.equal(await p.locator('.rn-feeds').evaluate((el) => el.scrollWidth <= el.clientWidth), true);
      const search = p.getByRole('searchbox', { name: 'Search articles' });
      await search.fill('BLUE moon');
      assert.equal(await p.locator('.feeds-summary').count(), 1);
      await search.fill('');
      for (const mode of ['Compact', 'Magazine', 'Grid', 'List']) await btn(mode + ' layout').click();
      await p.locator('.feeds-summary').first().click();
      await p.locator('.fr-paper p').last().waitFor();
      const scroll = p.locator('.fr-scroll');
      await scroll.evaluate((el) => {
        el.scrollTop = 500;
      });
      await p.waitForFunction(() => parseFloat(document.querySelector('.fr-progress i')?.style.width) > 0);
      if (process.env.FEED_SHOTS) await p.screenshot({ path: '/tmp/read-' + mobile + '.png' });
      await p.keyboard.press('m');
      await p.locator('.fr-bar [aria-label="Mark unread"]').waitFor();
      await p.keyboard.press('m');
      await p.locator('.fr-bar [aria-label="Mark read"]').waitFor();
      if (mobile) {
        await scroll.dispatchEvent('touchstart', {
          touches: [{ identifier: 1, clientX: 300, clientY: 150 }],
        });
        await scroll.dispatchEvent('touchend', {
          changedTouches: [{ identifier: 1, clientX: 130, clientY: 150 }],
        });
      } else await p.keyboard.press('j');
      await p.locator('.fr-paper h2').filter({ hasText: 'blue moon' }).waitFor();
      await p.keyboard.press('k');
      await p.waitForFunction(() => document.querySelector('.fr-scroll')?.scrollTop > 300);
      await btn('Focus reading').click();
      await btn('Exit focus').click();
      await btn('Reading settings').click();
      // Check rendered body text, not just the stored preference.
      const body = () =>
        p.locator('.fr-paper p[data-passage]').first().evaluate((el) => {
          const style = getComputedStyle(el);
          return { size: parseFloat(style.fontSize), family: style.fontFamily };
        });
      const initialText = await body();
      assert.equal(initialText.size, Number(await p.locator('.fr-settings').innerText().then((t) => t.match(/\d+/)[0])));
      await btn('Larger text').click();
      assert.equal((await body()).size, initialText.size + 1);
      await btn('Sans').click();
      assert.notEqual((await body()).family, initialText.family);
      await btn('Serif').click();
      assert.equal((await body()).family, initialText.family);
      await btn('Wide lines').click();
      assert.equal(await p.locator('.fr-paper').evaluate((el) => el.style.maxWidth), '880px');
      await btn('Sepia paper').click();
      await p.locator('.feed-reader[data-theme-choice=sepia]').waitFor();
      await btn('Medium lines').click();
      await btn('Theme paper').click();
      await p.keyboard.press('s');
      await p.locator('.fr-bar [aria-label="Open in Bookmarks"]').waitFor();
      const selectPassage = async () =>
        p
          .locator('.fr-paper [data-passage]')
          .nth(6)
          .evaluate((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const s = window.getSelection();
            s.removeAllRanges();
            s.addRange(range);
          });
      await selectPassage();
      if (mobile) await btn('Add note').tap();
      else await btn('Add note').click();
      await p.locator('.fr-notes blockquote').filter({ hasText: 'section 6.' }).waitFor();
      await p.getByRole('textbox', { name: 'Your note' }).fill('Revisit the canopy study');
      await btn('Save to Notes').click();
      await p.waitForFunction(() => CSS.highlights.get('feed-passages')?.size === 1);
      await selectPassage();
      if (mobile) await btn('Highlight').tap();
      else await btn('Highlight').click();
      await btn('Article notes').click();
      await p.locator('.fr-clips').getByText('Revisit the canopy study').waitFor();
      assert.equal(await p.locator('.fr-quote').count(), 1);
      await btn('Show passage').click();
      await btn('Back to articles').click();
      await btn('Saved').click();
      assert.equal(await p.locator('.feeds-summary').count(), 1);
      await btn('Mark read').click();
      await btn('Unread').click();
      assert.equal(await p.locator('.feeds-summary').count(), 2);
      const manager = p.getByRole('dialog', { name: 'Manage subscriptions' });
      await btn('Manage subscriptions').click();
      assert.equal(icons, 0);
      await manager.getByLabel('Load site icons from publishers').check();
      await manager.locator('.fm-list span.feed-icon').waitFor();
      assert.ok(icons > 0);
      await manager.getByLabel('Find subscription').fill('Science');
      await manager.locator('.fm-list button').first().click();
      await manager.getByLabel('Display name').fill('Lab & Science');
      await manager.getByLabel('Pause automatic refresh').check();
      await manager.getByRole('button', { name: 'Save', exact: true }).click();
      await manager.getByText('Lab & Science').waitFor();
      await btn('Close subscriptions').click();
      const prior = feedRequests;
      await btn('Add feed').click();
      const opml =
        '<opml><body><outline text="Physics"><outline xmlUrl="https://feeds.example.org/feed" text="Overwrite"/></outline><outline text="Skip" xmlUrl="https://skip.example.org/feed"/></body></opml>';
      await p
        .locator('.rn-feeds input[type=file]')
        .setInputFiles({ name: 'feeds.opml', mimeType: 'application/xml', buffer: Buffer.from(opml) });
      await p.locator('.fm-preview label').filter({ hasText: 'Skip' }).getByRole('checkbox').uncheck();
      await btn('Import 1').click();
      await pick('Physics');
      // Unread stays selected across subscriptions.
      await count(2);
      await btn('All').click();
      await count(3);
      assert.equal(feedRequests, prior);
      await btn('Refresh feeds').click();
      await p.getByText('Refreshed 1 feed.').waitFor();
      await btn('Add feed').click();
      const download = p.waitForEvent('download');
      await btn('Export OPML').click();
      const file = await download;
      const xml = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8');
      assert.match(xml, /Lab &amp; Science/);
      assert.match(xml, /Physics/);
      assert.match(xml, /Science folder/);
      assert.equal((xml.match(/xmlUrl=/g) || []).length, 2);
      await p.reload();
      await open();
      await btn('Manage subscriptions').click();
      await manager.locator('.fm-list button').first().click();
      assert.equal(await manager.getByLabel('Pause automatic refresh').isChecked(), true);
      assert.equal(await manager.getByLabel('Physics').isChecked(), true);
      await manager.getByLabel('Physics').uncheck();
      await manager.getByRole('button', { name: 'Save', exact: true }).click();
      await manager.locator('.fm-list').waitFor();
      await btn('Close subscriptions').click();
      await pick('Physics');
      await count(0);
      await pick('All feeds');
      await btn('Unread').click();
      assert.equal(await p.locator('.feeds-summary').count(), 2);
      await btn('Saved').click();
      await btn('Open in Bookmarks').waitFor();
      await p.locator('.feeds-summary').first().click();
      await p.waitForFunction(() => CSS.highlights.get('feed-passages')?.size === 1);
      await btn('Back to articles').click();
      offline = true;
      await btn('Refresh feeds').click();
      await p.locator('.rn-feeds [role=alert]').waitFor();
      assert.equal(await p.locator('.feeds-summary').count(), 1);
      await p.locator('.feeds-summary').first().click();
      assert.equal(await p.locator('.fr-source a').getAttribute('href'), 'https://feeds.example.org/0');
      await p.locator('.fr-fallback').getByText('Retry').waitFor();
      await btn('Article notes').click();
      await p.locator('.fr-clips').getByText('Exact location unavailable').waitFor();
      await btn('Close notes').click();
      offline = false;
      await btn('Retry').click();
      await btn('Save offline').click();
      // A saved copy's update and remove controls open from the Offline tool.
      await btn('Offline copy').click();
      await btn('Update offline copy').waitFor();
      await btn('Update offline copy').click();
      await p.waitForFunction(
        () => !document.querySelector('[aria-label="Update offline copy"]')?.disabled,
      );
      const before = articleRequests;
      offline = true;
      await p.reload();
      await open();
      await pick('Offline');
      await count(1);
      await p.locator('.feeds-summary').first().click();
      await p.waitForFunction(() => CSS.highlights.get('feed-passages')?.size === 1);
      assert.equal(articleRequests, before);
      await btn('Offline copy').click();
      await btn('Update offline copy').click();
      await p
        .locator('.fr-download [role=alert]')
        .getByText(/previous copy/)
        .waitFor();
      assert.equal(articleRequests, before + 1);
      await p.locator('.fr-paper p').first().waitFor();
      await btn('Back to articles').click();
      if (mobile)
        await p.getByLabel('Subscription', { exact: true }).selectOption('https://feeds.example.org/feed');
      else await p.locator('.feeds-body aside button').last().click();
      await btn('Unsubscribe').click();
      await p.locator('.feeds-add').getByText('Unsubscribe', { exact: true }).click();
      await p
        .getByText(/MB on this device/)
        .first()
        .waitFor();
      await p.reload();
      await open();
      await p.locator('.feeds-summary').first().click();
      await p.locator('.fr-paper p').first().waitFor();
      assert.equal(articleRequests, before + 1);
      await btn('Offline copy').click();
      await btn('Remove offline copy').click();
      await btn('Remove copy').click();
      await p.locator('#feed-address').waitFor();
      offline = false;
      await p.locator('#feed-address').fill('https://feeds.example.org/feed');
      await btn('Subscribe').click();
      await p.locator('.feeds-summary').first().click();
      await btn('Article notes').click();
      await btn('Open in Notes').click();
      await p.getByText('Revisit the canopy study', { exact: true }).first().waitFor({ timeout: 12000 });
      assert.deepEqual(errors, []);
      console.log('Passed', mobile ? 'phone' : 'desktop');
    } catch (e) {
      console.log(errors, (await p.locator('body').innerText()).slice(-500));
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
