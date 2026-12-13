// Synthetic guest notebook only. Build and serve dist before running this script.
import {chromium} from '@playwright/test';
import {build} from 'esbuild';
import {writeFileSync} from 'node:fs';

const url = process.env.PERF_URL || 'http://127.0.0.1:5274';
if (!/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(url)) throw Error('Run against a local build.');
const fixture = (await build({
  stdin: {
    contents: "import * as data from './src/data.ts';import {bullet} from './src/domain.mjs';globalThis.fixture={data,bullet}",
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, write: false, format: 'iife', platform: 'browser',
  define: {'import.meta.env': '{}'}, logLevel: 'silent',
})).outputFiles[0].text;
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox']});
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 1000}, serviceWorkers: 'block'});
  await page.goto(url + '/#app');
  await page.locator('.outline-scroll').waitFor();
  await page.evaluate(fixture);
  await page.evaluate(async () => {
    const {data, bullet} = globalThis.fixture;
    const notes = Array.from({length: 6000}, (_, i) => bullet('perf-' + i, {
      text: 'Research note ' + i + ' about learning and knowledge #topic' + i % 80,
      position: i,
    }));
    await data.save(await data.load(), data.withNodes(data.empty(), notes), 'performance fixture');
  });
  await page.reload();
  await page.locator('[data-node-id="perf-0"]').waitFor();
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', {rate: 4});
  await client.send('Profiler.enable');
  const scrollOnly = process.env.PERF_SCROLL_ONLY === '1';
  if (!scrollOnly) await client.send('Profiler.start');
  const settingsMs = [];
  for (let i = 0; i < (scrollOnly ? 0 : 7); i++) {
    settingsMs.push(await page.evaluate(async () => {
      const start = performance.now();
      document.querySelector('[aria-label="Settings"]').click();
      while (!document.querySelector('dialog[open]')) await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return performance.now() - start;
    }));
    await page.getByRole('button', {name: 'Close dialog', exact: true}).click();
  }
  if (scrollOnly) await client.send('Profiler.start');
  const scrollFrames = await page.evaluate(async () => {
    const el = document.querySelector('.outline-scroll'), frames = [];
    let last = performance.now();
    for (let i = 0; i < 100; i++) {
      el.scrollTop += 42;
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      frames.push(now - last);
      last = now;
    }
    return frames;
  });
  const {profile} = await client.send('Profiler.stop');
  const path = scrollOnly ? '/tmp/remo-scroll-profile.json' : '/tmp/remo-interaction-profile.json';
  writeFileSync(path, JSON.stringify(profile));
  const popupMs = {};
  for (const [name, selector] of scrollOnly ? [] : [['Commands & notes', '.command-dialog'], ['Outline options', '.outline-popover']]) {
    popupMs[name] = await page.evaluate(async ({name, selector}) => {
      const start = performance.now();
      document.querySelector('[aria-label="' + name + '"]').click();
      while (!document.querySelector(selector)) {
        if (performance.now() - start > 5000) throw Error('Popup failed to open');
        await new Promise(requestAnimationFrame);
      }
      await new Promise(requestAnimationFrame);
      return performance.now() - start;
    }, {name, selector});
    await page.keyboard.press('Escape');
  }
  scrollFrames.sort((a, b) => a - b);
  console.log(JSON.stringify({
    settingsMs, popupMs, scrollMedianMs: scrollFrames[50], scrollP95Ms: scrollFrames[95],
    scrollFramesOver50Ms: scrollFrames.filter(ms => ms > 50).length, scrollSamples: scrollFrames.length, profile: path,
  }, null, 2));
} finally {
  await browser.close();
}
