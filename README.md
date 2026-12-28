# Files

A desktop in the browser for the files on a server or NAS.

## Development

Needs [Blood](https://github.com/anomalyco/blood) 0.0.24, Node with pnpm, [just](https://just.systems) and watchexec.

```zsh
just install
just dev
```

Open http://localhost:8091. It shows your home folder. The username and password are in `.env`, which the first
`just dev` makes. Set `FILES_ROOT` there to show another folder.

## The desktop

Everybody chooses the folders on their own desktop, in the Settings window or with "Add to desktop" in the menu of a
folder. Until then the first six folders are there. The search in the top bar looks at names in all folders that somebody
may read, and stops after a few seconds.

The icons of files and folders are from [Phosphor](https://phosphoricons.com) (MIT, `web/src/icons/LICENSE`).

## Deleting

What is deleted or replaced goes to the folder `.files-trash` in `FILES_ROOT`, and the Trash window puts it back or
empties it. Nothing else empties it. The database knows where everything was, so keep the two together. With
`FILES_ROOT` mounted read-only, people can only look.

## Copying and moving

The server does it, also when the browser is closed, and goes on after a restart. Until a file is complete it is called
`.files-part-` and a number, next to where it goes. Those are hidden, and removed at the end.

## Opening, downloading and uploading

Pictures, films, sound, PDFs and text open in a window, when the browser can show them. Anything else is downloaded:
more than one thing, or a folder, as a zip. Files and folders from the computer can be dropped on any folder. The tab
sends them, so it has to stay open until they are there. A proxy in front of the server mustn't end requests that take
long, or it cuts large downloads.

## Users and tokens

Both are in the Settings window. An admin has all files. A member has the folders an admin gives them, each to read only
or to read and write. A folder inside of another can have its own rule. Rules count for where a link really leads.

A token is for agents and scripts. It never can do more than its user, and is limited to its own folders. It can't empty
the trash, and can't change users, tokens or passwords. It works for the API too:

```zsh
curl --header "Authorization: Bearer $FILES_TOKEN" "https://files.example.com/api/folders?path=/"
```

## MCP

Agents connect to `/mcp` with a token. In Claude Code:

```zsh
claude mcp add --transport http files https://files.example.com/mcp --header "Authorization: Bearer $FILES_TOKEN"
```

They can list and search, read, write and edit text files, look at pictures, make folders, rename, copy, move, and move to the trash and back.

## Settings

| Variable | |
|---|---|
| `FILES_ROOT` | The folder to browse. Required |
| `FILES_DATABASE` | The file with users, sessions and what is in the trash |
| `FILES_ADMIN_USERNAME`, `FILES_ADMIN_PASSWORD` | The first user. Ignored once there is one |
| `FILES_HOST`, `FILES_PORT` | Where to listen. Only this computer unless `FILES_HOST` is set |
| `FILES_SECURE_COOKIE` | `true` behind HTTPS |
| `FILES_WEB`, `FILES_VITE` | The built web client, or the address of Vite's dev server |
