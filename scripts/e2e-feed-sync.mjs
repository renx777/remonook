// Isolate only the publisher fixture. All workspace changes use real signed-in staging sync.
export async function checkFeedSync(A, B, online, synced) {
  const title = 'RSS-' + crypto.randomUUID();
  const url = 'https://feeds.example.org/' + title;
  const a = A.page,
    b = B.page;
  const button = (p, name) => p.getByRole('button', { name, exact: true });
  const source = (p) => p.locator('.feeds-body aside button').filter({ hasText: title });
  const article = (p) => p.locator('.rn-feeds article').filter({ hasText: title });
  const open = async (p) => {
    await p.evaluate(
      ({ title, url }) => {
        const original = window.fetch.bind(window);
        window.fetch = (input, init) => {
          const endpoint = new URL(input instanceof Request ? input.url : input, location.href);
          if (
            endpoint.origin === location.origin &&
            endpoint.pathname === '/api/feeds' &&
            endpoint.searchParams.get('url') === url
          )
            return Promise.resolve(
              Response.json({
                title,
                url,
                entries: [
                  {
                    title: title + ' story',
                    summary: 'Feed sync test',
                    url: url + '/story',
                    date: Date.now(),
                  },
                ],
              }),
            );
          return original(input, init);
        };
      },
      { title, url },
    );
    await p.locator('.sidebar-nav').getByRole('button', { name: 'Feeds' }).click();
    await p.locator('#feed-address, .rn-feeds .feeds-body').first().waitFor();
  };
  await Promise.all([open(a), open(b)]);
  if (!(await a.locator('#feed-address').isVisible())) await button(a, 'Add feed').click();
  await a.locator('#feed-address').fill(url);
  await button(a, 'Subscribe').click();
  await source(a).waitFor();
  try {
    await source(b).click({ timeout: 60000 });
    await button(article(b), 'Mark read').waitFor({ timeout: 60000 });
    await online(B, false);
    await button(article(b), 'Add to reading queue').click();
    await button(article(b), 'Mark read').click();
    await button(article(b), 'Mark unread').waitFor();
    await button(a, 'Manage subscriptions').click();
    const manager = a.getByRole('dialog', { name: 'Manage subscriptions' });
    await manager.getByLabel('Find subscription').fill(title);
    await manager.locator('.fm-list button').filter({ hasText: title }).click();
    await manager.getByLabel('Display name').fill(title + ' renamed');
    await button(manager, 'Save').click();
    await manager
      .locator('.fm-list button')
      .filter({ hasText: title + ' renamed' })
      .waitFor();
    await button(a, 'Close subscriptions').click();
    await synced(A, 60000);
    await online(B, true);
    await source(b).filter({ hasText: 'renamed' }).waitFor({ timeout: 60000 });
    await button(article(a), 'Mark unread').waitFor({ timeout: 60000 });
    await button(article(a), 'Remove from reading queue').waitFor({ timeout: 60000 });
  } finally {
    await online(B, true);
    if (await button(a, 'Close subscriptions').isVisible()) await button(a, 'Close subscriptions').click();
    await source(a).click();
    const remove = button(article(a), 'Remove from reading queue');
    if (await remove.isVisible()) await remove.click();
    await button(a, 'Unsubscribe').click();
    const confirm = a.locator('.feeds-add').filter({ hasText: 'Unsubscribe from ' + title });
    await button(confirm, 'Unsubscribe').click();
    await source(a).waitFor({ state: 'detached' });
    await synced(A, 60000);
  }
  await source(b).waitFor({ state: 'detached', timeout: 60000 });
  console.log('PASS  offline reading queue addition reached the other signed-in browser');
}
