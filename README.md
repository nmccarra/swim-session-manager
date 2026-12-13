# swim-session-manager

Poolside interval timer that runs swim sessions section by section.

**Open it:** https://nmccarra.github.io/swim-session-manager/ (on an iPad, open it in Safari, then Share → Add to Home Screen).

Built with TypeScript, Preact and Vite. The whole app, sessions included, builds into one HTML file.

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
npm run build        # one self-contained file: dist/index.html
npm run check:build  # checks dist/ holds only that file, with nothing loaded from elsewhere
npm run preview      # serve the build locally
```

The JavaScript, CSS and every session are inlined into `dist/index.html`, so it runs on its own: from GitHub Pages, opened from the Files app, or as a Claude artifact. Once loaded it needs no network.

## Adding a session

1. Add a YAML file to the group's folder under `resources/sessions`, for example `resources/sessions/white/2026-12-11-threshold.yaml`. A new folder makes a new group; `resources/groups.yaml` sets group names and order.
2. Write the session in the format described in the design doc (copying an existing session is the easiest start). Set `session_date` to the day it's scheduled; the newest is listed first.
3. Open a pull request. CI parses every session file, and a mistake fails the check with a message naming the section and set, for example `Main Set, set 2: interval '4:5' is not mm:ss`.
4. Merge it. The site republishes within a couple of minutes; close and reopen the app to load it.

This can all be done in Safari on github.com: Add file → Create new file, then Commit changes on a new branch.

## Publishing

- **GitHub Pages:** `.github/workflows/pages.yml` builds and publishes on every merge to `main`, and can be run by hand from the Actions tab (Deploy to GitHub Pages → Run workflow).
- **Claude artifact:** run `npm run build` and publish `dist/index.html` as an artifact in the Claude app. It is the whole app in one file, so it works as is.
