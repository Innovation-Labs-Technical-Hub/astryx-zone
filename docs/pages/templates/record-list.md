## Replace with your own

**The page opens on invented orders, and only "Try again" calls your function.** To call it when the
page opens, uncomment the line under `LOAD ON OPEN`.
See [Connect your own data](/astryx-zone/guides/connect-your-data/).

| In the file | Put there |
| --- | --- |
| `loadSampleOrders`, or the `loadOrders` prop | Your call. Resolve with the orders in the order to show them, and reject when they cannot be loaded. |
| `LOAD ON OPEN` | Uncomment the line under it |
| `STATUS` | Your statuses |
| `money` and `day` | Your currency and date format |
| `PAGE_SIZE` | How many orders one page holds |
| The `SideNav` entries, "Harbour Supplies" and each `href="#"` | Your name, pages and links |

### Props

{{props}}

## Try a failure

In the gallery, choose **Error**, **Empty** or **No match**; "Try again" always succeeds there. The
search filters after Enter or a chosen suggestion.

In your project, open the page with `initialState="error"`, or make your function reject and call it
on open (`LOAD ON OPEN`). To see **Empty**, make your function return an empty array and call it on
open in the same way. To see **No match**, search for a word that no order has.

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the title and the headings of the empty and
no-match messages are larger and in another font, most text is centred, letter spacing changes
slightly and a thin line runs down each side. In a window wider than 1024 px all text is also larger. In a window
wider than 1126 px, strips show outside the lines: white in light mode, near black in dark mode.
