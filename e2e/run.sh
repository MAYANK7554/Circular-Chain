#!/usr/bin/env bash
# Runs the browser end-to-end suite locally:
#   Firebase Auth emulator (no real Google account needed) -> API (file storage) -> dashboard (Vite) -> Playwright.
# First run: (cd e2e && npm install && npx playwright install chromium)
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"
DATA_DIR="$(mktemp -d)"
PIDS=()
cleanup() { for p in "${PIDS[@]}"; do kill "$p" 2>/dev/null || true; done; rm -rf "$DATA_DIR"; }
trap cleanup EXIT

npx firebase emulators:start --only auth --project circular-chain-6769e > "$DATA_DIR/emulator.log" 2>&1 & PIDS+=($!)
(cd "$ROOT/CircularChainBackend" && FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 DATA_FILE="$DATA_DIR/db.json" PORT=3001 node server.js) > "$DATA_DIR/api.log" 2>&1 & PIDS+=($!)
(cd "$ROOT/CircularChainFrontend/circularchain-dashboard-v2" && VITE_API_URL=http://localhost:3001 VITE_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npx vite --port 5173 --strictPort) > "$DATA_DIR/web.log" 2>&1 & PIDS+=($!)

for url in http://127.0.0.1:9099 http://localhost:3001/api/health http://localhost:5173; do
  for _ in $(seq 1 90); do curl -sf "$url" > /dev/null && break; sleep 1; done
done

node dashboard.e2e.mjs
