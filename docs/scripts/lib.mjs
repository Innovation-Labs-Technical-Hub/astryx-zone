// What `generate.mjs` turns the registry, the template files and `package.json`
// into. Nothing here reads or writes a file.

/** "^22.22.2 || >=26.0.0" as a reader says it. Refuses any other kind of range. */
export function nodeRange(range) {
  const parts = range.split('||').map(part => {
    const match = /^\s*(\^|>=)\s*(\d+)\.(\d+)\.(\d+)\s*$/.exec(part);
    if (!match) throw new Error(`Cannot put the Node.js range "${range}" into words.`);
    const [, sign, major, minor, patch] = match;
    const version = [major, minor, patch].join('.').replace(/(\.0)+$/, '');
    return sign === '>=' ? `${version} or later` : `${version} or later in the ${major} line`;
  });
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')}, or ${parts.at(-1)}`;
}

/** The packages a pasted template needs, at the versions the gallery uses. */
export function installCommand({dependencies}) {
  const names = ['@astryxdesign/core', '@astryxdesign/theme-neutral', '@stylexjs/stylex'];
  const packages = names.map(name => {
    if (!dependencies[name]) throw new Error(`package.json no longer depends on ${name}.`);
    return `${name}@${dependencies[name]}`;
  });
  return `npm install ${packages.join(' ')} --save-exact`;
}

/**
 * Puts the values where a hand-written page says `{{name}}`. A name with no
 * value fails, and so does a page that lacks one of the `required` names.
 */
export function fill(page, text, values, required = []) {
  for (const name of required) {
    if (!text.includes(`{{${name}}}`)) throw new Error(`${page} must say {{${name}}}.`);
  }
  return text.replace(/\{\{([^}\n]+)\}\}/g, (_, name) => {
    if (!Object.hasOwn(values, name)) throw new Error(`${page} asks for {{${name}}}, which is unknown.`);
    return values[name];
  });
}

/** Every `npm run` script, so that a renamed one fails the build. */
export const runValues = ({scripts}) =>
  Object.fromEntries(Object.keys(scripts).map(name => [`run:${name}`, `npm run ${name}`]));

/** A code block that no run of backticks inside the code can close. */
export function fence(code, info) {
  const longest = Math.max(2, ...[...code.matchAll(/`+/g)].map(([run]) => run.length));
  const ticks = '`'.repeat(longest + 1);
  return `${ticks}${info}\n${code.replace(/\n$/, '')}\n${ticks}`;
}

/**
 * The declaration of the file's `…Props` interface and of the types it names
 * that the file exports, as the file writes them.
 */
export function propTypes(parseSync, fileName, source) {
  const {program, comments, errors} = parseSync(fileName, source);
  if (errors.length) throw new Error(`${fileName}: ${errors[0].message}`);
  const exported = new Map();
  for (const node of program.body) {
    const declared = node.type === 'ExportNamedDeclaration' ? node.declaration : null;
    if (!['TSInterfaceDeclaration', 'TSTypeAliasDeclaration'].includes(declared?.type)) continue;
    // The comment that belongs to it is the block that ends right above it.
    const comment = comments.find(
      ({type, end}) => type === 'Block' && end <= node.start && !source.slice(end, node.start).trim(),
    );
    exported.set(declared.id.name, source.slice(comment?.start ?? node.start, node.end));
  }
  const props = [...exported.keys()].filter(name => name.endsWith('Props'));
  if (props.length !== 1) {
    throw new Error(`${fileName} must export one interface whose name ends in "Props".`);
  }
  const wanted = new Set(props);
  for (const name of wanted) {
    for (const word of exported.get(name).replace(/\/\*[\s\S]*?\*\//g, '').match(/\w+/g)) {
      if (exported.has(word)) wanted.add(word);
    }
  }
  return [...exported.keys()].filter(name => wanted.has(name)).map(name => exported.get(name)).join('\n\n');
}

/** Each template needs a hand-written page, and each such page a template. */
export function matchPages(templates, pageIds) {
  for (const {id} of templates) {
    if (!pageIds.includes(id)) {
      throw new Error(
        `The template "${id}" is in the registry but has no page. Write docs/pages/templates/${id}.md.`,
      );
    }
  }
  for (const id of pageIds) {
    if (!templates.some(template => template.id === id)) {
      throw new Error(`docs/pages/templates/${id}.md has no template "${id}" in the registry.`);
    }
  }
}

const plain = text => text.replace(/[\\`*_[\]<>|#]/g, '\\$&');
const page = (title, description, body) =>
  `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\n---\n\n${body}\n`;
const picture = (template, state) =>
  `![${plain(template.name)}, ${plain(state.label)}](../../../assets/pictures/${template.id}-${state.id}.png)`;

export function templatePage(template, handText, values) {
  const source = `docs/pages/templates/${template.id}.md`;
  const required = ['props', ...(template.tryIt ? ['try-it'] : [])];
  const hand = fill(
    source,
    handText,
    {...values, 'try-it': plain(template.tryIt ?? '')},
    required,
  );
  return page(
    template.name,
    template.purpose,
    [
      `${plain(template.purpose)}.`,
      ...(template.leftOut ? [plain(template.leftOut)] : []),
      '## States',
      ...template.states.flatMap(state => [`### ${plain(state.label)}`, picture(template, state)]),
      hand.trim(),
      '## Source',
      `The whole of \`${template.fileName}\`, the file the gallery runs.`,
      // Left out of the search, where its words would drown those of the pages.
      '<div data-pagefind-ignore>',
      fence(template.source, `tsx title="${template.fileName}"`),
      '</div>',
    ].join('\n\n'),
  );
}

export function indexPage(templates, base) {
  const link = template => `[${plain(template.name)}](${base}templates/${template.id}/)`;
  return page(
    'All templates',
    'Every template and its states.',
    [
      'Each template is one file that you copy into your project. Its page shows every state, what to replace and the source. A template with data opens on invented sample data, and calls your function on open only after you uncomment a line in the file.',
      // A search for a state finds this page, however many templates have it.
      '<div data-pagefind-weight="10">',
      ['| Template | For | States |', '| --- | --- | --- |']
        .concat(
          templates.map(
            template =>
              `| ${link(template)} | ${plain(template.purpose)} | ${template.states.map(({label}) => plain(label)).join(', ')} |`,
          ),
        )
        .join('\n'),
      '</div>',
      ...templates.flatMap(template => [
        `## ${plain(template.name)}`,
        picture(template, template.states[0]),
        `${link(template)}: ${template.states.map(({label}) => plain(label)).join(', ')}.`,
      ]),
    ].join('\n\n'),
  );
}
