import assert from 'node:assert/strict';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {checkSite} from './check-site.mjs';

const page = body => `<!doctype html><meta name="viewport" content="width=device-width">
<link rel="icon" href="data:,"><body>${body}`;
const good = page('<main><h1 id="top">Home</h1><a href="/below/other/">Other</a></main>');
const other = page('<main><h2 id="here">Other</h2><a href="/below/#top">Home</a></main>');

/** Checks a made-up site of two pages and the page for a missing address. */
async function check(files, extra = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), 'site-check-'));
  try {
    const all = {'index.html': good, 'other/index.html': other, '404.html': page('<main>Not found</main>'), ...files};
    for (const [name, text] of Object.entries(all)) {
      if (text === null) continue;
      await mkdir(path.dirname(path.join(dir, name)), {recursive: true});
      await writeFile(path.join(dir, name), text);
    }
    const expected = {pages: ['', 'other'], templates: [], ...extra};
    return (await checkSite({dir, base: '/below/', expected})).problems.join('\n');
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
}

const withBody = body => ({'index.html': page(`<main><h1 id="top">Home</h1>${body}</main>`)});

test('a sound site has no problem', async () => {
  assert.equal(await check({}), '');
});

test('a link to a missing page is named', async () => {
  assert.match(await check(withBody('<a href="/below/gone/">x</a>')), /"\/below\/gone\/" leads to no page/);
});

test('a link to a missing heading is named', async () => {
  assert.match(await check(withBody('<a href="/below/other/#gone">x</a>')), /#gone" names a heading/);
});

test('a link that leaves the base leads nowhere', async () => {
  assert.match(await check(withBody('<a href="/other/">x</a>')), /"\/other\/" leads to no page/);
});

test('a missing file the page asks for is named', async () => {
  assert.match(await check(withBody('<img alt="" src="/below/gone.png">')), /404 for \/below\/gone\.png/);
});

test('a page that was not built, and an unknown one, are named', async () => {
  assert.match(await check({'other/index.html': null}), /other\/index\.html was not built/);
  assert.match(await check({'more/index.html': other}), /more\/index\.html was built but is not a known page/);
});

test('a second main landmark is named', async () => {
  assert.match(await check(withBody('<div role="main">x</div>')), /2 main landmarks/);
});

test('text that is wider than a phone, or cut off, is named', async () => {
  const wide = await check(withBody('<p style="width:500px;margin:0">wide</p>'));
  assert.match(wide, /at 360px, light: the page scrolls sideways/);
  assert.match(wide, /text is cut off: p "wide"/);
  const cut = await check(withBody('<p style="width:40px;overflow:hidden;white-space:nowrap">averylongword</p>'));
  assert.match(cut, /text is cut off: p "averylongword"/);
  const scrolls = await check(withBody('<pre style="overflow:auto">' + 'long '.repeat(200) + '</pre>'));
  assert.equal(scrolls, '');
});

test('a template page with a picture missing is named', async () => {
  const problems = await check({}, {templates: [{id: 'a', pictures: 1}], pages: ['', 'other', 'templates/a']});
  assert.match(problems, /templates\/a\/index\.html was not built/);
  const built = await check(
    {'templates/a/index.html': page('<main>a</main>')},
    {templates: [{id: 'a', pictures: 1}], pages: ['', 'other', 'templates/a']},
  );
  assert.match(built, /0 pictures, not 1/);
});

test('a site with nothing to check does not pass', async () => {
  const problems = await check({'index.html': page('<main>a</main>'), 'other/index.html': null}, {pages: ['']});
  assert.match(problems, /no link was found/);
  assert.match(await check({}, {pages: []}), /no page is expected/);
});
