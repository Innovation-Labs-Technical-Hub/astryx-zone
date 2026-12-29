## Replace with your own

| In the file | Put there |
| --- | --- |
| `joinSampleList`, or the `join` prop | Your call. Reject with a message to show why the address was not taken. |
| `FEATURES` and the headline | Your words |
| `Scene` | Your picture |
| `REFUSAL` | What is said when your call fails without a message |
| "Harbour Supplies" and the text under the headline | Your name and words |
| `SAMPLE_EMAIL` | The address shown when the page opens as sending, error or done |
| "This is a demo, so nothing was sent" | Take it out once your call sends |

### Props

{{props}}

## Try it

{{try-it}}

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the headings are in another font, the title is much
larger, and a thin line runs down each side. In a window wider than 1024 px all text is also larger.
In a window wider than 1126 px, strips show outside the lines: white in light mode, near black in
dark mode.
