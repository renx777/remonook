import { desktopInvoke, isApp } from './desktop';

export async function requestFeed(
  url: string,
  signal: AbortSignal,
  { article = false, etag, modified }: { article?: boolean; etag?: string; modified?: string } = {},
) {
  signal.throwIfAborted();
  if (isApp()) {
    const { status, body } = await desktopInvoke<{ status: number; body: string }>(
      'staging_feed_request',
      { url, article, etag, modified },
    );
    signal.throwIfAborted();
    return new Response([204, 205, 304].includes(status) ? null : body, { status, headers: { 'Content-Type': 'application/json' } });
  }

  const headers: Record<string, string> = { 'X-Remo-Feeds': '1' };
  if (etag) headers['X-Remo-ETag'] = etag;
  if (modified) headers['X-Remo-Modified'] = modified;
  const query = new URLSearchParams({ url });
  if (article) query.set('article', '1');
  return fetch('/api/feeds?' + query, { signal, headers, credentials: 'omit', cache: 'no-store' });
}
