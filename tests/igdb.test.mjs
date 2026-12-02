import test from 'node:test';
import assert from 'node:assert/strict';
import {igdbRoute} from '../cloud/igdb.mjs';
import {route} from '../cloud/worker.mjs';

const endpoint = 'https://worker.example/integrations/igdb/games';
const env = suffix => ({
  IGDB_CLIENT_ID: 'client-' + suffix, IGDB_CLIENT_SECRET: 'secret-' + suffix,
  ARTICLE_RATE_LIMITER: {limit: async ({key}) => ({success: key === 'igdb:account'})},
});

test('IGDB searches and saved slugs use a server token and actual cover art', async () => {
  const config = env('search');
  let tokenRequests = 0;
  let query;
  const fetcher = async (url, init) => {
    if (url.endsWith('/token')) {
      tokenRequests++;
      assert.equal(init.body.get('client_secret'), config.IGDB_CLIENT_SECRET);
      assert.equal(init.body.get('grant_type'), 'client_credentials');
      return Response.json({access_token: 'private-token', expires_in: 3600});
    }
    assert.equal(url, 'https://api.igdb.com/v4/games');
    assert.equal(init.headers.Authorization, 'Bearer private-token');
    query = init.body;
    return Response.json([
      {id: 43, name: 'Hades', slug: 'hades', cover: {image_id: 'co123'}, platforms: [{name: 'PC'}]},
      {id: 44, name: 'No Cover', slug: 'no-cover'},
    ]);
  };
  const res = await igdbRoute(new Request(endpoint + '?q=Hades&year=2020'), config, 'account', fetcher);
  const {games} = await res.json();
  assert.match(query, /search "Hades"; where first_release_date/);
  assert.equal(games[0].poster, 'https://images.igdb.com/igdb/image/upload/t_cover_big/co123.jpg');
  assert.equal(games[1].poster, '');
  assert.doesNotMatch(JSON.stringify(games), /private-token|secret-search/);
  const saved = await igdbRoute(new Request(endpoint + '?slug=hades'), config, 'account', fetcher);
  assert.match(query, /where slug = "hades"; limit 1;/);
  assert.equal((await saved.json()).games.length, 1);
  assert.equal(tokenRequests, 1);
});

test('IGDB requires sign-in, rejects malformed IDs and respects the lookup limit', async () => {
  const config = env('limits');
  const unexpected = () => assert.fail('No upstream request should be made');
  await assert.rejects(route(new Request(endpoint + '?q=Hades'), config, unexpected), {status: 401});
  await assert.rejects(igdbRoute(new Request(endpoint + '?id=1%3B'), config, 'account', unexpected), {status: 400});
  await assert.rejects(igdbRoute(new Request(endpoint + '?q=Hades'), config, 'other', unexpected), {status: 429});
});

test('the Workers runtime can exchange a token and call IGDB through native fetch', async () => {
  const {build} = await import('esbuild');
  const {Miniflare,convertV4MiniflareOptions} = await import(process.env.REMONOOK_WORKER_TEST_RUNTIME || 'miniflare');
  const bundle = await build({
    stdin: {
      contents: `import {igdbRoute} from './cloud/igdb.mjs';
        export default {fetch(request, env) {
          return igdbRoute(request, {...env, ARTICLE_RATE_LIMITER: {limit: async () => ({success: true})}}, 'account');
        }};`,
      resolveDir: process.cwd(),
    },
    bundle: true, write: false, format: 'esm', platform: 'browser',
  });
  const hosts = [];
  const worker = new Miniflare(convertV4MiniflareOptions({
    modules: true, script: bundle.outputFiles[0].text, compatibilityDate: '2026-10-24',
    bindings: {IGDB_CLIENT_ID: 'runtime-client', IGDB_CLIENT_SECRET: 'runtime-secret'},
    async outboundService(request) {
      const host = new URL(request.url).hostname;
      hosts.push(host);
      if (host === 'id.twitch.tv') {
        assert.equal((await request.formData()).get('client_id'), 'runtime-client');
        return Response.json({access_token: 'runtime-token', expires_in: 3600});
      }
      assert.equal(request.headers.get('Authorization'), 'Bearer runtime-token');
      return Response.json([{id: 1,name: 'Hades',cover: {image_id: 'co123'}}]);
    },
  }));
  try {
    const response = await worker.dispatchFetch(endpoint + '?q=Hades');
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal((await response.json()).games[0].title, 'Hades');
    assert.deepEqual(hosts,['id.twitch.tv','api.igdb.com']);
  } finally {
    await worker.dispose();
  }
});
