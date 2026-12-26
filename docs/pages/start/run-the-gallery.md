---
title: Run the gallery
description: See every template and state running on your computer.
---

The gallery is a small web app in the repository. It runs each template in each of its states. It
is not published, so you run it yourself.

You need [Git](https://git-scm.com) and Node.js {{node-gallery}}.

```bash
git clone https://github.com/Innovation-Labs-Technical-Hub/astryx-zone.git
cd astryx-zone
npm ci
{{run:dev}}
```

Open `http://localhost:{{gallery-port}}`. The port is fixed: if it is taken, the command stops.
`Ctrl+C` stops the gallery.

## Choose a state

1. Choose a picture. It opens the template in that state.
2. Switch between the states above the preview. On a narrow window this is a list to choose from.
3. Use the template in the preview: the chosen state follows what you do.

## Copy the source

Open the **Source** tab and press the copy button. Then follow
[Use a template](/astryx-zone/start/use-a-template/).

All data is invented, and there is no server or real sign-in. Each template page says how to try its
failures.
