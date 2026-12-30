# astryx-zone

Ready-made screen templates built with [Astryx](https://github.com/meta/astryx), Meta's design system.
Each template is meant to show every state a real screen needs, not only the normal one.
The web (React) comes first.

Nothing is released yet.

## Templates

| Template | States |
| --- | --- |
| Sign in | normal, submitting, and two error states: empty password and refused. When the `signIn` call fails, the form says "Could not sign in" and can be sent again |
| Record list | normal, loading, empty, no match and error |
| Record detail | normal, loading, empty and error |
| Settings | normal, loading and error; no empty state, because an account always has settings |
| Dashboard | normal, loading, empty and error |
| Kanban board | normal, loading, empty and error |
| File explorer | normal, loading, empty, no match and error |
| Setup wizard | normal, missing details, creating, error and done; no empty or loading state, because nothing is loaded |
| Checkout | normal, empty, missing details, placing order, error and done; no loading state, because the cart is already on the page |
| Product gallery | normal, loading, empty, no match and error |
| Product detail | normal, loading, empty, error, added and sold out |
| Landing page | normal, missing details, sending, error and done; no loading or empty state, because the page shows fixed content |
| AI chat | normal, empty, replying and error; no loading state, because the conversation is held on the page |
| Messages | normal, loading, empty, error and not sent |

## Run the gallery

You need Node.js 22.22.2 or later in the 22 line, 24.15 or later in the 24 line, or 26 or later.

```bash
npm ci
npm run dev
```

Open <http://localhost:5173>. The port is fixed: if it is taken, the command stops.
All data is invented, and there is no server or real sign-in.

## Documentation

<https://innovation-labs-technical-hub.github.io/astryx-zone/> shows each state of each template,
how to put one into your project and connect your own data, and how to change or add one. Its
sources are in [docs/](docs/).

## License

[MIT](LICENSE). The templates start from Astryx page templates and keep Meta's MIT notice in each file.
