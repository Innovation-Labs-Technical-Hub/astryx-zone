## Replace with your own

**The page opens on invented files, and only "Try again" calls your function to load them.** To call
it when the page opens, uncomment the line under `LOAD ON OPEN`.
See [Connect your own data](/astryx-zone/guides/connect-your-data/).

**A new folder exists on the page only, until you save it in `addFolder`.** No file is opened,
uploaded or downloaded: choosing one shows its size, day and folder.

| In the file | Put there |
| --- | --- |
| `loadSampleFiles`, or the `loadFiles` prop | Your call. Resolve with every file and folder, and reject when they cannot be loaded. |
| `addFolder` | Save the new folder |
| `ROOT_NAME` | The name of your top folder |
| `LOAD ON OPEN` | Uncomment the line under it |

The search looks in the open folder only. Folders stay above files in each order.

### Props

{{props}}

## Try a failure

In the gallery, choose **Error**, **Empty** or **No match**. "Try again" always succeeds there.

In your project, open the page with `initialState="error"`.

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the headings are in another font, the title is much
larger, and a thin line runs down each side. In a window wider than 1024 px all text is also larger.
In a window wider than 1126 px, strips show outside the lines: white in light mode, near black in
dark mode.
