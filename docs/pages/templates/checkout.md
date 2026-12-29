## Replace with your own

**There is no payment service, and no money is taken.** The card fields are only checked for their
form. Nothing stores or sends their values, but `placeOrder` is handed the last four digits of the
number, so that the sample can decline a card. Replace the fields with your payment provider's own,
and do not collect card numbers in your page.

| In the file | Put there |
| --- | --- |
| `placeSampleOrder`, or the `placeOrder` prop | Your call. Resolve with the order number, and reject with an error whose message says why it was not placed. |
| `SAMPLE_ITEMS`, or the `items` prop | The cart |
| `DELIVERY` | Your ways of delivery and their prices |
| `TAX_RATE` | Your tax. The sample adds 8% to the items, not to the delivery. |
| "Harbour Supplies" | Your shop name |
| `SAMPLE` | What fills the form when the page opens in the state Placing order, Error or Done |
| The three demo sentences: "A demo: do not enter a real card", "Demo only" under the card fields and "no money was taken" | What is true of your shop |
| `'USD'` in `money` | Your currency |

While the order is being placed, the form and the quantities are held. "Put the items back" on an
empty cart, and "Start a new order", bring back the cart the page started with.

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
