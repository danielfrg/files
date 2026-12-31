# Files

A web-based file management app with auth, permissions, tokens, API and MCP endpoint for agents.
Written in [Blood](https://blood-lang.org/).

I use it to manage the files in my homelab NAS.

## Usage

Use the pre-built image with the folder you want to browse mounted at `/files` and a volume at `/data` for the database:

```sh
docker run -it -p 8080:8080 \
    -e FILES_ADMIN_USERNAME=admin \
    -e FILES_ADMIN_PASSWORD=change-me-please \
    -v /path/to/files:/files \
    -v files-data:/data \
    ghcr.io/danielfrg/files:latest
```

`FILES_ADMIN_USERNAME` and `FILES_ADMIN_PASSWORD` (at least 10 characters) create the first admin user and are ignored once there is one. Set `-e FILES_SECURE_COOKIE=true` behind HTTPS.

What is deleted or replaced goes to `.files-trash` inside `FILES_ROOT`, and `/data/files.db` tracks where everything came from, so keep the two together. Mount `/files` read-only (`:ro`) if people should only browse.

## The desktop view

Everybody chooses the folders on their own desktop, in the Settings window or with "Add to desktop" in the menu of a folder.
The search in the top bar looks at names in all folders that somebody may read, and stops after a few seconds.

## Users and tokens

Both are managed in the Settings.
- Admin has all files
- Member has the folders an admin gives them, read-only or read-write.
- Nested folders have their own permissions.
- Rules apply to where a symlink really leads.
- A token is for agents and scripts. It can never do more than its user and can have its own folder permissions.
  - Tokens can't empty the trash or change users, tokens or passwords.

## MCP

Agents connect to `/mcp` with a token. In Claude Code:

```sh
claude mcp add --transport http files https://files.example.com/mcp --header "Authorization: Bearer $FILES_TOKEN"
```

They can list and search, read, write and edit text files, look at pictures, make folders, rename, copy, move, and move to the trash and back.

## Settings

| Variable | Desc |
|---|---|
| `FILES_ROOT` | The folder to browse. Required (`/files` in the container) |
| `FILES_DATABASE` | The SQLite file with users, sessions, transfers and trash (`/data/files.db` in the container) |
| `FILES_ADMIN_USERNAME`, `FILES_ADMIN_PASSWORD` | The first admin user (password at least 10 characters). Ignored once there is one |
| `FILES_HOST`, `FILES_PORT` | Where to listen. Only localhost unless `FILES_HOST` is set (`0.0.0.0:8080` in the container) |
| `FILES_SECURE_COOKIE` | `true` behind HTTPS |
| `FILES_WEB`, `FILES_VITE` | The built web client, or the address of Vite's dev server |
