## Replace with your own

| In the file | Put there |
| --- | --- |
| `replyWithSample`, or the `reply` prop | A call to your own server. Keep any API key there. |
| `SAMPLE_MESSAGES`, `SUGGESTIONS` | Your opening conversation and suggestions |
| `UNANSWERED` | The last message when the page opens as replying or failed |
| Pictures in a reply | The description is shown, or "picture" where there is none. Take out `components={NO_PICTURES}` once your replies may load them. |
| "Deck helper" | The name of your helper |
| "Replies here are made up: no AI service is connected." | Take it out once your server answers |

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
