import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
const gif = Buffer.from(
  'R0lGODlhAwADAPAAAN5VVQAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAKAAAACwAAAAAAwADAAACA4R/BQAh+QQAKAAAACwAAAAAAwADAIBCX5EAAAACA4R/BQA7',
  'base64',
);
try {
  for (const width of [1280, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 850 } });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto((process.env.BANNER_URL || 'http://127.0.0.1:5234') + '/#app', {
      waitUntil: 'domcontentloaded',
    });
    const row = p
      .locator('.outline-row')
      .filter({ has: p.getByRole('button', { name: 'Ideas', exact: true }) })
      .first();
    const dialog = p.getByRole('dialog', { name: 'Banner', exact: true });
    const button = (name) => dialog.getByRole('button', { name, exact: true });
    const banner = row.locator('.bullet-banner');
    async function open() {
      await row.hover();
      if (width < 500) await row.locator('.text-button').click({ button: 'right' });
      else await row.getByRole('button', { name: 'Bullet actions', exact: true }).first().click();
      await p.locator('[data-command=banner]').first().click();
      await dialog.waitFor();
    }
    await open();
    await button('Dusk').click();
    if (process.env.SHOTS) await p.screenshot({ path: '/tmp/picker' + width + '.png' });
    assert(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await button('Apply banner').click();
    await banner.waitFor();
    assert(await banner.evaluate((e) => getComputedStyle(e).backgroundImage.includes('gradient')));
    await open();
    await button('Use #eee8dc').click();
    await button('Save banner').click();
    assert.equal(await banner.evaluate((e) => getComputedStyle(e).color), 'rgb(0, 0, 0)');
    await open();
    const upload = dialog.locator('input[type=file]');
    await upload.setInputFiles({ name: 'large.gif', mimeType: 'image/gif', buffer: Buffer.alloc(2100000) });
    await dialog.getByRole('alert').waitFor();
    await upload.setInputFiles({ name: 'motion.gif', mimeType: 'image/gif', buffer: gif });
    await button('Save banner').click();
    const photo = async () =>
      p.waitForFunction(() =>
        document.querySelector('.outline-row .bullet-banner')?.style.background.includes('blob:'),
      );
    await photo();
    await p.waitForTimeout(1000);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await photo();
    assert.equal(await row.locator('.note-image').count(), 0);
    const bytes = await banner.evaluate(async (el) =>
      Array.from(
        new Uint8Array(await (await fetch(el.style.background.match(/blob:[^"]+/)[0])).arrayBuffer()),
      ),
    );
    assert.deepEqual(Buffer.from(bytes), gif);
    await row.locator('.bullet-dot-btn').click();
    await p.locator('.zoomed-header .bullet-banner').waitFor();
    await p.locator('.breadcrumbs button').first().click();
    await banner.waitFor();
    await open();
    await button('Remove banner').click();
    await banner.waitFor({ state: 'detached' });
    assert(await row.isVisible());
    if (width === 1280) {
      await p.getByRole('button', { name: 'Add bullet', exact: true }).click();
      const editor = p.locator('.bullet-editor .tiptap.ProseMirror-focused');
      await editor.waitFor();
      await p.keyboard.type('/banner');
      await p.locator('.slash-menu [role=option]').filter({ hasText: 'Banner' }).first().click();
      await dialog.waitFor();
      await dialog.getByLabel('Custom banner color').fill('#154557');
      await button('Apply banner').click();
      const added = p.locator('.outline-row .bullet-banner').first();
      await added.waitFor();
      await added.locator('.text-button,.tiptap').first().click();
      await editor.waitFor();
      await p.keyboard.type('Reading list');
      assert.equal(await editor.innerText(), 'Reading list');
      assert.equal(await added.evaluate((e) => getComputedStyle(e).backgroundColor), 'rgb(21, 69, 87)');
    }
    assert.deepEqual(errors, []);
    console.log('Passed', width);
    await p.close();
  }
} finally {
  await browser.close();
}
