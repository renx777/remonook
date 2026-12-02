import {useEffect,useState} from 'react';
import {auth} from './auth-service';
import {APP_ENV,CLOUD_API,CLOUD_ENABLED} from './cloud-config';

const igdbAvailable = () => APP_ENV === 'staging' && CLOUD_ENABLED && !!auth?.currentUser;

let availability: {expires: number; result: Promise<boolean>} | undefined;
export function useIgdbAvailable(isGameLookup: boolean) {
  const enabled = isGameLookup && igdbAvailable();
  const [configured,setConfigured] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    if (!availability || availability.expires <= Date.now()) {
      const check = fetch(CLOUD_API + '/health', {cache: 'no-store', signal: AbortSignal.timeout(5000)})
        .then(async response => response.ok && (await response.json()).igdb === true)
        .catch(() => false);
      availability = {expires: Date.now() + 30_000, result: check};
    }
    void availability.result.then(ready => { if (active) setConfigured(ready); });
    return () => { active = false; };
  }, [enabled]);
  return enabled && configured;
}

async function getGames(params: Record<string,string>, signal?: AbortSignal) {
  const user = auth?.currentUser;
  if (!user || !igdbAvailable()) throw Error('Sign in to RemoNook staging to use IGDB.');
  const verify = () => {
    if (signal?.aborted || auth?.currentUser !== user) throw new DOMException('Lookup cancelled.', 'AbortError');
  };
  const token = await user.getIdToken();
  verify();
  const response = await fetch(CLOUD_API + '/integrations/igdb/games?' + new URLSearchParams(params), {
    headers: {Authorization: 'Bearer ' + token}, signal, cache: 'no-store',
  });
  const result = await response.json().catch(() => ({}));
  verify();
  if (!response.ok) throw Error(result.error || 'IGDB is unavailable. Try again shortly.');
  if (!Array.isArray(result.games)) throw Error('IGDB returned an unexpected response.');
  return result.games;
}

export const igdb = {
  id: 'igdb', name: 'IGDB', kind: 'game' as const, key: null, idTrait: 'IGDB',
  credit: 'Game data and cover art from IGDB.', submitSearch: true,
  idFromLink: (value: string) => {
    const slug = /^https:\/\/(?:www\.)?igdb\.com\/games\/([a-z0-9-]+)\/?$/.exec(value)?.[1];
    return slug ? 'slug:' + slug : '';
  },
  search: (title: string, year: string, _key: string, signal?: AbortSignal) => getGames({q: title, year}, signal),
  details: async (id: string, _key: string, signal?: AbortSignal) => (await getGames(id.startsWith('slug:') ? {slug: id.slice(5)} : {id}, signal))[0],
  fields: [
    {id: 'poster', trait: 'Cover', label: 'Cover image'},
    {id: 'year', trait: 'Year', label: 'Release year'},
    {id: 'developer', trait: 'Developer', label: 'Developer'},
    {id: 'publisher', trait: 'Publisher', label: 'Publisher'},
    {id: 'platforms', trait: 'Platforms', label: 'Platforms'},
    {id: 'genres', trait: 'Genre', label: 'Genres'},
    {id: 'url', trait: 'IGDB', label: 'IGDB link'},
  ].map(field => ({...field, prop: field.id})),
};
