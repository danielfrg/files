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

## Deleting

What is deleted or replaced goes to the folder `.files-trash` in `FILES_ROOT`, and the Trash window puts it back or
empties it. Nothing else empties it. The database knows where everything was, so keep the two together. With
`FILES_ROOT` mounted read-only, people can only look.

## Copying and moving

The server does it, also when the browser is closed, and goes on after a restart. Until a file is complete it is called
`.files-part-` and a number, next to where it goes. Those are hidden, and removed at the end.

## Settings

| Variable | |
|---|---|
| `FILES_ROOT` | The folder to browse. Required |
| `FILES_DATABASE` | The file with users, sessions and what is in the trash |
| `FILES_ADMIN_USERNAME`, `FILES_ADMIN_PASSWORD` | The first user. Ignored once there is one |
| `FILES_HOST`, `FILES_PORT` | Where to listen. Only this computer unless `FILES_HOST` is set |
| `FILES_SECURE_COOKIE` | `true` behind HTTPS |
| `FILES_WEB`, `FILES_VITE` | The built web client, or the address of Vite's dev server |
