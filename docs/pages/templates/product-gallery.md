## Replace with your own

| In the file | Put there |
| --- | --- |
| `loadSampleProducts`, or the `loadProducts` prop | Your call. Reject when the products cannot be loaded. |
| `add` | Add to your cart |
| `SAMPLE_PRODUCTS` | Your products, shown until you load your own |
| `CATEGORIES` | Your categories |
| The heading and the line under it | Your words and the name of your shop |
| "anchor chain" | The search shown when the page opens with no match |
| `Art` | Your photos |
| `'en-US'` and `'USD'`, in `money` | Your locale and currency |
| `LOAD ON OPEN` | Uncomment the line under it |

### Props

{{props}}

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the headings are in another font, the title is much
larger, and a thin line runs down each side. In a window wider than 1024 px all text is also larger.
In a window wider than 1126 px, strips show outside the lines: white in light mode, near black in
dark mode.
