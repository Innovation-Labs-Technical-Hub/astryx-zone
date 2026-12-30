---
title: Connect your own data
description: The sample function, the prop and LOAD ON OPEN.
---

**Record list, Record detail and Settings open on invented sample data. They call your function when
they open only after you uncomment a line in the file.**

The three files share one pattern.

## 1. The sample function

Each file has a function that waits a moment and returns sample data. Put your own call in it, and
reject (throw) when the data cannot be loaded.

| Template | Loads with | Changes with |
| --- | --- | --- |
| Record list | `loadSampleOrders` | |
| Record detail | `loadSampleOrder` | `deleteSampleOrder` |
| Settings | `loadSampleSettings` | `saveSampleSettings` |

## 2. Or the prop

Instead of editing the function, you can pass your own as a prop: `loadOrders` to Record list,
`loadOrder` and `deleteOrder` to Record detail, `loadSettings` and `saveSettings` to Settings.
The page of each template shows their types.

## 3. LOAD ON OPEN

Without this step your load function runs only when somebody presses "Try again" on the error
message, which a page that opens on sample data does not show.

Find the comment `LOAD ON OPEN` and remove the `//` in front of the line under it:

```ts
useEffect(() => void reload(), []);
```

The page then shows Loading while your function runs, and Error when it rejects. A new Vite project
uses React's `StrictMode`, which makes it run twice in development.

## The rest of the sample

Record detail also has `ORDER_ID`: set it from the address of your page. Settings lists its time
zones in `ZONES` and its notifications in `SWITCHES`.

Sign in has no data to load. Replace its `signInWithSample` function or pass the `signIn` prop; see
[Sign in](/astryx-zone/templates/sign-in/).
