## Replace with your own

**The page opens on invented tasks, and only "Try again" calls your function to load them.** To call
it when the page opens, uncomment the line under `LOAD ON OPEN`.
See [Connect your own data](/astryx-zone/guides/connect-your-data/).

**A moved or new task stays on the page only, until you save it in `move` and `addTask`.**

| In the file | Put there |
| --- | --- |
| `loadSampleTasks`, or the `loadTasks` prop | Your call. Reject when the tasks cannot be loaded. |
| `move` and `addTask` | Save the change |
| `COLUMNS`, and the `ColumnId` type | Your columns. A new task goes to `todo`. |
| `NEXT_REF`, and `T-` in `addTask` | How a new task is numbered. A number that a task already has is passed over. |
| "Sprint board" | Your title |
| `LOAD ON OPEN` | Uncomment the line under it |

A card's note keeps the line breaks it is loaded with. It is shown as plain text: Markdown and HTML
are not read.

### Props

{{props}}

## Try it

{{try-it}}

The menu on a card works with the keyboard too. For a failed load, choose **Error** in the gallery,
or open the page with `initialState="error"` in your project.

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the headings are in another font, the title is much
larger, and a thin line runs down each side. In a window wider than 1024 px all text is also larger.
In a window wider than 1126 px, strips show outside the lines: white in light mode, near black in
dark mode.
