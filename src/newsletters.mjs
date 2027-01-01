// Parsing stays in the browser. No HTML is mounted, and no links are followed.
export async function parseLetterFile(file) {
  if (!file.size || file.size > 1024 * 1024)
    throw Error('Choose a nonempty .eml or .txt file up to 1 MiB.');
  if (/\.txt$/i.test(file.name))
    return { title: file.name.slice(0, -4), body: await file.text(), publisher: 'Text file', date: 0 };
  if (!/\.eml$/i.test(file.name)) throw Error('Choose an .eml or .txt file.');
  const { default: PostalMime } = await import('postal-mime');
  const mail = await PostalMime.parse(await file.arrayBuffer());
  let body = mail.text?.trim();
  if (!body && mail.html) {
    const { DOMParser } = await import('linkedom/worker');
    const tree = new DOMParser().parseFromString(
      '<html><body>' + mail.html + '</body></html>',
      'text/html',
    );
    for (const el of tree.querySelectorAll(
      'head,script,style,noscript,iframe,object,embed,form,template,svg,video,audio,img,[hidden]',
    ))
      el.remove();
    for (const el of tree.querySelectorAll('p,br,div,li,h1,h2,h3,h4,tr')) el.after('\n');
    body = tree.documentElement?.textContent?.trim();
  }
  if (!body) throw Error('No readable message found. Paste the newsletter text instead.');
  return {
    title: mail.subject || '',
    publisher: mail.from?.name || 'Email',
    date: Date.parse(mail.date) || 0,
    body,
  };
}

export async function makeLetter({ title, publisher, body, date }) {
  const text = body.replace(/\r\n?/g, '\n').trim();
  const name = title.trim();
  if (!name || !text) throw Error('Enter a title and newsletter text.');
  if (text.length > 100000 || name.length > 240)
    throw Error('Use up to 240 title characters and 100,000 text characters.');
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify([name, text])),
  );
  const url =
    'letter:' + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return {
    url,
    title: name,
    publisher: publisher.trim().slice(0, 120) || 'Newsletter',
    date: date || Date.now(),
    body: text,
    read: false,
  };
}
export function addLetter(list, letter) {
  if (list.some((row) => row.url === letter.url)) throw Error('This issue is already in Newsletters.');
  const next = [letter, ...list];
  if (next.length > 100 || new TextEncoder().encode(JSON.stringify(next)).length > 5 * 1024 * 1024)
    throw Error('Newsletters is full. Remove an issue before importing more.');
  return next;
}
export function letterArticle(body) {
  const blocks = body
    .split(/\n+/)
    .map((text) => text.trim())
    .filter(Boolean)
    .map((text) => ({ text, heading: false }));
  return { blocks, minutes: Math.max(1, Math.ceil(body.split(/\s+/).length / 220)) };
}
