# CircularChain API & ProductPassport contract

Express API (`server.js`, `src/`) and the `ProductPassport` ERC-721 contract (`contracts/`).

```bash
npm install
cp .env.example .env      # optional for local dev
npm run dev               # http://localhost:3001, file storage in ./data
npm test                  # API tests (node:test + supertest)
npm run test:contracts    # Hardhat contract tests
```

## Endpoints

All `/api/*` routes except health, config and public passports require `Authorization: Bearer <Firebase ID token>`.

| Method | Path | Who | Description |
| --- | --- | --- | --- |
| GET | `/api/health` (`/health`) | public | Status, storage kind, blockchain mode. `?deep=true` adds chain checks |
| GET | `/api/config` | public | Blockchain mode, network, explorer URL |
| GET | `/api/public/passports/:id` | public | Read-only passport without email addresses |
| GET | `/api/me` | user | Verified identity |
| GET | `/api/returns` | user | Products (others' emails masked). Filters: `productID`, `mine=true` |
| POST | `/api/returns` | user | Register `{ productID, name?, notes?, source? }`, owner = caller |
| GET | `/api/returns/:id` | user | One product |
| PUT | `/api/returns/:id/status` | owner | `{ newStatus }`: Returned - Pending Inspection, Like New, Needs Refurbishment, Recycle |
| POST | `/api/returns/:id/transfer` | owner | `{ newOwnerEmail }` |
| POST | `/api/returns/:id/anchor` | owner | Retry a failed blockchain mint |
| DELETE | `/api/returns/:id` | owner | Delete and close pending inquiries |
| GET | `/api/buying-inquiries` | user | Inquiries where caller is buyer or owner |
| POST | `/api/buying-inquiries` | user | `{ productId, buyerName, message, buyerPhone?, offerPrice?, urgency? }` |
| PUT/PATCH | `/api/buying-inquiries/:id` | product owner | `{ status: accepted \| declined, response? }` |
| GET | `/api/notifications` | user | Caller's notifications |
| POST | `/api/notifications/:id/read`, `/api/notifications/read-all` | user | Mark read |
| GET | `/api/partners` | user | Counterparties from transfers and inquiries |

## Storage

`STORAGE=firestore` (default when `FIREBASE_SERVICE_ACCOUNT` is set) persists to Cloud Firestore; `file` writes `data/db.json`; `memory` is for tests. Reads are served from an in-memory write-through cache, so run a single instance. In production the server refuses to start on non-durable storage unless `ALLOW_EPHEMERAL_STORAGE=true`.

## Blockchain

Set `CHAIN_RPC_URL`, `CHAIN_PRIVATE_KEY` and `CONTRACT_ADDRESS` to anchor products on-chain: registration mints a passport, status changes call `updateStatus`, transfers call `transferCustody` with `keccak256(email)`. Transactions run in a background queue; each product and history entry records `pending` / `confirmed` (with tx hash) / `failed` / `skipped`. Without these variables, products are stored with `chain.status = "disabled"` and no hashes.

```bash
npm run check:wallet      # prints the signer address to fund
npm run deploy:amoy       # deploys ProductPassport to Polygon Amoy
```
