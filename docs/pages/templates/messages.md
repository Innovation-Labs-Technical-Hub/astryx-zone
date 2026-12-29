## Replace with your own

| In the file | Put there |
| --- | --- |
| `loadSampleThreads`, or the `loadThreads` prop | Your call. Reject when the conversations cannot be loaded. |
| `sendSample`, or the `send` prop | Your call. Reject when the message was not sent. |
| `LOAD ON OPEN` | Uncomment the line under it |
| New messages from other people | Fetch them yourself: the template does not |
| `SAMPLE_THREADS`, `UNSENT_TEXT` | Your conversations, and the message shown when the page opens as unsent |
| `'en-GB'`, in `deliver` | How you write the time |
| "This is a demo: nobody receives what you send" | Take it out once your call sends |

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
