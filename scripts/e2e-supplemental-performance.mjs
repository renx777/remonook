// Packaged local build and isolated synthetic guest data only.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {build} from 'esbuild';

const url = process.env.PERF_URL || 'http://127.0.0.1:5294';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url)) throw Error('Use a local packaged build.');
const runs = Number(process.env.PERF_RUNS || 3);
assert(Number.isSafeInteger(runs) && runs > 0, 'PERF_RUNS must be a positive integer');

const fixture = (await build({
  stdin: {
    contents: "import * as data from './src/data.ts'; import {bullet} from './src/domain.mjs'; globalThis.fixture = {data, bullet};",
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, write: false, platform: 'browser', format: 'iife',
  define: {'import.meta.env': '{}'}, logLevel: 'silent',
})).outputFiles[0].text;
const text = ' Typing remains responsive during saves and view updates.';
const markdown = Array.from({length: 1000}, (_, index) => {
  const content = 'Benchmark block ' + (index + 1);
  return ['## ' + content, '- ' + content, '> ' + content, content][index % 4];
}).join('\n\n');

const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium'});
console.log(JSON.stringify({
  source: process.env.PERF_SOURCE || null, chromium: browser.version(), runs, cpuThrottle: 4,
}));
try {
  for (const phone of [false, true]) {
    for (let run = 1; run <= runs; run++) {
      const context = await browser.newContext({
        viewport: phone ? {width: 390, height: 844} : {width: 1440, height: 1000},
        isMobile: phone, hasTouch: phone, serviceWorkers: 'block',
      });
      try {
        console.log(JSON.stringify({phone, run, ...await measure(context)}));
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}

async function measure(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto(url + '/#app');
  await page.locator('.outline-scroll').waitFor();
  const title = page.getByRole('textbox', {name: 'Page title'});
  const body = page.getByRole('textbox', {name: 'Page content'});
  await page.getByRole('button', {name: 'New page', exact: true}).click();
  await title.fill('Benchmark Page');
  await title.press('Enter');
  await page.getByLabel('Insert', {exact: true}).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', {name: 'Import Markdown', exact: true}).click();
  await (await chooser).setFiles({name: 'benchmark.md', mimeType: 'text/markdown', buffer: Buffer.from(markdown)});
  await body.getByText('Benchmark block 1000', {exact: true}).waitFor({state: 'attached'});
  await page.locator('.breadcrumbs').getByRole('button', {name: /^(My )?Notes$/}).click();
  await page.waitForFunction(() => document.querySelector('.save-status')?.title.includes('Saved'));
  await page.evaluate(fixture);
  await page.evaluate(async () => {
    const {data, bullet} = globalThis.fixture;
    const notes = Array.from({length: 6000}, (_, index) => bullet('perf-' + index, {
      position: index + 3, text: 'Research note ' + index + ' #topic' + index % 80,
    }));
    const collection = [
      bullet('shelf', {position: 1, text: 'Benchmark shelf #views', collapsed: true}),
      ...Array.from({length: 300}, (_, index) => bullet('shelf-' + index, {
        parentId: 'shelf', position: index, text: 'Film ' + index,
      })),
    ];
    const previous = await data.load();
    if (!previous.tables.bullets.some(node => node.text === 'Benchmark Page')) throw Error('Page was not saved');
    let doc = data.withNodes(previous, [...previous.tables.bullets, ...notes, ...collection]);
    doc = {...doc, web: {...doc.web, studyVersion: 2, bulletViews: {shelf: 'grid'}}};
    await data.save(previous, doc, 'synthetic performance notebook');

  });
  await page.reload();

  const pageRow = page.locator('.outline-row').filter({hasText: 'Benchmark Page'});
  await pageRow.getByRole('button', {name: 'Open page', exact: true}).waitFor();

  const client = await context.newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', {rate: 4});
  await client.send('Network.enable');
  await client.send('Network.clearBrowserCache');
  const coldStartup = await startup(page);
  const warmStartup = await startup(page);
  assert(coldStartup.scriptTransferBytes > warmStartup.scriptTransferBytes, 'Serve assets with HTTP cache validators to measure cached reload');

  const note = page.locator('[data-node-id="perf-0"]');
  await note.locator('.text-button').click();
  const editor = note.locator('.tiptap');
  const noteTyping = await typeSample(editor, page, 'Research note 0 #topic0');
  await page.keyboard.press('Escape');

  const gridMs = await activate(page.locator('[data-node-id="shelf"] [aria-label="Zoom into bullet"]'), '.collection-card, .poster-card');
  await page.locator('.breadcrumbs').getByRole('button', {name: /^(My )?Notes$/}).click();

  const openPage = pageRow.getByRole('button', {name: 'Open page', exact: true});
  const pageOpenMs = await activate(openPage, '[aria-label="Page content"] h2');
  const paragraphs = await body.evaluate(element => [...element.children].map(child => child.textContent));
  assert.deepEqual(paragraphs.map(line => line.trim()), Array.from({length: 1000}, (_, index) => 'Benchmark block ' + (index + 1)));
  const pageTyping = await typeSample(body, page, 'Benchmark block 1000', body.locator('p').last());
  assert.deepEqual(errors, []);
  return {coldStartup, warmStartup, noteTyping, gridMs, pageOpenMs, pageTyping};
}

async function startup(page) {
  await page.reload({waitUntil: 'commit'});
  await page.locator('[data-node-id="perf-0"]').waitFor();
  return page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    const ms = performance.now();
    const scriptTransferBytes = performance.getEntriesByType('resource')
      .filter(resource => new URL(resource.name).origin === location.origin && new URL(resource.name).pathname.endsWith('.js'))
      .reduce((size, resource) => size + resource.transferSize, 0);
    return {ms, scriptTransferBytes};
  });
}

async function activate(control, ready) {
  return control.evaluate(async (button, ready) => {
    const start = performance.now();
    button.click();
    while (!document.querySelector(ready)) {
      if (performance.now() - start > 20000) throw Error('Did not reach ' + ready);
      await new Promise(requestAnimationFrame);
    }
    await new Promise(requestAnimationFrame);
    return performance.now() - start;
  }, ready);
}

async function typeSample(editor, page, initial, paragraph = editor) {
  await paragraph.click();
  await page.keyboard.press('End');
  await editor.evaluate(element => {
    globalThis.typingSamples = [];
    element.addEventListener('beforeinput', () => {
      const start = performance.now();
      requestAnimationFrame(() => globalThis.typingSamples.push(performance.now() - start));
    });
  });
  await page.keyboard.type(text, {delay: 45});
  await page.waitForFunction(count => globalThis.typingSamples.length === count, text.length);
  assert.equal(await paragraph.textContent(), initial + text);
  const samples = await page.evaluate(() => globalThis.typingSamples);
  const sorted = samples.toSorted((a, b) => a - b);
  return {medianMs: sorted[Math.ceil(sorted.length / 2) - 1], p95Ms: sorted[Math.ceil(sorted.length * .95) - 1], samples};
}
