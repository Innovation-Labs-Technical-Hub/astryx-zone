---
title: Add a template
description: The file, its registry entry, its tests, its page and Meta's notice.
---

## The file

Write `src/templates/<id>/<id>.tsx`. It is meant to be the whole page of a new project, so:

- It imports only `react` and the pinned `@astryxdesign/core` and `@astryxdesign/theme-neutral`.
- It imports their stylesheets and sets its own `Theme`.
- It exports one interface whose name ends in `Props`, with `initialState` and `onStateChange`.
- It opens on invented data.
- It has one main landmark (`<main>` or `role="main"`) in every state. The step that takes the
  pictures waits for it, and the site does not build without it.

## Meta's notice

A template that starts from an Astryx page template keeps Meta's full MIT notice in a comment at the
top, with a line that names the page template and how to use the file. Copy the form from an
existing template.

## The registry

Add an entry to `src/templates/registry.ts`: `id`, `name`, `purpose`, `states`, `leftOut` (which
states the template has no use for, and why), `tryIt` when using the template alone does not show
something, `Component`, `fileName` and `source`.

## Tests

Beside the file, as for the existing templates:

- `<id>.test.tsx` for what the page does in each state.
- `<id>-source.test.ts` for what somebody copies: the notice and the imports.

Browser tests go in `e2e/`.

## Its page

Write `docs/pages/templates/<id>.md` with what to replace and how to try each failure. It must say
`{{say-props}}` where the props go, and `{{say-try-it}}` when the entry has a `tryIt`. The build
fails when a template in the registry has no page. The list of templates, the pictures and the
source need no edit.

`README.md` also keeps a table of the templates and their states. Add a row there.

Then run [the checks](/astryx-zone/contribute/set-up-and-check/).
