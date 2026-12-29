## Replace with your own

**The page opens on invented figures. Your function is called when the period changes, by "Reload"
and by "Try again".** To call it when the page opens, uncomment the line under `LOAD ON OPEN`.
See [Connect your own data](/astryx-zone/guides/connect-your-data/).

| In the file | Put there |
| --- | --- |
| `loadSampleReport`, or the `loadReport` prop | Your call for one period. Resolve with `null` when there is nothing yet, and reject when it fails. |
| `PERIODS`, and the `Period` type | The periods to choose from. The page starts on `'30'`. |
| "Harbour Supplies online shop" | The line under the title |
| `LOAD ON OPEN` | Uncomment the line under it |

Each card says "Up", "Down" or "Same as" from the `change` you give it, and draws its `trend`. In the
sample, `change` compares the whole period with the period before, so it can be down while the line
of this period rises.

### Props

{{props}}

## Try a failure

In the gallery, choose **Error** or **Empty**. "Try again" always succeeds there.

In your project, open the page with `initialState="error"`. To see **Empty**, make your load
function resolve with `null`, then choose a period.

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the headings are in another font, the title is much
larger, and a thin line runs down each side. In a window wider than 1024 px all text is also larger.
In a window wider than 1126 px, strips show outside the lines: white in light mode, near black in
dark mode.
