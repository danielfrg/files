#!/usr/bin/env bash
# Checks that a built image works: container-smoke.sh IMAGE
set -euo pipefail

image=$1
name=files-smoke-$$
trap 'docker rm --force "$name" >/dev/null 2>&1 || true' EXIT

docker run --detach --name "$name" --publish 127.0.0.1::8080 \
    --env FILES_ADMIN_USERNAME=admin --env FILES_ADMIN_PASSWORD=smoke-test-password "$image" >/dev/null
address=http://$(docker port "$name" 8080/tcp)
for _ in $(seq 30); do
    curl --fail --silent "$address/healthz" >/dev/null && break
    sleep 1
done
curl --fail --silent --show-error "$address/healthz" >/dev/null || { docker logs "$name"; exit 1; }
docker exec "$name" sh -c 'test "$(id -u)" = 1000'
echo "ok: the server"

docker exec "$name" sh -c 'echo hello > /files/hello.txt'
[ "$(curl --silent --output /dev/null --write-out '%{http_code}' "$address/api/folders?path=/")" = 401 ]
cookie=$(curl --fail --silent --show-error --output /dev/null --dump-header - --json '{"username":"admin","password":"smoke-test-password"}' \
    "$address/login" | sed -n 's/^[Ss]et-[Cc]ookie: \([^;]*\).*/\1/p')
curl --fail --silent --show-error --header "Cookie: $cookie" "$address/api/folders?path=/" | grep --quiet '"name":"hello.txt"'
echo "ok: it logs in and lists a folder"

ask() { curl --fail --silent --show-error --max-time 60 --header "Cookie: $cookie" "$@"; }
id_of() { sed -n 's/.*"id":"\([^"]*\)".*/\1/p'; }
here=$(mktemp -d)
head -c 9000000 /dev/urandom > "$here/film"
split -b 4194304 "$here/film" "$here/part-"
upload=$(ask --json '{"folder":"/","name":"film","size":9000000}' "$address/api/uploads" | id_of)
offset=0
for part in "$here"/part-*; do
    ask --output /dev/null --header 'Content-Type: application/octet-stream' --data-binary "@$part" "$address/api/uploads/$upload/parts?offset=$offset"
    offset=$((offset + $(wc -c < "$part")))
done
ask --output /dev/null --json '{}' "$address/api/uploads/$upload/finish"
[ "$(ask "$address/api/files?path=/hello.txt")" = hello ]
download=$(ask --json '{"paths":["/film"]}' "$address/api/downloads" | id_of)
ask --output "$here/back" "$address/api/downloads/$download"
cmp "$here/film" "$here/back"
download=$(ask --json '{"paths":["/film","/hello.txt"]}' "$address/api/downloads" | id_of)
ask --output "$here/files.zip" "$address/api/downloads/$download"
unzip -tq "$here/files.zip"
[ "$(unzip -p "$here/files.zip" hello.txt)" = hello ]
rm -r "$here"
echo "ok: it takes a file, and gives it back"

token=$(ask --json '{"name":"smoke","folders":[{"path":"/","write":false}]}' "$address/api/tokens" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
[ "$(curl --silent --output /dev/null --write-out '%{http_code}' --json '{}' "$address/mcp")" = 401 ]
curl --fail --silent --show-error --header "Authorization: Bearer $token" \
    --json '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"read_text_file","arguments":{"path":"/hello.txt"}}}' \
    "$address/mcp" | grep --quiet '"text":"hello'
echo "ok: an agent reads a file"

docker stop --time 10 "$name" >/dev/null
code=$(docker inspect --format '{{.State.ExitCode}}' "$name")
[ "$code" = 0 ] || { echo "stopped with $code"; docker logs "$name"; exit 1; }
echo "ok: it stops"
