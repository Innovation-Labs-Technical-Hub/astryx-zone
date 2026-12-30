## Replace with your own

**The page opens on an invented order, and only "Try again" calls your function to load one.** To
call it when the page opens, uncomment the line under `LOAD ON OPEN`.
See [Connect your own data](/astryx-zone/guides/connect-your-data/).

| In the file | Put there |
| --- | --- |
| `loadSampleOrder`, or the `loadOrder` prop | Your call. Resolve with `null` when there is no such order, and reject when it cannot be loaded. |
| `deleteSampleOrder`, or the `deleteOrder` prop | Your call, made when the deletion is confirmed. Reject when nothing was deleted. |
| `ORDER_ID` | The number from the address of your page |
| `LOAD ON OPEN` | Uncomment the line under it |
| `STATUS` and `SECTIONS` | Your statuses and fields |
| "All orders", "See all orders" and each `href="#"` | Your links |

A field value keeps the line breaks it is loaded with. It is shown as plain text: Markdown and HTML
are not read.

### Props

{{props}}

## Try a failure

In the gallery, choose **Error** or **Empty**. "Try again" and the deletion always succeed there;
choose Normal again to bring back a deleted order.

In your project, open the page with `initialState="error"`. To see **Empty**, make your load
function resolve with `null` and call it on open (`LOAD ON OPEN`). To see a failed deletion, make
your delete function reject and confirm a deletion: the order stays, under "Order could not be
deleted".

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the headings are in another font, the title and the
"not found" heading are much larger with other letter spacing, and a thin line runs down each side.
On a phone the Delete button moves below the title. In a window wider than 1024 px all text is also
larger. In a window wider than 1126 px, strips show outside the lines: white in light mode, near
black in dark mode.
