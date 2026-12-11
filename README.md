# swim-session-manager

Poolside interval timer that runs swim sessions section by section.

Plain TypeScript and Vite, no UI framework.

## Setup

Requires Node 24 (see `.nvmrc`).

```sh
npm install
```

## Run

```sh
npm run dev
```

Vite prints a local URL; open it in a browser.

## Test and check

```sh
npm test           # Vitest, once
npm run test:watch # Vitest, watching
npm run lint       # ESLint and Prettier
npm run typecheck  # tsc in strict mode
npm run format     # rewrite files with Prettier
```

CI runs lint, type check, tests and build on every pull request.

## Build

```sh
npm run build    # output in dist/
npm run preview  # serve the build locally
```
