## Replace with your own

**The page opens on invented settings, and only "Try again" after a failed load calls your load
function.** To call it when the page opens, uncomment the line under `LOAD ON OPEN`.
See [Connect your own data](/astryx-zone/guides/connect-your-data/).

**Until you replace `saveSampleSettings`, every save fails while the Name field says `fail`.**

| In the file | Put there |
| --- | --- |
| `loadSampleSettings`, or the `loadSettings` prop | Your call. Resolve with the settings of the signed-in account, and reject when they cannot be loaded. |
| `saveSampleSettings`, or the `saveSettings` prop | Your call. It gets the change and everything on screen. Reject when it was not saved. |
| `LOAD ON OPEN` | Uncomment the line under it |
| `ZONES` | The time zones to choose from |
| `SWITCHES` | Your notifications. Their names are also fields of `Settings` and `SAMPLE_SETTINGS`. |

"Save", the switches and the "Try again" of a failed save call your save function when there is
something to change. With no profile field changed, "Save" sends nothing. An empty name is refused
before any call, and so is an email address that is not one `@` with text on both sides and no
spaces inside.

### Props

{{props}}

## Try a failure

{{try-it}}

A failed change stays on screen, marked "Not saved", with "Try again". For a failed load, choose
**Error** in the gallery, or open the page with `initialState="error"` in your project.

Nothing is stored by the sample: reloading the page brings the sample back.

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the title is in another font, much larger and with
other letter spacing, and a thin line runs down each side. In a window wider than 1024 px all text
is also larger. In a window wider than 1126 px, strips show outside the lines: white in light mode,
near black in dark mode.
