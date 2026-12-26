// Opens every page of the built site, as GitHub Pages would serve it, and lists
// what is wrong with it. Exits with 1 when it finds something.
import {createReadStream} from 'node:fs';
import {readdir, readFile, stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {base as siteBase} from '../site.mjs';

const require = createRequire(new URL('../../package.json', import.meta.url));
const {chromium} = require('@playwright/test');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

/** Serves `dir` below `base` and nothing else, with its 404.html for the rest. */
async function serve(dir, base) {
  const server = createServer(async (request, response) => {
    const {pathname} = new URL(request.url, 'http://localhost');
    let file = pathname.startsWith(base) ? path.join(dir, decodeURIComponent(pathname.slice(base.length))) : null;
    if (file && pathname.endsWith('/')) file = path.join(file, 'index.html');
    const found = file && file.startsWith(dir) && (await stat(file).catch(() => null))?.isFile();
    if (!found) file = path.join(dir, '404.html');
    response.writeHead(found ? 200 : 404, {'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream'});
    createReadStream(file).on('error', () => response.end()).pipe(response);
  });
  await new Promise((done, fail) => server.on('error', fail).listen(0, '127.0.0.1', done));
  return server;
}

/** What a page shows too wide or cut off. Code and tables may scroll in their own box. */
function tooWide() {
  const problems = [];
  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > width) problems.push('the page scrolls sideways');
  for (const element of document.querySelectorAll('body *')) {
    const text = [...element.childNodes].some(node => node.nodeType === 3 && node.textContent.trim());
    if (!text || !element.checkVisibility({visibilityProperty: true, opacityProperty: true})) continue;
    const box = element.getBoundingClientRect();
    // Text for screen readers only takes a pixel.
    if (box.width <= 1 || box.height <= 1) continue;
    let scrolls = false;
    let cut = false;
    for (let at = element; at && at !== document.body; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (style.position === 'absolute' && at.getBoundingClientRect().width <= 1) break;
      if (['auto', 'scroll'].includes(style.overflowX)) scrolls = true;
      else if (['hidden', 'clip'].includes(style.overflowX) && at.scrollWidth > at.clientWidth + 1) {
        cut ||= !scrolls;
      }
    }
    if (cut || (!scrolls && (box.right > width + 1 || box.left < -1))) {
      problems.push(`text is cut off: ${element.tagName.toLowerCase()} "${element.textContent.trim().slice(0, 40)}"`);
    }
  }
  return problems.slice(0, 5);
}

async function htmlFiles(dir) {
  return (await readdir(dir, {recursive: true}))
    .map(file => file.replaceAll('\\', '/'))
    .filter(file => file.endsWith('.html') && !file.startsWith('pagefind/'))
    .sort();
}

/**
 * `expected.pages` are the addresses below the base, without slashes at either
 * end. `expected.templates` says how many pictures each template page shows.
 * `searches` names, for a word, the page that must be among the first five.
 */
export async function checkSite({dir, base, expected, searches = {}}) {
  dir = path.resolve(dir);
  const problems = [];
  const files = await htmlFiles(dir);
  const addressOf = file => base + file.replace(/(^|\/)index\.html$/, '$1');
  const wanted = expected.pages.map(slug => (slug ? `${slug}/index.html` : 'index.html'));
  for (const file of [...wanted, '404.html']) {
    if (!files.includes(file)) problems.push(`${file} was not built`);
  }
  for (const file of files) {
    if (![...wanted, '404.html'].includes(file)) problems.push(`${file} was built but is not a known page`);
  }
  if (!expected.pages.length) problems.push('no page is expected, so nothing would be checked');

  const server = await serve(dir, base);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const links = [];
  const ids = new Map();
  let requests = 0;

  async function open(width, theme, address) {
    const page = await browser.newPage({viewport: {width, height: 800}, colorScheme: theme, reducedMotion: 'reduce'});
    const where = () => `${address} at ${width}px, ${theme}`;
    // The page for a missing address answers with 404 itself.
    const isOwn404 = url => address === `${base}404.html` && url === origin + address;
    page.on('response', response => {
      requests++;
      if (response.status() >= 400 && !isOwn404(response.url())) {
        problems.push(`${where()}: ${response.status()} for ${response.url().replace(origin, '')}`);
      }
    });
    page.on('requestfailed', request => problems.push(`${where()}: no answer for ${request.url()}`));
    page.on('request', request => {
      if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(origin)) {
        problems.push(`${where()}: asks another server for ${request.url()}`);
      }
    });
    page.on('pageerror', error => problems.push(`${where()}: ${error.message}`));
    await page.goto(origin + address, {waitUntil: 'networkidle'});
    await page.evaluate(async () => {
      // Pictures further down load only when asked for.
      for (const image of document.images) image.loading = 'eager';
      await Promise.all([...document.images].map(image => image.decode().catch(() => {})));
      await document.fonts.ready;
    });
    return {page, where};
  }

  try {
    for (const file of files) {
      const address = addressOf(file);
      for (const [width, theme] of [[360, 'light'], [360, 'dark'], [1280, 'light']]) {
        const {page, where} = await open(width, theme, address);
        for (const problem of await page.evaluate(tooWide)) problems.push(`${where()}: ${problem}`);
        const found = await page.evaluate(() => ({
          mains: document.querySelectorAll('main, [role="main"]').length,
          broken: [...document.images].filter(image => !image.naturalWidth).map(image => image.src),
          pictures: [...document.querySelectorAll('main img')].length,
          links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
          ids: [...document.querySelectorAll('[id]')].map(element => element.id),
        }));
        if (found.mains !== 1) problems.push(`${where()}: ${found.mains} main landmarks, not one`);
        for (const image of found.broken) problems.push(`${where()}: the picture ${image} does not show`);
        const template = expected.templates.find(({id}) => address === `${base}templates/${id}/`);
        if (template && found.pictures !== template.pictures) {
          problems.push(`${where()}: ${found.pictures} pictures, not ${template.pictures}`);
        }
        links.push(...found.links.map(href => ({from: address, href})));
        ids.set(address, new Set(found.ids));
        // The menu of a narrow window is a layout of its own.
        const menu = page.getByRole('button', {name: 'Menu'});
        if (width === 360 && (await menu.isVisible())) {
          await menu.click();
          for (const problem of await page.evaluate(tooWide)) {
            problems.push(`${where()}, menu open: ${problem}`);
          }
        }
        await page.close();
      }
    }

    let checked = 0;
    for (const {from, href} of links) {
      const url = new URL(href, origin + from);
      if (url.origin !== origin) continue;
      checked++;
      const target = url.pathname;
      const isPage = ids.has(target);
      const isFile =
        !isPage && target.startsWith(base) && !target.endsWith('/') &&
        (await stat(path.join(dir, decodeURIComponent(target.slice(base.length)))).catch(() => null))?.isFile();
      if (!isPage && !isFile) {
        problems.push(`${from}: the link "${href}" leads to no page`);
      } else if (url.hash && isPage && !ids.get(target).has(decodeURIComponent(url.hash.slice(1)))) {
        problems.push(`${from}: the link "${href}" names a heading that ${target} does not have`);
      }
    }
    if (!checked) problems.push('no link was found, so none was checked');

    for (const [word, slug] of Object.entries(searches)) {
      const {page} = await open(1280, 'light', base);
      try {
        await page.getByRole('button', {name: 'Search'}).click();
        await page.getByRole('dialog').getByRole('textbox').fill(word);
        const results = page.locator('.pagefind-ui__result-inner > .pagefind-ui__result-title a');
        await results.first().waitFor({timeout: 15000});
        const first = (await results.evaluateAll(all => all.map(a => a.getAttribute('href')))).slice(0, 5);
        const address = slug ? `${base}${slug}/` : base;
        if (!first.includes(address)) {
          problems.push(`searching "${word}": ${address} is not among the first five (${first.join(', ')})`);
        }
      } catch (error) {
        problems.push(`searching "${word}" gave no result: ${error.message.split('\n')[0]}`);
      }
      await page.close();
    }
    return {problems: [...new Set(problems)], pages: files.length, links: checked, requests};
  } finally {
    await browser.close();
    server.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const docs = fileURLToPath(new URL('..', import.meta.url));
  const manifest = JSON.parse(await readFile(path.join(docs, '.generated/manifest.json'), 'utf8'));
  const {problems, pages, links, requests} = await checkSite({
    dir: path.join(docs, 'dist'),
    base: siteBase,
    expected: manifest,
    // What a reader searches, and the page that must be among the first five.
    searches: {loading: 'templates', Settings: 'templates/settings', port: 'help/solve-a-problem'},
  });
  for (const problem of problems) console.error(problem);
  console.log(
    `Checked ${pages} pages, ${links} links within the site and ${requests} requests: ${problems.length} problems.`,
  );
  process.exitCode = problems.length ? 1 : 0;
}
