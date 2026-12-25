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
| Record detail | normal, loading, empty and error |
| Settings | normal, loading and error; no empty state, because an account always has settings |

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
In Record detail, "Try again" and the deletion always succeed; choose Normal again to bring back a
deleted order.
In Settings, the Profile tab saves with "Save" and the switches on the Notifications tab save at
once. To see a save fail, type `fail` in the Name field: while it is there, every save fails, the
switches included. A failed change stays on screen, marked "Not saved", with "Try again".
With no profile field changed, "Save" sends nothing.
An empty name is refused, and so is an email address that is not one `@` with text on both sides
and no spaces inside. Nothing is stored: reloading the page, or choosing another state and then
Normal, brings back the sample.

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

Record list differs in the same ways if the line stays, and the headings of its empty and no-match
messages change like its title.

In Record detail, if the line stays, the headings are in another font, the title and the "not found"
heading are much larger with other letter spacing, and a thin line runs down each side. On a phone
the Delete button moves below the title. In a window wider than 1024 px all text is also larger, and
wider than 1126 px strips show outside the lines, as in Sign in.

In Settings, if the line stays, the title is in another font, much larger and with other letter
spacing, and a thin line runs down each side. In a window wider than 1024 px all text is also larger,
and wider than 1126 px strips show outside the lines, as in Sign in.

Record list opens on invented orders: only "Try again" calls `loadSampleOrders` (or the
`loadOrders` prop). To show your own, put your call in `loadSampleOrders` and uncomment the line
under `LOAD ON OPEN` in the file.

Record detail opens on an invented order in the same way: only "Try again" calls `loadSampleOrder`
(or the `loadOrder` prop), and the confirmation calls `deleteSampleOrder` (or `deleteOrder`). To
show your own, put your calls in the two functions, set `ORDER_ID` from your address and uncomment
the line under `LOAD ON OPEN`.

Settings opens on invented settings in the same way: only "Try again" after a failed load calls
`loadSampleSettings` (or the `loadSettings` prop). "Save", the switches and the "Try again" of a
failed save call `saveSampleSettings` (or `saveSettings`) when there is something to change. To use
your own, put your calls in the two functions, which also removes the demo rule about `fail`, list
your time zones in `ZONES` and uncomment the line under `LOAD ON OPEN`.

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
