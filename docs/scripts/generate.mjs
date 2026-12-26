// Writes what the site is built from and Git does not keep: the pages, a picture
// of every state taken from the running gallery, and the licence of the font.
// Run from the repository root, with the packages of both folders installed.
import {copyFile, mkdir, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {base} from '../site.mjs';
import * as lib from './lib.mjs';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const docs = path.join(root, 'docs');
// The gallery's own tools, not the ones the site has in docs/.
const require = createRequire(path.join(root, 'package.json'));
const vite = await import(pathToFileURL(require.resolve('vite')));
const {chromium} = require('@playwright/test');

const read = async file => (await readFile(file, 'utf8')).replaceAll('\r\n', '\n');
const out = path.join(docs, 'src/content/docs');
const pictures = path.join(docs, 'src/assets/pictures');
const generated = path.join(docs, '.generated');
for (const folder of [out, pictures, generated]) await rm(folder, {recursive: true, force: true});
for (const folder of [out, pictures, generated]) await mkdir(folder, {recursive: true});

const loader = await vite.createServer({
  root,
  logLevel: 'error',
  appType: 'custom',
  server: {middlewareMode: true, ws: false},
  optimizeDeps: {noDiscovery: true},
});
const {templates} = await loader.ssrLoadModule('/src/templates/registry.ts');
const galleryPort = loader.config.server.port;
await loader.close();

const pkg = JSON.parse(await read(path.join(root, 'package.json')));
const docsPkg = JSON.parse(await read(path.join(docs, 'package.json')));
const values = {
  ...lib.runValues(pkg),
  'install-command': lib.installCommand(pkg),
  'astryx-version': pkg.dependencies['@astryxdesign/core'],
  'node-gallery': lib.nodeRange(pkg.engines.node),
  'node-site': lib.nodeRange(docsPkg.engines.node),
  // How a page names a placeholder instead of using it.
  'say-props': '{{props}}',
  'say-try-it': '{{try-it}}',
  'gallery-port': String(galleryPort),
  'next-port': String(galleryPort + 1),
};

const hand = path.join(docs, 'pages');
const handPages = (await readdir(hand, {recursive: true}))
  .map(file => file.replaceAll('\\', '/'))
  .filter(file => file.endsWith('.md'))
  .sort();
const templatePages = handPages
  .filter(file => file.startsWith('templates/'))
  .map(file => path.posix.basename(file, '.md'));
lib.matchPages(templates, templatePages);

const written = [];
async function write(slug, text) {
  const file = path.join(out, `${slug}.md`);
  await mkdir(path.dirname(file), {recursive: true});
  await writeFile(file, text);
  written.push(slug.replace(/(^|\/)index$/, ''));
}

for (const file of handPages.filter(file => !file.startsWith('templates/'))) {
  const stateList = templates
    .map(template => `- ${template.name}: ${template.states.map(({id}) => `\`'${id}'\``).join(', ')}`)
    .join('\n');
  await write(
    file.slice(0, -3),
    lib.fill(`docs/pages/${file}`, await read(path.join(hand, file)), {...values, 'state-list': stateList}),
  );
}
await write('templates/index', lib.indexPage(templates, base));
for (const template of templates) {
  const props = lib.propTypes(vite.parseSync, template.fileName, template.source);
  await write(
    `templates/${template.id}`,
    lib.templatePage(template, await read(path.join(hand, `templates/${template.id}.md`)), {
      ...values,
      props: lib.fence(props, 'ts'),
    }),
  );
}

const fonts = path.dirname(require.resolve('@astryxdesign/theme-neutral/fonts.css'));
await copyFile(path.join(fonts, 'fonts/figtree.LICENSE.txt'), path.join(docs, 'public/figtree-licence.txt'));

// The pictures: the built gallery, each state on its preview address.
const build = {outDir: path.join(generated, 'gallery'), emptyOutDir: true};
await vite.build({root, logLevel: 'error', build});
const gallery = await vite.preview({root, logLevel: 'error', build, preview: {port: 4175, strictPort: true}});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport: {width: 960, height: 640}, reducedMotion: 'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const template of templates) {
    for (const state of template.states) {
      await page.goto(`http://localhost:4175/preview/${template.id}?state=${state.id}`, {
        waitUntil: 'networkidle',
      });
      await page.locator('main, [role="main"]').first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: path.join(pictures, `${template.id}-${state.id}.png`),
        animations: 'disabled',
      });
      if (errors.length) throw new Error(`${template.id}, ${state.id}: ${errors[0]}`);
    }
  }
} finally {
  await browser.close();
  await gallery.close();
}

await writeFile(
  path.join(generated, 'manifest.json'),
  JSON.stringify(
    {
      pages: written.sort(),
      templates: templates.map(({id, states}) => ({id, pictures: states.length})),
    },
    null,
    2,
  ) + '\n',
);
console.log(`Wrote ${written.length} pages and ${templates.flatMap(t => t.states).length} pictures.`);
