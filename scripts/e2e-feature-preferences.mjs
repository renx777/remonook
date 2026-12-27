import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const base = process.env.FEATURES_URL || 'http://127.0.0.1:5488';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base) && base !== 'https://staging.remonook.com')
  throw Error('Use local or staging guest mode.');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1340, height: 850 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const dialog = page.getByRole('dialog', { name: 'Settings' });
    const button = (root, name) => root.getByRole('button', { name, exact: true });
    const toggle = (name) => dialog.getByRole('switch', { name, exact: true });
    async function newBullet(add = false) {
      if (add) await button(page, 'Add bullet').click();
      else await page.keyboard.press('Enter');
      await page.waitForFunction(
        () => document.querySelector('.bullet-editor .tiptap.ProseMirror-focused')?.textContent === '',
      );
    }
    async function open() {
      if (mobile) await button(page, 'Open navigation').click();
      await button(page.locator(mobile ? '.mobile-sidebar-dialog' : '.sidebar-footer'), 'Settings').click();
      await dialog.waitFor();
      if (!(await toggle('Automatic capitalization').isVisible())) await button(dialog, 'Features').click();
      await toggle('Automatic capitalization').waitFor();
    }
    await page.goto(base + '/#app', { waitUntil: 'domcontentloaded' });
    await open();
    assert.equal(await toggle('Automatic capitalization').isChecked(), false);
    await toggle('Automatic capitalization').check();
    await toggle('Calendar').uncheck();
    await toggle('Feeds').uncheck();
    await toggle('Slash commands').uncheck();
    if (process.env.FEATURE_SHOTS) await page.screenshot({ path: '/tmp/features-' + mobile + '.png' });
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const nav = page.locator(mobile ? '.mobile-nav' : '.sidebar-nav');
    await nav.waitFor();
    assert.equal(await button(nav, 'Calendar').count(), 0);
    if (mobile) {
      await button(nav, 'More').click();
      assert.equal(await page.getByRole('menuitem', { name: 'Feeds' }).count(), 0);
      await page.getByRole('menuitem', { name: 'Pinboard' }).click();
    } else assert.equal(await button(nav, 'Feeds').count(), 0);
    await button(nav, 'Notes').click();
    await newBullet(true);
    await page.keyboard.type('example');
    const editor = page.locator('.bullet-editor .tiptap.ProseMirror-focused');
    assert.equal(await editor.innerText(), 'Example');
    await newBullet();
    await page.keyboard.insertText('é');
    assert.equal(await editor.innerText(), 'É');
    await newBullet();
    await page.keyboard.type('/');
    assert.equal(await page.locator('.slash-menu').count(), 0);
    await page.keyboard.type('test');
    assert.equal(await editor.innerText(), '/test');
    await newBullet();
    await page.keyboard.insertText('lowercase paste');
    assert.equal(await editor.innerText(), 'lowercase paste');
    await open();
    assert.equal(await toggle('Automatic capitalization').isChecked(), true);
    await button(dialog, 'Restore feature defaults').click();
    assert.equal(await toggle('Calendar').isChecked(), true);
    assert.equal(await toggle('Automatic capitalization').isChecked(), false);
    await page.keyboard.press('Escape');
    await button(nav, 'Calendar').waitFor();
    await newBullet(true);
    await page.keyboard.type('lowercase');
    assert.equal(await editor.innerText(), 'lowercase');
    assert.deepEqual(errors, []);
    console.log('Passed', mobile ? 'phone' : 'desktop');
    await page.close();
  }
} finally {
  await browser.close();
}
