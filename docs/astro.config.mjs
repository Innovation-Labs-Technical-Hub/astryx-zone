// The documentation site. `npm run docs:build`, at the repository root, writes
// its pages and pictures and builds it.
import {createRequire} from 'node:module';
import starlight from '@astrojs/starlight';
import {defineConfig} from 'astro/config';
import manifest from './.generated/manifest.json' with {type: 'json'};
import {base, origin, repository} from './site.mjs';

// The font comes from the theme the templates use, installed for the gallery.
const require = createRequire(new URL('../package.json', import.meta.url));

export default defineConfig({
  site: origin,
  base,
  trailingSlash: 'always',
  vite: {server: {fs: {allow: ['..']}}},
  integrations: [
    starlight({
      title: 'astryx-zone',
      social: [{icon: 'github', label: 'GitHub', href: repository}],
      customCss: [require.resolve('@astryxdesign/theme-neutral/fonts.css'), './src/styles/theme.css'],
      sidebar: [
        {
          label: 'Start',
          items: [
            {label: 'What astryx-zone is', link: '/'},
            'start/use-a-template',
            'start/run-the-gallery',
          ],
        },
        {
          label: 'Templates',
          items: ['templates', ...manifest.templates.map(({id}) => `templates/${id}`)],
        },
        {label: 'Guides', items: ['guides/connect-your-data', 'guides/open-in-a-state']},
        {label: 'Help', items: ['help/solve-a-problem', 'help/limits']},
        {
          label: 'Contribute',
          items: [
            'contribute/set-up-and-check',
            'contribute/add-a-template',
            'contribute/how-the-gallery-works',
            'contribute/licences',
          ],
        },
      ],
    }),
  ],
});
