# Agent instructions

Files is a desktop-like web app in browser to manage files on a server or NAS: windows, folders, and more apps later.
It is written in Blood, with a web client in Svelte. It works on any mounted folder and must never depend on
one brand of NAS.

It uses the Blood programming language. If you don't have it, you can set it up
by following these instructions: https://github.com/anomalyco/blood and read its skill.

## Development

Dependencies are: [Blood](https://blood-lang.org/), Node, pnpm, just and watchexec.

```sh
just install  # Install language deps
just dev
```

http://localhost:8091 shows your home folder.
The username and password are in `.env`, which the first `just dev` creates.
`just dev` opens your real home folder: only browse it, and use a separate folder for write/delete tests.

## Vial framework

Vial provides reusable HTTP, auth, MCP and SQLite infrastructure shared across Blood apps:
https://github.com/danielfrg/vial

- By default `server/package.blood` points to Vial's GitHub `main` branch (`Dockerfile` and CI always fetch from GitHub via `blood pkg fetch`).
- For local framework development, edit the sibling checkout at `../vial`, commit there, and run `just vial-local` to lock against `../vial`.
- Before committing or pushing `files`, push `../vial` and run `just vial-remote` so `server/package.blood` and `server/package.lock` point back to GitHub `main` — never commit a `file://` URL.
- Run `just vial-update` to pull newer commits from Vial's `main` branch.

## Server structure

A Laravel-like structure in `server/`:

- `main.blood`: starts the app, nothing else
- `bootstrap/`: puts settings, services and routes together
- `routes/`: every URL, in one place, and `gate.blood`, which lets requests in
- `handlers/`: one per resource: reads the request, returns the response
- `services/`: what handlers use, swappable in tests
- `internal/`: app-specific domain code that knows nothing about HTTP
- `tests/`: tests that go through the routes

There are two sets of routes over the same services:

- `routes/web.blood`: pages for the browser rendered with Inertia (`vial.web.inertia_render`), static assets (`vial.web.serve_asset`), `/healthz` and `/mcp` (`vial.mcp` + `handlers/mcp/`).
- `routes/api.blood`: the JSON API under `/api`, used by the web client and by tokens.

Rules:

- One thread answers requests, and a mounted folder can be slow or hang. What touches browsed files, or hashes a password, has `body_plan: .Worker` in its route and runs on the worker pool.
- One task has the only connection to the database (`vial.sqlite`, schema in `internal/database/tables.blood`). Workers send statements through `vial.sqlite.Shared`, one by one, without transactions.
- Long operations are transfers (`internal/transfers`): `plan` writes steps to the database, `run` executes them on its own threads and re-checks rights when starting. Each step checks whether it already ran so crashes are resumable (`crash_tests` kills at every step).
- Downloads and zips are streams (`internal/streams`): reader threads read disk (`internal/contents`) and the server thread only passes on at most 60 KB at once. Handlers name the stream in a header that `bootstrap` strips.
- Uploads (`internal/uploads`) arrive in parts of at most 4 MB (requests stay in memory); the file gets its final name when complete.
- Files are never answered with a type that can run as the app: `handlers/api/contents` only serves images, video, audio and PDFs inline, in a sandbox.
- Client paths start with `/` relative to `FILES_ROOT`. `internal/paths` resolves real paths and refuses escapes; no response or error may leak a real path. File changes go through `paths.in_folder`.
- Nothing silently replaces or deletes user files: new names go through `changes.move_entry`, and deleting moves to `.files-trash` (unreachable by client paths). Only `trash.erase` deletes for good, from a browser session only.
- Every service touching files takes `who` (`permissions.Access`) first and checks rights with `internal/access` against where a path really leads — never in a handler. Unreadable paths return `NotFound`.
- Users, tokens, passwords and emptying the trash are session-only (`handlers.person`, `handlers.admin`), never for API tokens.
- A trap stops the whole server: never index, slice, or do unchecked arithmetic on external input without bounds checks.

## Container

The `Dockerfile` builds everything on Linux, and its `test` stage runs the tests there.
`.github/workflows/image.yml` does both, checks the image with `scripts/container-smoke.sh` and publishes
it from `main`.

## Web client structure

Svelte 5, Inertia and TypeScript. In `web/src/`:

- `pages/`: one component per page, named by the handlers (`Desktop/Index`)
- `desktop/`: window manager, top bar, transfers/uploads/clipboard/drag state, and `apps.ts` (add new apps there; `hasBar` apps draw their own title bar with `data-window-bar`)
- `apps/`: a folder for each app
- `icons/`: filled [Phosphor](https://phosphoricons.com) icons for files, folders and apps (MIT, `web/src/icons/LICENSE`); buttons and menus use Lucide icons
- `lib/`: helpers, `changes.ts` (cross-window change events), and `types.ts` (mirrors API responses)
- `design-system/`: synced from `../design-system` (Cadence theme + `theme-toggle`). Never edit it here — if a theme or shared component change makes sense for other apps too, edit it in `../design-system` and run `pnpm sync files` there.

Components come from `@ui-sdk/svelte`, pinned to the version the theme uses. Read
`web/node_modules/@ui-sdk/svelte/docs/llms.txt` before using it.

## Interface rules

- Text is plain and only where it is needed: no helper text nobody needs, no slogans, no decorative characters.
  A button names its action.
- No colored left borders, glows, gradients, or small labels above headings. Few font sizes.
- Real icons, never emoji. Badges only for exceptions. Nothing that looks live unless it is.
- Nothing moves while it loads: one skeleton, with the shape of what is coming.
- The whole row is the click target. The same controls everywhere. Never a modal over a modal.
- When a screen is done, look at it again and delete more. Look at light, dark and a phone.

## Blood

- It is pre-alpha: don't guess syntax or library APIs. Run `blood guide`, `blood guide std`,
  `blood guide list` or `blood show NAME`. Lookups only work while the package compiles.
- After edits run `just test`, and `just check` before finishing. Run Blood commands one at a time.
- Keep the package in `server/`: Blood refuses symlinks, so it can't share a folder with
  `node_modules`.

Never include real hostnames, domains or IPs in the repo; use example.com and
RFC 5737 addresses in docs and tests.
