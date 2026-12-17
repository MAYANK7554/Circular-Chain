#!/usr/bin/env bash
# Runs the mobile app end-to-end suite on the app's web build:
#   Firebase Auth emulator -> API (file storage) -> Expo web export -> Playwright (phone viewport, fake camera).
# First run: (cd e2e && npm install && npx playwright install chromium); needs ffmpeg for the fake camera video.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"
TMP="$(mktemp -d)"
PIDS=()
# Each server runs in its own process group so its children (the Java emulator) stop too.
cleanup() { for p in "${PIDS[@]}"; do kill -- "-$p" 2>/dev/null || kill "$p" 2>/dev/null || true; done; rm -rf "$TMP" "$ROOT/circularchain-mobile/dist-web-test"; }
trap cleanup EXIT

# A camera feed showing the QR fixture, for Chromium's fake video device.
ffmpeg -loglevel error -y -loop 1 -i fixtures/qr-sku-777.png -t 2 -r 5 \
  -vf "scale=480:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2:white,format=yuv420p" "$TMP/qr.y4m"

(cd "$ROOT/circularchain-mobile" && EXPO_PUBLIC_API_URL=http://localhost:3001 EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
  npx expo export --platform web --output-dir dist-web-test > "$TMP/export.log" 2>&1) || { cat "$TMP/export.log"; exit 1; }

setsid npx firebase emulators:start --only auth --project circular-chain-6769e > "$TMP/emulator.log" 2>&1 & PIDS+=($!)
setsid bash -c 'cd "$1" && FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 CORS_ORIGINS=http://127.0.0.1:8081 DATA_FILE="$2" PORT=3001 exec node server.js' _ "$ROOT/CircularChainBackend" "$TMP/db.json" > "$TMP/api.log" 2>&1 & PIDS+=($!)

for url in http://127.0.0.1:9099 http://localhost:3001/api/health; do
  for _ in $(seq 1 90); do curl -sf "$url" > /dev/null && break; sleep 1; done
done

FAKE_CAMERA_Y4M="$TMP/qr.y4m" node mobile.e2e.mjs
