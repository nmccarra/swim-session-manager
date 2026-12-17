# swim-session-manager

Poolside interval timer that runs swim sessions section by section.

**Open it:** https://claude.ai/artifact/2mhTCoHQr6cgB4UadYT3RN, a private Claude artifact (see [Publishing](#publishing)). On an iPad, sign in to claude.ai in Safari, open the artifact's link, then Share → Add to Home Screen.

The repository is private, and the app isn't hosted anywhere public, because the build includes every session.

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

The JavaScript, CSS and every session are inlined into `dist/index.html`, so it runs on its own: as a Claude artifact, or opened from the Files app. Once loaded it needs no network.

## Adding a session

1. Add a YAML file to the group's folder under `resources/sessions`, for example `resources/sessions/white/2026-12-11-threshold.yaml`. A new folder makes a new group; `resources/groups.yaml` sets group names and order.
2. Write the session in the format described in the design doc (copying an existing session is the easiest start). Set `session_date` to the day it's scheduled; the newest is listed first.
   For rest, add `rest: "1:00"` to a set (once, after its last rep) or to a round (after every round). It is added on top of the interval, and a lane can have its own. Rest at the end of a section is left out, because the runner stops there anyway.
3. Open a pull request. CI parses every session file, and a mistake fails the check with a message naming the section and set, for example `Main Set, set 2: interval '4:5' is not mm:ss`.
4. Merge it, then republish the artifact (below). Open pages switch to the new version the next time they're idle; or close and reopen the app.

This can all be done in Safari on github.com: Add file → Create new file, then Commit changes on a new branch.

## Publishing

The app is published as a **Claude artifact**: run `npm run build` on a clean checkout of `main` and publish `dist/index.html` to the existing artifact, slug `0e56cb38-e6e1-4236-a1f6-2681ea5abc0d` (in Claude Code: "republish the swim app"). It is the whole app in one file, so it works as is, and republishing keeps the same link.

- **Who can see it:** only its owner, until shared from the artifact's page on claude.ai. Keep it private or share with named people only, since it contains the sessions.
- **In the artifact's frame:** the page runs in a sandboxed frame on claude.ai. Beeps start from the tap on Start, so they should play. Keeping the screen awake may be blocked there; if the iPad dims mid-session, set Settings → Display & Brightness → Auto-Lock → Never while using it.
- **Without Claude:** AirDrop or save `dist/index.html` to the iPad's Files app and open it from there. Copy it again whenever sessions change.

GitHub Pages was used briefly and turned off: on a free plan it only works from a public repository.
