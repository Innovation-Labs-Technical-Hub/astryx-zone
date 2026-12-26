---
title: Open in a chosen state
description: initialState and onStateChange, for tests and demos.
---

Every template takes two optional props, for tests and demos.

## initialState

Opens the page in a state, without a call to your functions:

```tsx
<RecordList initialState="error" />
```

{{state-list}}

The value is read once, when the component mounts. To open another state later, give the component a
new `key`.

With the line under `LOAD ON OPEN` uncommented, a data template calls your function as soon as it
opens, so it does not stay in the chosen state. In Record list, the search that No match starts with
stays.

Sign in in the Submitting state stays busy: nothing was sent, so no answer comes.

## onStateChange

```tsx
<RecordList onStateChange={state => console.log(state)} />
```

Record list, Record detail and Settings call it when the state changes, not for the state they open
in. Sign in calls it as the form is used, and can name the state it is already in.
