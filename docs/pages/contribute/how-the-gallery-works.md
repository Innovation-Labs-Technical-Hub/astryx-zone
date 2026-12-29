---
title: How the gallery works
description: Addresses, the preview frame and the messages between them.
---

## Addresses

| Address | Shows |
| --- | --- |
| `/` | The gallery |
| `/templates/<id>?state=<state>` | A template with its controls; `&view=source` opens the source |
| `/preview/<id>?state=<state>` | The template alone, as the whole page |

An unknown state shows Normal; the template page also says so. Any other address shows a "not found"
page. `src/address.ts` reads and writes these addresses.

## The preview frame

A template page shows the template in a frame on its preview address, so the template has a page of
its own, as in your project. The frame's address does not change when you choose another state.

## Gallery pictures

The small pictures of the gallery are such frames too, scaled down. A picture starts to run only when
it is within half a window height of the visible part of the page. Until then its place is held
empty, at the size the picture will have. Once running, it stays running.

## Messages

The page and its frame send each other messages, listed in `src/preview-messages.ts`:

| Message | From | Means |
| --- | --- | --- |
| `astryx-zone:ready` | frame | The frame listens, and shows this state |
| `astryx-zone:set-state` | page | Show this state: the frame mounts the template afresh |
| `astryx-zone:state` | frame | Using the template changed its state |

Each side accepts a message only from the other, on the same origin.
