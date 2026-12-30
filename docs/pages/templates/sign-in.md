## Replace with your own

| In the file | Put there |
| --- | --- |
| `signInWithSample`, or the `signIn` prop | Your call. Resolve with `true` when the sign-in is accepted and `false` when it is refused. Reject when there is no answer. |
| `FAILURE` | What the reader sees when your call rejects or throws: "Could not sign in. Check your connection, then try again." |
| The line `// Go to your first page here.` and the toast below it | What happens after a sign-in |
| `"Use your Harbour Supplies account"` | Your product's name |
| The `href="#"` of "Forgot password?" | Your page for it |
| `SAMPLE_EMAIL` | Only fills the field when the page is opened in another state than Normal |

### Props

{{props}}

## Try a failure

The sample call refuses the password `wrong` and accepts any other.

- **Empty password:** enter an email, leave the password empty and press "Sign in".
- **Refused:** enter an email and the password `wrong`, then press "Sign in".
- **A call that fails:** the gallery has no way to show it. In your project, pass a `signIn` that
  rejects. The button stops loading, "Could not sign in" appears, what was typed stays, and the
  reader can try again. The page reports the state `normal`.

## If the demo stylesheet stays

This is about the line [`import './index.css'`](/astryx-zone/start/use-a-template/#4-remove-the-demo-stylesheet)
of a new Vite project. In light and in dark mode the title is in another font with space below it,
most text is centred, letter spacing changes slightly and a thin line runs down each side. In a
window wider than 1024 px all text is also larger. In a window wider than 1126 px, strips show
outside the lines: white in light mode, near black in dark mode.
