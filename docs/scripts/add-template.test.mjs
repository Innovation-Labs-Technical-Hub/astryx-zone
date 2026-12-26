// Adds templates to a copy of the repository the way "Add a template" says, then
// builds the site there and checks it, searches included. The list of templates
// is not edited, so this fails when a new template makes the site's check fail.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
// In docs/, what the build writes, or installs: none of it is copied.
const LEFT_OUT = ['node_modules', 'dist', '.astro', '.generated'];

// Each new template is a copy of one of these, which have a loading state.
const COPIED = ['record-list', 'record-detail'];

/** An id that no template or page has yet, so that nothing real is written over. */
function freeId(copy, from) {
  let id = `added-${from}`;
  const taken = () =>
    existsSync(path.join(copy, 'src/templates', id)) || existsSync(path.join(copy, 'docs/pages/templates', `${id}.md`));
  while (taken()) id += '-again';
  return id;
}

async function addTemplate(copy, from) {
  const id = freeId(copy, from);
  const name = id[0].toUpperCase() + id.slice(1).replaceAll('-', ' ');
  const registry = path.join(copy, 'src/templates/registry.ts');
  const local = id.replaceAll('-', '_');
  const text = (await readFile(registry, 'utf8')).replaceAll('\r\n', '\n');
  const list = 'export const templates: Template[] = [\n';
  const found = text.match(new RegExp(`  \\{\\n    id: '${from}',[\\s\\S]*?\\n  \\},\\n`));
  assert.ok(found && text.includes(list), 'the registry no longer has the form this test edits');
  const added = found[0]
    .replace(/id: '[^']*',/, `id: '${id}',`)
    .replace(/name: '[^']*',/, `name: '${name}',`)
    .replace(/purpose: '[^']*',/, `purpose: 'A copy of another template',`)
    .replace(/Component: \w+/, `Component: C_${local}`)
    .replace(/fileName: '[^']*'/, `fileName: '${id}.tsx'`)
    .replace(/source: \w+/, `source: s_${local}`);
  const end = text.indexOf('\n];', text.indexOf(list)) + 1;
  await writeFile(
    registry,
    `import C_${local} from './${id}/${id}';\nimport s_${local} from './${id}/${id}.tsx?raw';\n` +
      text.slice(0, end) +
      added +
      text.slice(end),
  );
  await cp(path.join(copy, `src/templates/${from}/${from}.tsx`), path.join(copy, `src/templates/${id}/${id}.tsx`));
  await cp(path.join(copy, `docs/pages/templates/${from}.md`), path.join(copy, `docs/pages/templates/${id}.md`));
}

function run(cwd, ...args) {
  const {status, stdout, stderr} = spawnSync(process.execPath, args, {
    cwd,
    encoding: 'utf8',
    env: {...process.env, ASTRO_TELEMETRY_DISABLED: '1'},
    maxBuffer: 1 << 26,
  });
  assert.equal(status, 0, `${args.join(' ')}\n${stderr}\n${stdout.slice(-2000)}`);
  return stdout;
}

test('two more templates added as the page says pass the site check', async () => {
  // Inside docs/, so that the copy finds the installed packages of both folders.
  await mkdir(path.join(root, 'docs/.generated'), {recursive: true});
  const copy = await mkdtemp(path.join(root, 'docs/.generated/added-'));
  try {
    const docs = (await readdir(path.join(root, 'docs'))).filter(name => !LEFT_OUT.includes(name));
    const wanted = ['src', 'index.html', 'package.json', 'tsconfig.json', 'vite.config.ts'];
    for (const name of [...wanted, ...docs.map(name => `docs/${name}`)]) {
      await cp(path.join(root, name), path.join(copy, name), {recursive: true});
    }
    for (const from of COPIED) await addTemplate(copy, from);

    run(copy, 'docs/scripts/generate.mjs');
    const require = createRequire(path.join(copy, 'docs/package.json'));
    const astro = path.join(path.dirname(require.resolve('astro/package.json')), 'bin/astro.mjs');
    run(path.join(copy, 'docs'), astro, 'build');
    // No count of pages: it grows with every template and page. The check itself
    // names a page that is missing or unknown.
    assert.match(run(copy, 'docs/scripts/check-site.mjs'), / 0 problems\./);
  } finally {
    await rm(copy, {recursive: true, force: true});
  }
});
