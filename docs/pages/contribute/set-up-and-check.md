---
title: Set up and check
description: The commands that check a change, and what each proves.
---

You need [Git](https://git-scm.com) and Node.js. The gallery runs on {{node-gallery}}. The checks
below also build this site, which needs {{node-site}}.

```bash
git clone https://github.com/Innovation-Labs-Technical-Hub/astryx-zone.git
cd astryx-zone
npm ci
npm ci --prefix docs
```

The site is in `docs/` and has its own packages.

## Check a change

```bash
{{run:typecheck}}
{{run:test}}
npx playwright install chromium
{{run:test:browser}}
{{run:build}}
{{run:docs:check}}
```

| Command | What it proves |
| --- | --- |
| `{{run:typecheck}}` | The types of the gallery and the templates hold |
| `{{run:test}}` | The unit tests of the gallery and the templates pass |
| `npx playwright install chromium` | Nothing: it fetches the browser that the next commands and the site's pictures use |
| `{{run:test:browser}}` | The gallery works in that browser |
| `{{run:build}}` | The gallery builds |
| `{{run:docs:check}}` | The site's scripts pass their tests, the site builds, and every page of it has working links and pictures, one main landmark, no clipped text at 360 px and a search that finds |

On Linux, `npx playwright install --with-deps chromium` also installs the system libraries the
browser needs. Stop `{{run:dev}}` before `{{run:test:browser}}`: it starts its own server, on port 4174, and Vite
does not start a second one from the same folder.

GitHub runs these checks on every pull request and on every push to `main`. A pull request only
builds this site. When the checks of a push to `main` pass, GitHub publishes the site that run
built, unless `main` has moved on by then. So when a newer commit fails its checks, the published
site may stay older than the last commit that passed, until a later commit passes.

## Work on the site

```bash
{{run:docs:dev}}
```

It writes the pages and pictures once and serves the site at `http://localhost:4321/astryx-zone/`.
After a change in `docs/pages/` or in a template, stop it and run it again.

`{{run:docs:build}}` builds the site into `docs/dist/`.
