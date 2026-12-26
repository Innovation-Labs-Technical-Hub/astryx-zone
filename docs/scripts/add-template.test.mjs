// Adds templates to a copy of the repository the way "Add a template" says, then
// builds the site there and checks it, searches included. The list of templates
// is not edited, so this fails when a new template makes the site's check fail.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cp, mkdtemp, readFile, realpath, rm, symlink, unlink, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
// What the build writes, or installs: none of it is copied.
const LEFT_OUT = /[\\/](node_modules|dist|\.astro|\.generated|content[\\/]docs|assets[\\/]pictures)$/;

// Each is a copy of a template that has a loading state.
const ADDED = [
  {id: 'customer-list', name: 'Customer list', purpose: 'For the people who buy', from: 'record-list'},
  {id: 'order-summary', name: 'Order summary', purpose: 'One order at a glance', from: 'record-detail'},
];

async function addTemplate(copy, {id, name, purpose, from}) {
  const registry = path.join(copy, 'src/templates/registry.ts');
  const local = id.replaceAll('-', '_');
  const text = (await readFile(registry, 'utf8')).replaceAll('\r\n', '\n');
  const list = 'export const templates: Template[] = [\n';
  const found = text.match(new RegExp(`  \\{\\n    id: '${from}',[\\s\\S]*?\\n  \\},\\n`));
  assert.ok(found && text.includes(list), 'the registry no longer has the form this test edits');
  const added = found[0]
    .replace(/id: '[^']*',/, `id: '${id}',`)
    .replace(/name: '[^']*',/, `name: '${name}',`)
    .replace(/purpose: '[^']*',/, `purpose: '${purpose}',`)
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

test('a fifth and a sixth template added as the page says pass the site check', async () => {
  // The real path: the check runs only when it is started by the path it has.
  const copy = await realpath(await mkdtemp(path.join(tmpdir(), 'site-add-')));
  const links = [];
  try {
    for (const name of ['src', 'docs', 'index.html', 'package.json', 'tsconfig.json', 'vite.config.ts']) {
      await cp(path.join(root, name), path.join(copy, name), {
        recursive: true,
        filter: source => !LEFT_OUT.test(source),
      });
    }
    for (const folder of ['node_modules', 'docs/node_modules']) {
      await symlink(path.join(root, folder), path.join(copy, folder), 'junction');
      links.push(path.join(copy, folder));
    }
    for (const template of ADDED) await addTemplate(copy, template);

    run(copy, 'docs/scripts/generate.mjs');
    const require = createRequire(path.join(copy, 'docs/package.json'));
    const astro = path.join(path.dirname(require.resolve('astro/package.json')), 'bin/astro.mjs');
    run(path.join(copy, 'docs'), astro, 'build');
    // 16 pages, the two added and the page for a missing address.
    assert.match(run(copy, 'docs/scripts/check-site.mjs'), /Checked 19 pages, [^\n]* 0 problems\./);
  } finally {
    // The links go first, so that removing the copy cannot reach the packages.
    for (const link of links) await unlink(link);
    await rm(copy, {recursive: true, force: true});
  }
});
