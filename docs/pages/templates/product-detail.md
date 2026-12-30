## Replace with your own

| In the file | Put there |
| --- | --- |
| `loadSampleProduct`, or the `loadProduct` prop | Your call. Resolve with `null` when there is no such product. |
| `addToSampleCart`, or the `addToCart` prop | Your call. Reject with a message to show why it did not add. |
| `Art` | Your photos |
| `SAMPLE` | Your product, shown until you load your own |
| `VIEWS` | What your three pictures show |
| The `"#"` link of "See all products" | The address of your list of products |
| `'en-US'` and `'USD'`, in `money` | Your locale and currency |
| `10`, in `most` | The most one buyer can choose |
| "This is a demo, so nothing was saved" | Take it out once your cart keeps what is added |
| `LOAD ON OPEN` | Uncomment the line under it |

The description and each detail text keep the line breaks they are loaded with. They are shown as
plain text: Markdown and HTML are not read.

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
