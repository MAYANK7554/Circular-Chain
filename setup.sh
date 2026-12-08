#!/usr/bin/env bash
# CircularChain local development setup.
set -euo pipefail
cd "$(dirname "$0")"

command -v node >/dev/null || { echo "Node.js 20+ is required"; exit 1; }
echo "Node $(node --version), npm $(npm --version)"

echo "Installing API + contracts dependencies…";  npm --prefix CircularChainBackend install
echo "Installing dashboard dependencies…";         npm --prefix CircularChainFrontend install
echo "Installing mobile app dependencies…";        npm --prefix circularchain-mobile install

for dir in CircularChainBackend CircularChainFrontend/circularchain-dashboard-v2 circularchain-mobile; do
  if [ -f "$dir/.env.example" ] && [ ! -f "$dir/.env" ]; then
    cp "$dir/.env.example" "$dir/.env"
    echo "Created $dir/.env from .env.example — review it before running."
  fi
done

cat <<'MSG'

Setup complete. Start developing:
  npm run dev:backend     # API on http://localhost:3001 (file storage in CircularChainBackend/data)
  npm run dev:dashboard   # Dashboard on http://localhost:5173
  npm run dev:mobile      # Expo app (set EXPO_PUBLIC_API_URL in circularchain-mobile/.env)
  npm test                # API, contract and dashboard tests
MSG
