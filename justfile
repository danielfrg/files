set dotenv-load := true

default:
    @just --list

# Install the web client's dependencies
install:
    cd web && pnpm install --frozen-lockfile

# Server and web client on your home folder, both updating on changes (just dev 9000 for another port)
dev port="8091":
    #!/usr/bin/env bash
    set -euo pipefail
    if [ ! -e .env ]; then
        (umask 077 && printf 'FILES_ADMIN_USERNAME=admin\nFILES_ADMIN_PASSWORD=%s\n' "$(openssl rand -hex 12)" > .env)
        echo "Made .env with a username and password to log in with."
    fi
    set -a; . ./.env; set +a
    mkdir -p data
    trap 'kill $(jobs -p) 2>/dev/null; wait' EXIT
    trap 'exit 0' INT TERM
    (cd web && exec node_modules/.bin/vite --clearScreen false --logLevel warn) &
    cd server
    FILES_ROOT="${FILES_ROOT:-$HOME}" FILES_PORT={{port}} FILES_VITE=http://localhost:5191 \
        watchexec --restart --exts blood -- blood run &
    # Stop both when one stops.
    while [ "$(jobs -pr | wc -l)" -eq 2 ]; do sleep 0.5; done

# Run the tests
test:
    cd server && blood test
    cd web && pnpm test

# Everything: tests, type checks and lint
check:
    cd server && blood test
    cd server && blood check
    cd server && blood lint
    cd web && pnpm check
    cd web && pnpm test

# Build the web client (web/dist) and the server (server/files)
build:
    cd web && pnpm build
    cd server && blood build -o files
