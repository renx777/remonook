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
    await p.addInitScript(() => {
      const synth = new EventTarget();
      window.calls = [];
      Object.assign(synth, {
        getVoices: () => [
          { name: 'Cloud', localService: false },
          { name: 'Local', lang: 'en', localService: true, voiceURI: 'local' },
        ],
        speak: (u) => {
          window.calls.push([u.text, u.rate, u.voice.name]);
          window.last = u;
        },
        cancel: () => window.calls.push('stop'),
      });
      Object.defineProperty(window, 'speechSynthesis', { value: synth });
      window.SpeechSynthesisUtterance = class {
        constructor(text) {
          this.text = text;
        }
      };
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
          ? { minutes: 1, blocks: [{ text: 'First passage.' }, { text: 'Last passage.' }] }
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

      await btn('Add to reading queue').click();
      await entry('Space science');
      await btn('Listen').click();
      // The player lists voices after it renders. Wait for it before counting.
      await p.getByLabel('Device voice').waitFor();
      assert.equal(await p.getByLabel('Device voice').locator('option').count(), 1);
      await btn('Play passage').click();
      await p.getByLabel('Listening speed').selectOption('1.5');
      await p.evaluate(() => window.last.onboundary({ name: 'word', charIndex: 6 }));
      await btn('Pause reading').click();
      await p.evaluate(() => window.last.onend());
      assert.equal(await p.evaluate(() => window.calls.at(-1)), 'stop');
      await btn('Play passage').click();
      assert.equal(await p.evaluate(() => window.calls.at(-1)[0]), 'passage.');
      await btn('Next passage').click();
      assert.deepEqual(await p.evaluate(() => window.calls.at(-1)), ['Last passage.', 1.5, 'Local']);
      // Opening the article marked it read.
      await p.locator('.feed-reader').getByRole('button', { name: 'Mark unread', exact: true }).waitFor();
      await btn('Back to articles').click();
      assert.equal(await p.evaluate(() => window.calls.at(-1)), 'stop');
      await btn('Feed activity').click();
      await p.getByText('1 marked read', { exact: true }).waitFor();
      await btn('30 days').click();
      assert.equal(await p.locator('.feed-bars i').count(), 30);
      await btn('Close activity').click();
      {
        const dashboard = () =>
          p
            .locator(mobile ? '.mobile-nav' : '.sidebar-nav')
            .getByRole('button', { name: 'Dashboard' })
            .click();
        await dashboard();
        for (const title of ['Feed queue', 'Feed activity']) {
          await p.locator('.dash-add-widget').click();
          await btn('Add ' + title + ' widget').click();
        }
        await p.locator('.dash-feed-open').filter({ hasText: '1 queued' }).click();
        if (mobile)
          await p.waitForFunction(() => document.querySelector('.feeds-results select')?.value === 'queue');
        else
          await p
            .locator('.feeds-body aside button[aria-pressed=true]')
            .filter({ hasText: 'Reading queue' })
            .waitFor();
        await dashboard();
        await p.locator('.dash-feed-open').filter({ hasText: '1 marked read' }).click();
        await p.getByRole('dialog', { name: 'Feed activity' }).waitFor();
        await btn('Close activity').click();
        await dashboard();
        await btn('Remove Feed queue widget').click();
        assert.equal(await p.locator('.dash-feed-open').count(), 1);
      }
      assert.deepEqual(errors, []);
      console.log('Passed', mobile ? 'phone' : 'desktop');
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
