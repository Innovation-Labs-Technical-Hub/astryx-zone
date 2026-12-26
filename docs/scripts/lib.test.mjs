import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import * as lib from './lib.mjs';

const require = createRequire(new URL('../../package.json', import.meta.url));
const {parseSync} = await import(pathToFileURL(require.resolve('vite')));

const template = {
  id: 'invoice',
  name: 'Invoice',
  purpose: 'One invoice',
  states: [{id: 'normal', label: 'Normal'}, {id: 'paid', label: 'Paid in full'}],
  leftOut: 'No empty state.',
  fileName: 'invoice.tsx',
  source: 'const total = 42;\n',
};

test('a Node.js range reads as a sentence', () => {
  assert.equal(
    lib.nodeRange('^22.22.2 || ^24.15.0 || >=26.0.0'),
    '22.22.2 or later in the 22 line, 24.15 or later in the 24 line, or 26 or later',
  );
  assert.equal(lib.nodeRange('>=22.23.4'), '22.23.4 or later');
  assert.throws(() => lib.nodeRange('~22.1.0'), /into words/);
});

test('the install command takes its versions from package.json', () => {
  const dependencies = {
    '@astryxdesign/core': '9.9.9',
    '@astryxdesign/theme-neutral': '9.9.8',
    '@stylexjs/stylex': '^1.0.0',
  };
  assert.equal(
    lib.installCommand({dependencies}),
    'npm install @astryxdesign/core@9.9.9 @astryxdesign/theme-neutral@9.9.8 @stylexjs/stylex@^1.0.0 --save-exact',
  );
  assert.throws(() => lib.installCommand({dependencies: {}}), /no longer depends/);
});

test('a page gets its values, and fails on an unknown or a missing name', () => {
  assert.equal(lib.fill('a.md', 'Run {{run:dev}}.', lib.runValues({scripts: {dev: 'vite'}})), 'Run npm run dev.');
  assert.throws(() => lib.fill('a.md', '{{run:gone}}', {}), /a\.md asks for \{\{run:gone\}\}/);
  assert.throws(() => lib.fill('a.md', 'no props', {props: 'x'}, ['props']), /must say \{\{props\}\}/);
});

test('a code block is not closed by the backticks inside it', () => {
  assert.match(lib.fence('a\n```\nb\n', 'ts'), /^````ts\na\n```\nb\n````$/);
});

test('props are shown with the exported types they name, as written', () => {
  const source = [
    '/** Never shown: not named. */',
    'export type Other = string;',
    "export type State = 'normal' | 'paid';",
    'export interface InvoiceProps {',
    '  /** Where it starts. */',
    '  initialState?: State;',
    '}',
  ].join('\n');
  assert.equal(
    lib.propTypes(parseSync, 'invoice.tsx', source),
    source.slice(source.indexOf('export type State')).replace("'paid';\n", "'paid';\n\n"),
  );
  assert.throws(() => lib.propTypes(parseSync, 'a.tsx', 'export type A = 1;'), /ends in "Props"/);
});

test('a template without a page, or a page without a template, fails', () => {
  assert.throws(() => lib.matchPages([template], []), /"invoice" is in the registry but has no page/);
  assert.throws(() => lib.matchPages([], ['invoice']), /has no template "invoice"/);
  lib.matchPages([template], ['invoice']);
});

test('a template page shows the registry, the hand-written part and the whole source', () => {
  const text = lib.templatePage(template, '## Own\n\n{{props}}', {props: 'THE PROPS'});
  for (const part of [
    'title: "Invoice"',
    'No empty state.',
    '### Paid in full',
    'pictures/invoice-paid.png',
    'THE PROPS',
    'const total = 42;',
  ]) {
    assert.ok(text.includes(part), part);
  }
});

test('a template with something to try must show it on its page', () => {
  const tried = {...template, tryIt: 'Type “fail”.'};
  assert.throws(() => lib.templatePage(tried, '{{props}}', {props: ''}), /\{\{try-it\}\}/);
  assert.match(lib.templatePage(tried, '{{props}}\n{{try-it}}', {props: ''}), /Type “fail”\./);
});

test('the list of templates names every state and shows one picture of each template', () => {
  const text = lib.indexPage([template], '/below/');
  assert.ok(text.includes('[Invoice](/below/templates/invoice/) | One invoice | Normal, Paid in full |'));
  assert.equal(text.match(/!\[/g).length, 1);
});
