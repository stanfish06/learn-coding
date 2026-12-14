# Development

`bun dev` restarts the server when a file it imports changes. Reload the browser to see the change. Set `PORT` to use a port other than 3000.

## Files

| File | Contents |
| --- | --- |
| `src/lessons.ts` | Text, markup and variations for each experiment |
| `src/api.ts` | Endpoints that the markup calls |
| `src/page.ts` | HTML for the menu, the experiment page and the result frame |
| `src/server.ts` | Routes and static files |
| `src/client.ts` | Runs the edited markup in the result frame |
| `src/wire.ts` | Writes htmx events to the HTTP log |
| `src/style.css` | Styles, with font, color and size variables at the top |
| `tests/playground.spec.ts` | Browser tests |

## Add an experiment

Add an entry to `lessons` in `src/lessons.ts`. Its `id` becomes the URL, and the menu picks it up. The first variation loads by default.

If the markup needs a new endpoint, add it to `apiRoutes` in `src/api.ts` and wrap the handler in `demo()`. The wrapper adds two query parameters:

- `?delay=2000` waits that many milliseconds, up to 5000.
- `?fail=503` returns that status, from 400 to 599.

Demo data lives in memory, and all tabs share it. Each run of the markup resets it.

## Checks

Install the test browser once:

```sh
bunx playwright install chromium
```

Then run:

```sh
bun e2e
bun typecheck
bun lint
bun format
```

The tests start their own server on port 3210.

`bun install` also sets up a pre-commit hook from `lefthook.yml` in the repository root. It formats and lints staged TypeScript files in this folder.
