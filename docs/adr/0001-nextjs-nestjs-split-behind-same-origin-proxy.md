# Next.js frontend and NestJS API, reached only through a same-origin proxy

The app is two deployables: Next.js renders the UI and NestJS owns every rule and all database access. The split is deliberate: it shows real backend architecture (modules, guards, DI) in a portfolio project, at the cost of a second deploy. The browser never calls NestJS directly; Next.js forwards `/api/*` to it with a rewrite, so session cookies stay first-party and we need no CORS or cross-site cookie configuration. Do not "simplify" by adding Next.js server actions or route handlers that touch the database, and do not point the browser at the API's own domain.

## Considered Options

- **Next.js only** (route handlers + server actions): less glue, but shows little backend design.
- **Browser calls NestJS directly**: needs CORS and `SameSite=None` cookies, which third-party cookie blocking in some browsers breaks.
