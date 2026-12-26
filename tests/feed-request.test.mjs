import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({
  entryPoints: ['src/feed-request.ts'], bundle: true, format: 'esm', write: false,
});
const {requestFeed} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));

test('native public feed requests preserve query, validators, status and account cancellation', async () => {
  const source = 'https://example.org/feed?sort=recent';
  const task = new AbortController();
  const prior = globalThis.window;
  let pending;
  globalThis.window = {__TAURI_INTERNALS__: {invoke: async (command, args) => {
    assert.equal(command, 'staging_feed_request');
    assert.deepEqual(args, {url: source, article: true, etag: 'tag', modified: undefined});
    if (pending) task.abort();
    return {status: 429, body: '{}'};
  }}};
  try {
    const options = {article: true, etag: 'tag'};
    assert.equal((await requestFeed(source, task.signal, options)).status, 429);
    pending = true;
    await assert.rejects(requestFeed(source, task.signal, options), {name: 'AbortError'});
  } finally {
    globalThis.window = prior;
  }
});
