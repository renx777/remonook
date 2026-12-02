// Read-only provider smoke using the dedicated staging test account.
import assert from 'node:assert/strict';

const api = 'https://remo-sync-staging.remo-978fb.workers.dev';
assert.equal(process.env.VITE_CLOUD_API, api);
assert.equal(process.env.VITE_FIREBASE_PROJECT_ID, 'remonook-staging');
const health = await (await fetch(api + '/health', {signal: AbortSignal.timeout(15000)})).json();
if (!health.igdb) {
  console.log('IGDB credentials are not configured. Skipping the staging lookup.');
  process.exit(0);
}
assert.ok(process.env.E2E_EMAIL && process.env.E2E_PASSWORD, 'Configure the staging test account.');
const endpoint = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + process.env.VITE_FIREBASE_API_KEY;
const auth = await fetch(endpoint, {
  method: 'POST', headers: {'Content-Type': 'application/json'}, signal: AbortSignal.timeout(15000),
  body: JSON.stringify({email: process.env.E2E_EMAIL,password: process.env.E2E_PASSWORD,returnSecureToken: true}),
});
assert.ok(auth.ok, 'Could not sign in to the staging test account (' + auth.status + ').');
const {idToken} = await auth.json();
assert.ok(idToken, 'The staging sign-in did not return a token.');
for (const query of ['slug=hades','q=Hades&year=2020']) {
  const response = await fetch(api + '/integrations/igdb/games?' + query, {
    headers: {Authorization: 'Bearer ' + idToken}, signal: AbortSignal.timeout(45000),
  });
  const {games,error} = await response.json();
  assert.ok(response.ok, 'IGDB lookup failed (' + response.status + '). ' + (error || ''));
  const game = games.find(game => game.title === 'Hades' && game.year === '2020');
  assert.ok(game?.poster?.startsWith('https://images.igdb.com/'), 'IGDB did not return the Hades cover.');
}
console.log('IGDB slug lookup and title/year search returned the Hades cover.');
