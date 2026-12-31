import test from 'node:test';
import assert from 'node:assert/strict';
import { empty, withNodes, archive, parseArchive } from './.build/data.mjs';
import { bullet } from '../src/domain.mjs';
import { commandRoute } from '../src/commands.mjs';

test('full backup keeps banner styles, children and the original image attachment', async () => {
  const doc = empty();
  const fileName = 'cover.gif';
  doc.tables.media = [
    {
      id: 'cover',
      bulletId: 'photo',
      fileName,
      mimeType: 'image/gif',
      sourceUrl: '',
      licenseUrl: '',
      credit: 'cover.gif',
      bannerImage: true,
    },
  ];
  const next = withNodes(doc, [
    bullet('photo', { text: 'Trip', banner: fileName }),
    bullet('child', { text: 'Plan', parentId: 'photo', banner: 'Dusk' }),
    bullet('other', { text: 'Books', position: 1, banner: '#234567' }),
  ]);
  const bytes = Buffer.from(
    'R0lGODlhAwADAPAAAN5VVQAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAKAAAACwAAAAAAwADAAACA4R/BQAh+QQAKAAAACwAAAAAAwADAIBCX5EAAAACA4R/BQA7',
    'base64',
  );
  const result = await parseArchive(
    await archive(next, new Map([['media/' + fileName, new Blob([bytes], { type: 'image/gif' })]])),
  );
  assert.deepEqual(
    result.doc.tables.bullets.map((n) => n.banner),
    [fileName, 'Dusk', '#234567'],
  );
  assert.equal(result.doc.tables.bullets[1].parentId, 'photo');
  assert.ok(result.doc.tables.media[0].bannerImage);
  assert.deepEqual(Buffer.from(await result.assets.get('media/' + fileName).arrayBuffer()), bytes);
  assert.equal(commandRoute('banner'), 'action:banner');
});
