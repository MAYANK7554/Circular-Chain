# CircularChain

**Digital product passports for the circular economy.** Returned products are registered (manually or by scanning a QR code), inspected, graded, resold or recycled, and every step is recorded in an auditable history that can be anchored on a blockchain.

- **Live dashboard:** https://circularchain.mayanksingh.tech (also https://circular-chain-tau.vercel.app)
- **Stack:** React 18 + Chakra UI (Vite) · Node.js/Express API · Firebase Authentication · Cloud Firestore · Solidity (ERC-721) + ethers.js · Expo / React Native mobile app

## Features

| Area | What works |
| --- | --- |
| Authentication | Google sign-in (Firebase). Every API request carries a Firebase ID token that the server verifies; unverified emails are refused. |
| Products | Register manually or by **QR code** (camera or photo upload in the browser, camera in the mobile app). Status workflow: *Pending Inspection → Like New / Needs Refurbishment / Recycle*. Full status history. |
| Ownership | Only the current owner can change status, transfer or delete. Transfers keep the previous owner's read access to history. |
| Marketplace | Other users can send **buying inquiries** on resellable products; owners accept or decline. Pending inquiries close automatically when a product is transferred or deleted. |
| Notifications | In-app notifications for new inquiries, responses and products transferred to you, with unread badge. |
| Analytics & partners | Status breakdown, 14-day registrations, inquiry acceptance rate, on-chain coverage; partners derived from real transfers and inquiries. |
| Sharing & export | Public, read-only **product passport** links (no email addresses), CSV/JSON export, shareable summary. |
| Blockchain | Optional real anchoring on Polygon Amoy (or any EVM testnet): each product is minted as an ERC-721 passport; status changes and custody transfers are real transactions linked to the block explorer. When not configured, records are clearly labelled **off-chain**. No transaction hashes or statistics are simulated. |
| Privacy | Other users' emails are masked (`al***@example.com`); custody on-chain is stored as keccak256 hashes only. |

## Architecture

```
┌──────────────────────┐      HTTPS + Firebase ID token      ┌───────────────────────────┐
│ Dashboard (Vercel)   │ ──────────────────────────────────▶ │ API (Render, Express)     │
│ React · Chakra UI    │                                      │ auth · validation · rate  │
├──────────────────────┤                                      │ limits · ownership rules  │
│ Mobile app (Expo)    │ ──────────────────────────────────▶ │                           │
└─────────┬────────────┘                                      └──────┬──────────────┬─────┘
          │ Google sign-in                                            │              │ ethers.js (optional)
          ▼                                                           ▼              ▼
   Firebase Authentication                                   Cloud Firestore   ProductPassport.sol
                                                             (free tier)       on Polygon Amoy
```

| Path | Contents |
| --- | --- |
| `CircularChainFrontend/circularchain-dashboard-v2` | Web dashboard (deployed to Vercel) |
| `CircularChainBackend` | API server (`server.js`, `src/`), smart contract (`contracts/`), tests |
| `circularchain-mobile` | Expo app: QR scanner and product lookup |
| `e2e` | Browser end-to-end suite (Playwright + Firebase Auth emulator) |

## Local development

Requirements: Node.js 20+.

```bash
./setup.sh               # installs everything and creates .env files from the examples
npm run dev:backend      # API on http://localhost:3001 (stores data in CircularChainBackend/data/db.json)
npm run dev:dashboard    # dashboard on http://localhost:5173
```

The dashboard uses `http://localhost:3001` automatically in development. Configuration lives in the `.env.example` files:

- `CircularChainBackend/.env.example`: port, CORS, Firebase, storage, blockchain, rate limits
- `CircularChainFrontend/circularchain-dashboard-v2/.env.example`: `VITE_API_URL`
- `circularchain-mobile/.env.example`: `EXPO_PUBLIC_API_URL`

## Testing

```bash
npm test                 # API (62), smart contract (7) and dashboard unit tests (8)
npm --prefix CircularChainBackend run test:chain   # 4 blockchain tests on a throwaway local Hardhat node
./e2e/run.sh             # dashboard browser tests (34 steps)
./e2e/run-mobile.sh      # mobile app browser tests on its web build (17 steps)
npm run test:e2e         # 34 browser scenarios: two users, every screen, against the real API
```

The end-to-end suite starts the Firebase Auth emulator, the API and the dashboard, then drives the UI with Playwright (first run: `cd e2e && npm install && npx playwright install chromium`). The blockchain tests (`test:chain`) start a local Hardhat node and send real transactions: minting, status updates and transfers checked against the contract, contract auto-deploy, and recovery after a restart mid-transaction. CI runs them, with everything else, on every push and pull request.

## Deployment

**API on Render** (free plan). The repository includes a `render.yaml` blueprint. Settings: root directory `CircularChainBackend`, build `npm ci --omit=dev`, start `npm start`, health check `/api/health`.

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | From the service-account key file (Firebase console → Project settings → Service accounts → *Generate new private key*): its `client_email` and `private_key` values. Alternatively put the whole file in `FIREBASE_SERVICE_ACCOUNT`. Required: the server refuses to start in production without durable storage. |
| `CORS_ORIGINS` | `https://circular-chain-tau.vercel.app,https://circularchain.mayanksingh.tech` |
| `CHAIN_PRIVATE_KEY` | Optional, enables on-chain anchoring (see below). `CHAIN_RPC_URL` and `CONTRACT_ADDRESS` are optional overrides |

**Dashboard on Vercel.** Root directory `CircularChainFrontend/circularchain-dashboard-v2`, framework Vite, environment variable `VITE_API_URL=https://<your-service>.onrender.com`. Then redeploy (Vite inlines the value at build time).

**Firebase and CORS.** Every domain the dashboard is served from must be added in two places: Firebase → Authentication → Settings → Authorized domains (for Google sign-in), and the API's `CORS_ORIGINS` (for API calls). `circular-chain-tau.vercel.app` and `circularchain.mayanksingh.tech` are set up; Vercel preview URLs are not.

**Blockchain (optional).**
1. Create a new wallet used only for this app. Fund it with test POL from the [Polygon faucet](https://faucet.polygon.technology/) (Amoy).
2. Set `CHAIN_PRIVATE_KEY` on Render. On startup the API deploys the `ProductPassport` contract with that wallet (Polygon Amoy by default), remembers the address in Firestore and reuses it after restarts. No local deploy step is needed.
3. Check `/api/config`: `enabled: true` with the contract address. If it says off-chain, the `reason` explains why and `signer` is the wallet address to fund; fix it and restart the service. Existing products can be put on-chain with the anchor action (`POST /api/returns/:id/anchor`).

To use a contract you deployed yourself (`npm --prefix CircularChainBackend run deploy:amoy`), set `CONTRACT_ADDRESS` too; the wallet must be the contract owner.

## Security notes

- Identity always comes from the verified Firebase token, never from request bodies.
- Authorization is enforced server-side for every mutation; inquiries are visible only to buyer and owner.
- Helmet headers, CORS allow-list, per-IP rate limits, 32 KB body limit, input validation and JSON error responses.
- Secrets live only in environment variables; `.env` files are git-ignored. The Firebase web config in the dashboard identifies the project and is not a secret.
- Firestore is accessed only by the API through the Admin SDK. Keep Firestore security rules locked (deny all client access).

See [AUDIT.md](./AUDIT.md) for the full list of issues found and fixed, with test evidence.

## License

MIT
