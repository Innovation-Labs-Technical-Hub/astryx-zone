## Replace with your own

**The sample creates nothing.**

| In the file | Put there |
| --- | --- |
| `createSampleWorkspace`, or the `createWorkspace` prop | Your call. It gets the workspace with each invited address once. Reject with an error whose message says why it was refused. It sends no invitations unless your call does. |
| `URL_PREFIX` | The start of your addresses |
| `REGIONS`, `ROLES` and `PLANS` | Your lists, prices and the number of people each plan holds |
| `SAMPLE` | What fills the form when the page opens in the state Creating, Error or Done |

The page checks each step before it moves on: a name and an address of small letters, numbers and
single hyphens; email addresses with one `@`; a plan that holds you and the people invited; the
terms. While the workspace is being created, the form is held. On a window narrower than 640 px the
row of steps is replaced by a line that says which step you are on.

### Props

{{props}}

## Try it

{{try-it}}

In your project, `initialState` opens the page on a filled form in the states named after `SAMPLE`
above.

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the headings are in another font, the title is much
larger, and a thin line runs down each side. In a window wider than 1024 px all text is also larger.
In a window wider than 1126 px, strips show outside the lines: white in light mode, near black in
dark mode.
