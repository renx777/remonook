// Two isolated browser contexts. Exercise the real component and service with
// synthetic identities and an in-memory SQLite database, without cloud access.
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { database } from '../tests/shared-task-db.mjs';
import { sharedTasksRoute } from '../cloud/shared-tasks.mjs';
import assert from 'node:assert/strict';
const db = database();
const bundle = await build({
  stdin: {
    contents: `
import {createRoot} from 'react-dom/client'
import {SharedTasks,SharedLauncher} from './src/SharedTasks'
const user={getIdToken:async()=>location.pathname.slice(1)}
function Dialog({children,onClose}){return <div role="dialog" className="image-dialog shared-dialog"><button onClick={onClose}>Close</button>{children}</div>}
createRoot(document.getElementById('root')).render(<SharedTasks user={user} Dialog={Dialog}><SharedLauncher/></SharedTasks>)
`,
    resolveDir: process.cwd(),
    loader: 'tsx',
  },
  bundle: true,
  write: false,
  outdir: 'out',
  jsx: 'automatic',
  plugins: [
    {
      name: 'mock-host',
      setup(b) {
        b.onResolve({ filter: /cloud-config$/ }, () => ({ path: 'config', namespace: 'mock' }));
        b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({
          contents: "export const CLOUD_API='https://example.test'",
        }));
      },
    },
  ],
});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
const button = (p, name) => p.getByRole('button', { name, exact: true });
async function page(id, width) {
  const p = await browser.newPage({ viewport: { width, height: 800 } });
  p.setDefaultTimeout(5000);
  await p.route('**/*', async (r) => {
    const req = r.request();
    if (req.url().endsWith('/shared-tasks')) {
      assert.equal(req.headers().authorization, 'Bearer ' + id);
      const body = req.postData();
      const response = await sharedTasksRoute(
        new Request(req.url(), { method: 'POST', body }),
        { DB: db },
        id,
        (req) => req.arrayBuffer(),
      );
      return r.fulfill({ json: await response.json() });
    }
    return r.fulfill({ contentType: 'text/html', body: '<div id="root"></div>' });
  });
  if(id==='Lee')await p.clock.install({time:new Date()});
  await p.goto('https://example.test/' + id);
  for (const f of bundle.outputFiles)
    if (f.path.endsWith('.css')) await p.addStyleTag({ content: f.text });
    else await p.addScriptTag({ content: f.text });
  await button(p, 'Shared tasks').click();
  await p.getByLabel('Your name').fill(id);
  return p;
}
try {
  const a = await page('Alex', 1200),
    b = await page('Lee', 390);
  await button(a, 'Create 15-minute code').click();
  await b.getByLabel('Have a code?').fill(await a.locator('code').innerText());
  await button(b, 'Request connection').click();
  await b.getByText('Waiting for confirmation').waitFor();
  await button(a, 'Refresh').click();
  await button(a, 'Confirm connection').click();
  await a.getByLabel('Shared task title').fill('Buy groceries');
  const future = new Date(Date.now() + 3600000);
  const date = new Date(future.getTime() - future.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  await a.getByLabel('Remind them (optional)').fill(date);
  await button(a, 'Assign').click();
  await a.getByText('Buy groceries').waitFor();
  await button(b, 'Refresh').click();
  await button(b, 'Accept').click();
  await b
    .getByText(/Lee|Accepted/)
    .first()
    .waitFor();
  await button(b, 'Start').click();
  await b.getByText(/Alex · In progress/).waitFor();
  await button(a, 'Refresh').click();
  await a.getByText(/Lee · In progress/).waitFor();
  assert(await b.evaluate(() => document.body.scrollWidth <= innerWidth));
  await button(b, 'Close').click();
  await b.clock.fastForward(3700000);
  await b.getByText('Reminder · Buy groceries').click();
  await button(b, 'Done').click();
  await b.getByText('Tasks assigned to you will appear here.').waitFor();
  await button(a, 'Refresh').click();
  await a.getByText('To Lee · Done').waitFor();
  await button(a, 'History').click();
  await a.getByText('To Lee · Done').waitFor();
  await a.getByText('Activity').click();
  await a.getByText(/· Accepted/).waitFor();
  console.log('Passed connection, assignment, due alert, activity and completion across two contexts');
} finally {
  await browser.close();
}
