# CircularChain audit: issues, fixes and test evidence

Audit date: 8 December 2026. Scope: dashboard, API, smart contract, mobile app, deployment configuration.

Legend: ✅ fixed and verified by an automated test · ☑️ fixed, verified manually or by build/type-check only · ⚠️ needs an action outside the repository (see the end of this file)

## Critical: production was non-functional and insecure

| # | Issue | Fix | Status |
| --- | --- | --- | --- |
| C1 | The deployed dashboard called `http://localhost:3001` and `http://192.168.1.6:3001` (confirmed in the live JS bundle), so no data loaded for anyone else | API URL from `VITE_API_URL`; no localhost fallback in production builds (verified by grepping the build) | ✅ ⚠️ |
| C2 | API had no authentication: anyone could read, change, transfer or delete any product | Firebase ID token verified server-side on every private route | ✅ |
| C3 | Product owner taken from client-supplied `scannedBy`; inquiry buyer/owner/status taken from request body (spoofable) | Identity always from the verified token; inquiry owner from the product | ✅ |
| C4 | Any user could accept/decline any inquiry; `GET /api/buying-inquiries` did not exist, so inquiries never loaded | Scoped list (buyer or owner only), owner-only responses, pending-only state machine | ✅ |
| C5 | Data kept in in-memory arrays and lost on every restart | Firestore persistence (free tier) with write-through cache; JSON file for dev; production refuses to start on non-durable storage | ✅ ⚠️ |
| C6 | Fake blockchain hashes: `0x_simulated_hash_${Date.now()}` | Removed. Real anchoring via ethers when configured; otherwise records are labelled "Off-chain record" | ✅ |
| C7 | Fabricated statistics: "weekly growth" was `Math.random()` (dashboard and mobile) | Computed from real registration dates; shows "No new products this week" when there is nothing to compare | ✅ |
| C8 | All users' email addresses visible to every user | Masked for non-parties; public passports contain no emails | ✅ |

## Dashboard

| # | Issue | Fix | Status |
| --- | --- | --- | --- |
| F1 | 22 rules-of-hooks violations (`useColorModeValue` inside loops, callbacks and after early returns); 27 lint errors in total | Hooks hoisted (`useThemeColors`); lint is clean | ✅ |
| F2 | ESLint config needed ESLint 9 while ESLint 8 was installed, so lint could not run | ESLint 9 flat config | ✅ |
| F3 | Transfer, Delete, Buying-Inquiry and Inquiry-Management modals were each rendered twice | One instance each | ✅ |
| F4 | Controls that did nothing: Add Product, Export Data, Share, Analytics, Partners, Preferences, Notifications, Profile, Settings, Help & Support, View Details | All implemented against real data (see e2e list below) | ✅ |
| F5 | Dropdown menus (Filter, Sort, Export, card actions) rendered **behind** product cards, so overlapping options could not be clicked (found by the e2e suite) | Menus render in a portal above content | ✅ |
| F6 | Stats only recalculated when the list was non-empty, so they went stale after deleting the last product | Derived with `useMemo` | ✅ |
| F7 | "Delete Product" shown to non-owners | Owner-only (and enforced by the API) | ✅ |
| F8 | Offer price `0` rendered a stray "0"; sorting crashed on products without a status | Fixed | ✅ |
| F9 | Dark mode: theme hard-coded light body colours; sidebar hover turned white | Mode-aware colours | ✅ |
| F10 | Product grid (`minmax(380px)`) overflowed phones | Responsive grid, wrapping toolbar, full-screen modals on mobile; no horizontal overflow at 375 px and 768 px | ✅ |
| F11 | Polling every 5 s even in background tabs, using a stale closure | 20 s, only while visible, refresh on focus, can be disabled in Preferences | ☑️ |
| F12 | Errors only logged to the console; no loading, empty or error states | Loading, server-waking-up hint, error banner with Retry, distinct empty states, per-button spinners, form validation | ✅ |
| F13 | Buyer email editable in the inquiry form | Read-only; server uses the token | ✅ |
| F14 | Closing the Google popup showed an error toast | Silent on cancel; actionable messages for blocked popups and unauthorized domains | ☑️ |
| F15 | No indication of the active filter or sort | Checked radio items | ✅ |
| F16 | 806 KB single JS bundle | Vendor chunks; QR decoder loaded only when scanning | ☑️ |
| F17 | Dead code: duplicate `firebaseconfig.ts`, unused Tailwind `LoginScreen.jsx`, empty `circularchain-frontend` package | Removed | ☑️ |
| F18 | Vulnerable transitive dependency (`@grpc/grpc-js` via Firebase) | Pinned patched version; `npm audit --omit=dev`: 0 | ☑️ |

## API

| # | Issue | Fix | Status |
| --- | --- | --- | --- |
| B1 | Hard-coded port 3001 and a LAN IP in logs | `process.env.PORT`, binds `0.0.0.0` | ☑️ |
| B2 | CORS open to every origin | Allow-list from `CORS_ORIGINS` (+ optional regex for previews) | ✅ |
| B3 | No rate limiting, body limit or security headers | express-rate-limit (global, writes, public), 32 KB limit, Helmet | ✅ |
| B4 | No input validation (any status string, any email) | Declarative validation with field errors | ✅ |
| B5 | No health check | `/api/health`, `/health`, deep chain check | ✅ |
| B6 | Express default HTML errors | JSON 400/401/403/404/409/413/429/500; 500s never leak details | ✅ |
| B7 | Duplicate product IDs allowed, including under concurrent requests | 409; serialized writes (5 parallel creates produce 1 product) | ✅ |
| B8 | Transfer to self allowed; transfer overwrote the condition status with "Transferred to Partner" | Rejected; condition preserved, transfer recorded in history | ✅ |
| B9 | Pending inquiries left open after transfer or delete | Auto-closed with notification (accepted if transferred to that buyer) | ✅ |
| B10 | Endpoints the UI needs were missing (single product, notifications, partners, public passport) | Implemented | ✅ |
| B11 | Every request logged full product data (PII) | Removed | ☑️ |
| B12 | `checkaddress.js` used ES modules in a CommonJS package (crashed); `minimal-test.js` leftover | Rewritten as `npm run check:wallet`; leftover removed | ☑️ |
| B13 | 14 vulnerable production dependencies (1 critical) | Upgrades + `ws` override; `npm audit --omit=dev`: 0 | ☑️ |
| B14 | README documented `/api/products` and `/api/mint`, which never existed | Accurate endpoint table | ☑️ |
| B15 | Firestore would be open to direct client access if left in test mode | `firestore.rules` denies all client access | ⚠️ |

## Smart contract and blockchain

| # | Issue | Fix | Status |
| --- | --- | --- | --- |
| K1 | `hardhat.config.ts` failed validation without `PRIVATE_KEY`, so compile/test failed out of the box | Accounts only when a valid key is present | ✅ |
| K2 | Ignition module referenced a non-existent `Lock` contract | Removed | ☑️ |
| K3 | `updateStatus` on a non-existent token silently created a ghost record | Reverts with `ERC721NonexistentToken` | ✅ |
| K4 | No events; no ownership history on-chain | `PassportMinted`, `StatusUpdated`, `CustodyTransferred`; custody stored as keccak256(email) | ✅ |
| K5 | The contract was never called by the application | Background queue mints, updates and transfers; honest `pending/confirmed/failed/skipped` states; owner can retry | ✅ |
| K6 | OpenZeppelin 5.3 advisory | 5.4 (Cancun EVM target, supported by Amoy and Sepolia) | ✅ |

## Mobile app

| # | Issue | Fix | Status |
| --- | --- | --- | --- |
| M1 | Hard-coded `http://192.168.1.6:3001`; no auth header | `EXPO_PUBLIC_API_URL`, Firebase ID token on every request | ☑️ |
| M2 | "View History" crashed when the request failed (`response` undefined after a swallowed error) | Server-side lookup by product ID with proper error handling | ☑️ |
| M3 | The Expo sample "Explore" screen appeared as a third tab | Removed with unused template components | ☑️ |
| M4 | No way to sign out | Sign-out button in the Home header | ☑️ |
| M5 | Home screen re-rendered every second (unused clock) | Removed | ☑️ |
| M6 | Email sign-ups were never verified (the API requires verified email) | Verification email sent on sign-up | ☑️ |
| M7 | 3 type errors (incl. non-existent `camera-off` icon), 1 lint error, ESLint packages missing, junk `all` dependency | `tsc` clean, lint 0 errors, Android bundle exports | ☑️ |

## Test results (final run)

| Suite | Result |
| --- | --- |
| API (`CircularChainBackend`, `npm test`) | 62 passed, 0 failed, 4 skipped (the blockchain tests below) |
| Blockchain integration (`npm run test:chain`: throwaway local Hardhat node, real ethers client; also runs in CI) | 4 passed: mint / status / custody txs confirmed and read back from the contract; contract auto-deploy and reuse after restart; restart recovery (resume by hash, no double mint) with a dead RPC listed first; deleting a product mid-mint retires its passport, and retries never attach to a retired passport |
| Smart contract (`npm run test:contracts`) | 7 passed |
| Dashboard unit tests | 8 passed |
| Dashboard lint / build | 0 errors, 0 warnings / builds |
| Mobile | `tsc --noEmit` clean · ESLint 0 errors, 0 warnings · Android bundle exports |
| Browser end-to-end (`./e2e/run.sh`) | **34 / 34 passed**, 0 failed network requests, 0 server errors. Console errors are only the deliberate 401/403/404/409 negative tests |
| Production dependency audit | API: 0 vulnerabilities · Dashboard: 0 vulnerabilities |

End-to-end scenarios (two users, separate sessions, real API): login; empty-state stats; Add Product validation, manual registration, duplicate rejection; QR registration from an image and a non-QR image error; status update with history; View Details with off-chain disclosure and passport link copy; search, filter, sort; clear filters; CSV and JSON export; empty inquiry export; share summary; masked owner and hidden owner actions for other users; inquiry validation and send; API-level 403/401 checks with a real token; notification badge and deep link; accept; buyer notification and contact; decline; transfer validation and transfer; new owner control and mark-all-read; partners; analytics; profile; preferences persisted across reload; help with live API status; dark mode; delete with cancel and confirm; public passport signed out without emails; mobile and tablet overflow; unverified account refused; logout.

### Live production check (9 December 2026)

Deployed: API on Render (`https://circularchain-api.onrender.com`, free plan, Firestore storage), dashboard on Vercel (`https://circular-chain-tau.vercel.app`, `VITE_API_URL` set).

| Check | Result |
| --- | --- |
| `/api/health` | `ok`, storage `firestore`, durable `true`, blockchain off-chain |
| Unauthenticated / invalid token requests | 401 |
| Dashboard bundle | points to the Render API; no `localhost:3001` or `192.168.1.6` |
| Signed-in session (real Google account) | all API calls 200, no console errors |
| Add product → status update → history → View Details → public passport (no emails) → Analytics → Partners → Notifications → Profile → Help (live status) → Delete | all worked |
| Persistence | the test product's document appeared in the Firestore `products` collection; deleted afterwards |

### Not verified

- **Transfers and buying inquiries on the live site** need a second account; they pass in the 34-scenario end-to-end suite.
- **Polygon Amoy** (verified 9 and 12 December 2026): the API deployed its contract (`0xaEB419b8D6328F1cD00c96f9Cc592dA3c33cff43`), all 12 sample products are minted with their current status, and the 23 transactions are visible on Polygonscan.
- **Mobile app on a device**: type-checked, linted and bundled; not run on a phone.

## Remaining actions

1. **Rotate the service-account key** that was shared in a chat: delete it under Google Cloud → IAM → Service accounts → `firebase-adminsdk-fbsvc@…` → Keys, after `FIREBASE_PRIVATE_KEY` on Render holds a different key.
2. **Mobile:** `EXPO_PUBLIC_API_URL=https://circularchain-api.onrender.com` in `circularchain-mobile/.env` or the EAS build environment.
3. **Mobile sign-in persistence:** Firebase Auth on React Native keeps the session in memory unless `@react-native-async-storage/async-storage` is added and passed to `initializeAuth`, so users sign in again after the app is fully closed.

## Code audit (12 December 2026)

Every file was cross-checked for imports and exports, every dependency against its use, and the API routes against every web and mobile call (all match).

**Bugs fixed**
- Buying inquiries used the raw product id instead of the validated, trimmed one (`" id "` returned 404).
- Deleting a product while its mint was still queued left an active passport on-chain; it is now retired once the mint lands.
- A retried mint could attach to the retired passport of an earlier, deleted product with the same id; retired passports are now skipped.
- Mobile scanner: the pulse animation ran forever after leaving the screen; it now stops on unmount.
- Mobile: transfer entries showed a "?" icon because the app checked for a status the API never sends.

**Removed (unused)**
- Firebase Hosting placeholder site (`y/`) and its `firebase.json` section (the dashboard is on Vercel), a duplicate root logo, the Vite template icon.
- Mobile Expo-template leftovers: reset script and README, React logos, unused splash image and font, six theme files used only by the 404 screen, an unused Google Sign-In type stub, default Babel/Metro configs, an unreferenced `google-services.json`, debug logs that printed the user object, and 5 unused packages (`expo-image`, `expo-symbols`, `expo-web-browser`, `react-native-reanimated`, `babel-plugin-module-resolver`).
- Dashboard: unused `@types/react` / `@types/react-dom` and an unused default export.
- API: a duplicated timeout helper and 8 exports nothing imported.

## Mobile app test (17 December 2026)

New end-to-end suite (`e2e/run-mobile.sh`, 17 steps) runs the app's web build in a phone-sized browser against a local API and the Firebase Auth emulator, with a fake camera showing a QR code. All 17 pass. Bugs it found and that are fixed:

- **Forgot Password?** did nothing; it now sends a reset email.
- **Continue with Google / Sign up with Google** did nothing (no Google sign-in is configured for the app); removed.
- A failed sign-in wiped the email and password typed (the whole app was swapped for a loading screen during sign-in).
- After sign-up, the unverified account was signed straight in to screens that cannot load anything; it is now signed out with a "verify your email" message, and an unverified sign-in resends the link and explains.
- Firebase error codes were shown raw ("auth/wrong-password"); they are now plain messages.
- Home loaded once and stayed stale after registering a product; it reloads whenever it is opened. It also called the API before anyone was signed in.
- Tapping a product on Home opened a screen that did not exist; there is now a product screen with details and history.
- The camera kept scanning while on other tabs (after "Go to Home" it re-registered the same code in the background); it now runs only while the Scanner tab is open.
- In View History mode, closing the history reopened it at once while the camera still saw the code; it now waits for "Scan Again".
- Alerts did nothing on the web build (React Native Web's `Alert.alert` is empty); a small helper uses browser dialogs on web and native alerts on phones.

Still needs a real phone: native camera permission prompts and Expo Go. The Terms of Service / Privacy Policy text on sign-up is not linked to any page.
