# astryx-zone

Ready-made screen templates built with [Astryx](https://github.com/meta/astryx), Meta's design system.
Each template is meant to show every state a real screen needs, not only the normal one.
The web (React) comes first.

Nothing is released yet.

## Templates

| Template | States |
| --- | --- |
| Sign in | normal, submitting, and two error states: empty password and refused |
| Record list | normal, loading, empty, no match and error |

## Run the gallery

You need Node.js 22.22.2 or later in the 22 line, 24.15 or later in the 24 line, or 26 or later.

```bash
npm ci
npm run dev
```

Open <http://localhost:5173>. The port is fixed: if it is taken, the command stops.
All data is invented, and there is no server or real sign-in.
In Sign in, the password `wrong` is refused and any other is accepted.
In Record list, "Try again" always succeeds, and the search filters after Enter or a chosen
suggestion.

## Use a template

Copy its source from the template's Source tab and paste it as the page (`src/App.tsx`) of a React
project that has these packages:

```bash
npm install @astryxdesign/core@0.7.34 @astryxdesign/theme-neutral@0.7.34 @stylexjs/stylex@^0.19.0 --save-exact
```

The file is meant to be the whole page. A new Vite project imports the styles of its demo page in
`src/main.tsx` (`import './index.css'`); remove that line.

If the line stays, Sign in still works, but in light and in dark mode the title is in another
font with space below it, most text is centred, letter spacing changes slightly and a thin line runs
down each side. In a window wider than 1024 px all text is also larger. In a window wider than
1126 px, strips show outside the lines: white in light mode, near black in dark mode.

Record list differs in the same ways if the line stays, with two more: in a window wider than
1024 px order numbers and the largest total wrap, and in dark mode the headings of the empty and
no-match messages are nearly invisible.

Record list shows invented orders. To show your own, put your call in `loadSampleOrders`, which
"Try again" runs, and load with it when the page opens instead of starting from the sample.

## Check a change

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

`npm run test:browser` starts its own server, so stop `npm run dev` first.

## License

[MIT](LICENSE). The templates start from Astryx page templates and keep Meta's MIT notice in each file.
