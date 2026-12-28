# Agent instructions

Files is a desktop in the browser for the files on a server or NAS: windows, folders, and more apps later.
It is written in Blood, with a web client in Svelte. It works on any mounted folder and must never depend on
one brand of NAS.

## Server structure

Laravel-like. In `server/`:

- `main.blood`: starts the app, nothing else
- `bootstrap/`: puts settings, services and routes together
- `routes/`: every URL, in one place, and `gate.blood`, which lets requests in
- `handlers/`: one per resource: reads the request, returns the response
- `services/`: what handlers use, swappable in tests
- `internal/`: code that knows nothing about HTTP
- `tests/`: tests that go through the routes

Rules:

- One thread answers requests, and a mounted folder can be slow or hang. What touches the files people browse, or
  hashes a password, has `body_plan: .Worker` in its route and runs on the worker pool.
- One task has the only connection to the database (`internal/database`). Workers send it their statements through
  `files.database.Shared`, one by one, without transactions.
- What can take long is a transfer (`internal/transfers`): `plan` writes its steps to the database, and `run` does them on
  threads of its own. A crash can come between any two lines, so each step first looks whether it was done already, and
  `crash_tests` dies at every one of them.
- Downloads and zips are streams (`internal/streams`): threads read the disk (`internal/contents`) and the thread that
  answers requests only passes on what is there, at most 60 KB at once. Handlers name the stream in a header that
  `bootstrap` takes out again.
- Uploads (`internal/uploads`) come in parts of at most 4 MB, because a request is kept in memory. The file gets its name
  when all of it is there.
- Files are never answered with a type that can run as the app: `handlers/api/contents` only names pictures, films, sound
  and PDFs, in a sandbox.
- Client paths start with `/` and are relative to `FILES_ROOT`. `internal/paths` turns them into real ones and
  refuses what leads outside. No answer or error may have a real path in it.
- Nothing replaces or removes what people have: new names go through `changes.move_entry`, and deleting is moving to
  `.files-trash`, which no path leads to. Only `trash.erase` deletes for good: from the browser, never for agents.
- Every service that touches files takes `who` first (`permissions.Access`), and decides with `internal/access` what they may do:
  by where a path really leads, and never in a handler. What somebody may not read isn't there (`NotFound`).
- A transfer asks again for the rights when it starts. Users, tokens, passwords and emptying the trash are for sessions only
  (`handlers.person`, `handlers.admin`), never for tokens.
- `/mcp` (`internal/mcp` is the protocol, `handlers/mcp` the tools) uses the same services as the API.
- What changes files uses its folder through `paths.in_folder`.
- A trap stops the whole server: never index or slice with something from outside without checking it.

## Web client structure

Svelte 5, Inertia and TypeScript. In `web/src/`:

- `pages/`: one component per page, named by the handlers (`Desktop/Index`)
- `desktop/`: the windows, the top bar with the transfers, what is copied or dragged, and `apps.ts`, the list of apps. A new app is
  an entry there, and one with `hasBar` draws its own title bar, with `data-window-bar` where it can be dragged.
  `desktop.svelte.ts` has the folders on the desktop, which are also the places in Files. `uploads.svelte.ts` is what this tab sends to the server
- `apps/`: a folder for each app
- `icons/`: the filled Phosphor icons for files, folders and apps. Buttons and menus have Lucide icons
- `lib/`: helpers, `changes.ts`, which tells the other windows what changed, and `types.ts`, which mirrors what the API answers
- `design-system/`: the theme, synced. Never edit it here: change it in the design system and sync it

Components come from `@ui-sdk/svelte`, pinned to the version the design system uses. Read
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

- It is pre-alpha: don't guess syntax or library APIs. Run `blood guide`, `blood guide std`, `blood guide list` or
  `blood show NAME`. Lookups only work while the package compiles.
- After edits run `just test`, and `just check` before finishing. Run Blood commands one at a time.
- Keep the package in `server/`: Blood refuses symlinks, so it can't share a folder with `node_modules`.

Never include real hostnames, domains or IPs in the repo; use example.com and RFC 5737 addresses in docs and tests.
`just dev` shows the real files of your home folder: only look at them, and use a folder of your own for tests.
