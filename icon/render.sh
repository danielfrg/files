#!/usr/bin/env bash
set -euo pipefail

# Render Klein Ultramarine tactile ceramic folder icon (Twilight Steel) + app icon pack +
# transparent WebP interactive layers for files via Baku Cycles GPU.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
OUT_DIR="$SCRIPT_DIR/out"
LAYERS_DIR="$OUT_DIR/layers"
IOS_DIR="$OUT_DIR/icons/ios"
APP_DIR="$OUT_DIR/icons/app"
WEB_ASSETS="$REPO_ROOT/web/src/assets/logo"
SESSION="files-icon"

mkdir -p "$LAYERS_DIR" "$IOS_DIR" "$APP_DIR" "$WEB_ASSETS"

cleanup() {
  ba --session "$SESSION" session.shutdown >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

PARAMS_JSON="$(node -e 'process.stdout.write(JSON.stringify({ out_dir: process.argv[1] }))' "$OUT_DIR")"

echo "1/3 Rendering Klein Ultramarine ceramic folder & layers via Baku Cycles GPU..."
ba --session "$SESSION" script "$SCRIPT_DIR/build.js" \
  --root "$SCRIPT_DIR" \
  --params "$PARAMS_JSON"

echo "2/3 Generating app icon pack (1024, 512, 192, 180)..."
cp "$OUT_DIR/icon-1024.png" "$IOS_DIR/icon.png"
ffmpeg -v error -y -i "$OUT_DIR/icon-1024.png" -vf "scale=180:180:flags=lanczos" "$APP_DIR/apple-touch-icon.png"
ffmpeg -v error -y -i "$OUT_DIR/icon-1024.png" -vf "scale=192:192:flags=lanczos" "$APP_DIR/icon-192.png"
ffmpeg -v error -y -i "$OUT_DIR/icon-1024.png" -vf "scale=512:512:flags=lanczos" "$APP_DIR/icon-512.png"

echo "3/3 Compressing transparent layers to WebP -> web/src/assets/logo/..."
for name in back paper1 paper2 front; do
  cwebp -quiet -q 88 "$LAYERS_DIR/${name}.png" -o "$WEB_ASSETS/${name}.webp"
done
cwebp -quiet -q 88 -resize 192 192 "$OUT_DIR/icon-1024.png" -o "$WEB_ASSETS/icon.webp"

echo "Done! Generated:"
ls -lh "$OUT_DIR/icon-1024.png" "$IOS_DIR/icon.png" "$WEB_ASSETS"/*.webp
