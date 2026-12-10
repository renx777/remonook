// Waits until a just-deployed web build is really being served before browser checks start
// (docs/ENVIRONMENTS.md). Right after `wrangler deploy` returns, the first checks sometimes saw only the
// pre-rendered landing page at /#app: the app script had not started. This gate waits until
//   1. <url>/staging-source.json reports the expected commit, and
//   2. a fresh browser at <url>/#app shows the signed-out app,
// logging failed requests and console errors on each miss, so a real breakage is visible. Read-only.
// Usage: node scripts/wait-for-deploy.mjs <url> <commit> [maxSeconds]
import {chromium} from '@playwright/test';
const [url, commit, max = '240'] = process.argv.slice(2);
if (!/^https:\/\/staging\.remonook\.com$|^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url || '') || !commit) throw Error('Usage: wait-for-deploy.mjs <staging url> <commit> [maxSeconds]');
const deadline = Date.now() + Number(max) * 1000, sleep = ms => new Promise(r => setTimeout(r, ms));

let served = null;
while (Date.now() < deadline) {
  served = await fetch(`${url}/staging-source.json?t=${Date.now()}`, {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null);
  if (served?.commit === commit) break;
  console.log(`Waiting for ${commit.slice(0, 7)}; served: ${served?.commit?.slice(0, 7) || 'nothing yet'}`);
  await sleep(5000);
}
if (served?.commit !== commit) throw Error(`Staging did not serve ${commit} within ${max} s (serving ${served?.commit || 'nothing'}).`);

const browser = await chromium.launch({headless: true, ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {})});
try {
  for (let attempt = 1; Date.now() < deadline; attempt++) {
    const context = await browser.newContext(), page = await context.newPage(), problems = [];
    page.on('requestfailed', r => problems.push(`failed ${r.url()} (${r.failure()?.errorText})`));
    page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text().slice(0, 200)); });
    page.on('pageerror', e => problems.push('page error: ' + e.message.slice(0, 200)));
    const started = Date.now();
    try {
      await page.goto(`${url}/#app`);
      await page.waitForSelector('[aria-label="Account: not signed in"]', {timeout: 20000});
      console.log(`Staging serves ${commit.slice(0, 7)} and the app started in ${Date.now() - started} ms (attempt ${attempt}).`);
      await context.close();
      process.exit(0);
    } catch {
      console.log(`Attempt ${attempt}: the app did not start within 20 s.${problems.length ? ' Problems:\n  ' + [...new Set(problems)].slice(0, 12).join('\n  ') : ' No failed requests or errors were reported.'}`);
    }
    await context.close();
    await sleep(10000);
  }
  throw Error(`The app at ${url}/#app did not start within ${max} s of the deploy.`);
} finally { await browser.close(); }
