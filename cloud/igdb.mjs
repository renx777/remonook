const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const GAMES_URL = 'https://api.igdb.com/v4/games';
const FIELDS = 'id,name,slug,first_release_date,cover.image_id,platforms.name,genres.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name';
let cachedToken;

const fail = (message, status) => { throw Object.assign(Error(message), {status}); };
export const igdbConfigured = env => !!(env.IGDB_CLIENT_ID && env.IGDB_CLIENT_SECRET && env.ARTICLE_RATE_LIMITER);
const names = entries => [...new Set((entries || []).map(entry => entry?.name).filter(Boolean))].slice(0, 5).join(', ');

function gameRecord(game) {
  const image = game.cover?.image_id;
  const year = Number.isFinite(game.first_release_date) ? new Date(game.first_release_date * 1000).getUTCFullYear() : '';
  const companies = game.involved_companies || [];
  const platforms = names(game.platforms);
  return {
    id: String(game.id), title: game.name, year: String(year || ''),
    poster: /^[\w-]+$/.test(image || '') ? 'https://images.igdb.com/igdb/image/upload/t_cover_big/' + image + '.jpg' : '',
    platforms, subtitle: platforms, genres: names(game.genres),
    developer: names(companies.filter(entry => entry.developer).map(entry => entry.company)),
    publisher: names(companies.filter(entry => entry.publisher).map(entry => entry.company)),
    url: /^[a-z0-9-]+$/.test(game.slug || '') ? 'https://www.igdb.com/games/' + game.slug : '',
  };
}

async function getToken(env, fetcher) {
  const id = env.IGDB_CLIENT_ID.trim();
  const secret = env.IGDB_CLIENT_SECRET.trim();
  if (cachedToken?.id === id && cachedToken.secret === secret && cachedToken.expires > Date.now()) return cachedToken;
  const response = await fetcher(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({client_id: id, client_secret: secret, grant_type: 'client_credentials'}),
    redirect: 'manual', signal: AbortSignal.timeout(15000),
  }).catch(() => fail('Could not reach the Twitch token endpoint.', 502));
  if (!response.ok) fail('Twitch could not authorize the IGDB integration.', 503);
  const result = await response.json().catch(() => fail('Twitch returned an unreadable app token response.', 502));
  if (typeof result.access_token !== 'string' || !result.access_token || !Number.isFinite(result.expires_in)) {
    fail('Twitch returned an invalid IGDB app token.', 502);
  }
  cachedToken = {id, secret, value: result.access_token, expires: Date.now() + (result.expires_in - 60) * 1000};
  return cachedToken;
}

export async function igdbRoute(request, env, uid, fetcher = fetch) {
  const {pathname, searchParams} = new URL(request.url);
  if (request.method !== 'GET') fail('Method not allowed.', 405);
  if (pathname !== '/integrations/igdb/games') fail('Not found.', 404);
  if (!igdbConfigured(env)) fail('IGDB is not configured on this server.', 503);
  const id = searchParams.get('id');
  const slug = searchParams.get('slug');
  const single = id !== null || slug !== null;
  const title = searchParams.get('q')?.trim();
  const year = searchParams.get('year') || '';
  if (id !== null ? !/^\d{1,10}$/.test(id) : slug !== null ? !/^[a-z0-9-]{1,150}$/.test(slug) : !title || title.length > 120 || /[\u0000-\u001f\u007f]/.test(title)) {
    fail('Enter a game title of up to 120 characters or a valid IGDB game ID.', 400);
  }
  if (year && !/^(19|20|21)\d{2}$/.test(year)) fail('Enter a valid release year.', 400);
  if (!(await env.ARTICLE_RATE_LIMITER.limit({key: 'igdb:' + uid})).success) {
    fail('IGDB lookup rate limit reached. Try again in a minute.', 429);
  }
  const yearFilter = year ? 'where first_release_date >= ' + Date.UTC(Number(year), 0, 1) / 1000 +
    ' & first_release_date < ' + Date.UTC(Number(year) + 1, 0, 1) / 1000 + '; ' : '';
  const query = 'fields ' + FIELDS + '; ' + (id !== null
    ? 'where id = ' + id + '; limit 1;'
    : slug !== null ? 'where slug = ' + JSON.stringify(slug) + '; limit 1;'
    : 'search ' + JSON.stringify(title) + '; ' + yearFilter + 'limit 10;');

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await getToken(env, fetcher);
      const response = await fetcher(GAMES_URL, {
        method: 'POST', headers: {'Client-ID': token.id, Authorization: 'Bearer ' + token.value, 'Content-Type': 'text/plain', Accept: 'application/json'},
        body: query, redirect: 'manual', signal: AbortSignal.timeout(15000),
      }).catch(() => fail('Could not reach the IGDB games endpoint.', 502));
      if (response.status === 401 && attempt === 0) {
        if (cachedToken === token) cachedToken = undefined;
        continue;
      }
      if (response.status === 429) fail('IGDB is busy. Try again in a minute.', 429);
      if (!response.ok) fail('IGDB could not complete the game lookup (upstream ' + response.status + ').', 502);
      const records = await response.json().catch(() => null);
      if (!Array.isArray(records)) fail('IGDB returned an unreadable game list.', 502);
      const games = records.slice(0, single ? 1 : 10)
        .filter(game => Number.isSafeInteger(game?.id) && typeof game.name === 'string').map(gameRecord);
      if (single && !games.length) fail('That game was not found on IGDB.', 404);
      return Response.json({games}, {headers: {'Cache-Control': 'no-store'}});
    }
  } catch (error) {
    if (error.status) throw error;
    fail('Could not reach IGDB. Try again shortly.', 502);
  }
}
