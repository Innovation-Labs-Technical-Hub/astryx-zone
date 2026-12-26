---
title: Solve a problem
description: Larger or centred text, a taken port, an old Node.js, data that comes back.
---

## Text is larger or centred, or lines run down the sides

The demo stylesheet of a new Vite project is still imported. Delete `import './index.css'` from
`src/main.tsx`. What it changes differs by template and by window width; see the section
"If the demo stylesheet stays" on each [template page](/astryx-zone/templates/).

## Port {{gallery-port}} is taken

The gallery uses a fixed port, so `{{run:dev}}` stops when port {{gallery-port}} is taken.

If the gallery is already running, use it, or stop it with `Ctrl+C`. Vite does not start a second
one from the same folder, also on another port.

If another program uses the port, stop that program, or choose another port:

```bash
npm run dev -- --port {{next-port}}
```

## Node.js is too old

Check your version:

```bash
node --version
```

The gallery needs Node.js {{node-gallery}}. Building this site needs {{node-site}}. With an older
version npm warns `EBADENGINE` and goes on, and a later command may fail.

## Sample data comes back after a reload

That is expected: the templates and the gallery store nothing. Reloading the page brings the sample
back. To keep changes, [connect your own data](/astryx-zone/guides/connect-your-data/).
