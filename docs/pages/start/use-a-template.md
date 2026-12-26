---
title: Use a template
description: From a new Vite project to a running screen.
---

A template is one file, and it is meant to be the whole page. Nothing is released: you copy the
file, you do not install it as a package. The templates are written for Astryx {{astryx-version}}
exactly; other versions were not tried.

## 1. Make a project

A new [Vite](https://vite.dev) project with React and TypeScript:

```bash
npm create vite@latest my-screen -- --template react-ts --no-interactive
cd my-screen
npm install
```

## 2. Add the packages

```bash
{{install-command}}
```

## 3. Paste the template

Choose a template in [All templates](/astryx-zone/templates/), press the copy button on its source,
and replace everything in `src/App.tsx` with what you copied.

## 4. Remove the demo stylesheet

A new Vite project imports the styles of its demo page. Delete this line from `src/main.tsx`:

```ts
import './index.css'
```

If the line stays, the template still works but does not look as in its pictures. Each template page
says what changes.

## 5. Run it

```bash
npm run dev
```

Open the address that the command prints. The templates are set to Astryx's light mode, so they look
the same when your system is in dark mode.

## Next

The screen shows invented sample data. See [Connect your own data](/astryx-zone/guides/connect-your-data/).
