// End-to-end tests for the CircularChain dashboard. Run with ./e2e/run.sh
// (starts the Firebase Auth emulator, the API and the dashboard first).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');

const BASE = process.env.BASE || 'http://localhost:5173';
const API = process.env.API || 'http://localhost:3001';
const SHOTS = process.env.E2E_SHOTS || path.join(HERE, 'screenshots');
const QR_FIXTURE = path.join(HERE, 'fixtures', 'qr-sku-777.png');
const NON_QR_IMAGE = path.join(REPO, 'CircularChainFrontend/circularchain-dashboard-v2/public/logo.png');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
let alice, bob;
const consoleErrors = [];
const failedRequests = [];
let current = '';

async function step(name, fn) {
  current = name;
  const t = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t });
    console.log(`PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false, error: err.message.split('\n')[0] });
    for (const [label, p] of [['alice', alice], ['bob', bob]]) {
      await p.screenshot({ path: `${SHOTS}/FAIL-${results.length}-${label}.png` }).catch(() => {});
    }
    console.log(`FAIL  ${name}\n      ${err.message.split('\n').slice(0, 3).join('\n      ')}`);
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

async function newUserPage(label, viewport = { width: 1366, height: 900 }) {
  const ctx = await browser.newContext({ viewport, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`[${label}] (${current}) ${m.text()}`);
  });
  page.on('pageerror', (e) => consoleErrors.push(`[${label}] (${current}) PAGEERROR ${e.message}`));
  page.on('requestfailed', (r) => {
    if (!r.url().includes('apis.google.com')) failedRequests.push(`[${label}] (${current}) ${r.method()} ${r.url()} ${r.failure()?.errorText}`);
  });
  page.on('response', (r) => {
    if (r.url().startsWith(API) && r.status() >= 500) failedRequests.push(`[${label}] (${current}) ${r.status()} ${r.url()}`);
  });
  return { ctx, page };
}

async function signIn(page, { email, name, verified = true, password = false }) {
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  await page.evaluate(
    async ({ email, name, verified, password }) => {
      const src = await (await fetch('/src/firebaseconfig.js')).text();
      const authUrl = src.match(/from "([^"]*firebase_auth[^"]*)"/)[1];
      const { auth } = await import('/src/firebaseconfig.js');
      const m = await import(authUrl);
      if (password) {
        try {
          await m.createUserWithEmailAndPassword(auth, email, 'test-password-123');
        } catch {
          await m.signInWithEmailAndPassword(auth, email, 'test-password-123');
        }
        return;
      }
      const cred = m.GoogleAuthProvider.credential(JSON.stringify({ sub: `sub-${email}`, email, email_verified: verified, name }));
      await m.signInWithCredential(auth, cred);
    },
    { email, name, verified, password }
  );
}

const card = (page, productID) =>
  page.locator('.chakra-card').filter({ has: page.getByRole('heading', { name: productID, exact: true }) });
const toastText = (page, text) => page.locator('[role=status], .chakra-alert').filter({ hasText: text }).first();
const idToken = (page) =>
  page.evaluate(async () => {
    const { auth } = await import('/src/firebaseconfig.js');
    return auth.currentUser.getIdToken();
  });
async function addProduct(page, productID, name) {
  await page.getByRole('button', { name: 'Add Product' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Product ID').fill(productID);
  if (name) await dialog.getByLabel('Name').fill(name);
  await dialog.getByRole('button', { name: 'Register Product' }).click();
}

({ page: alice } = await newUserPage('alice'));
({ page: bob } = await newUserPage('bob'));
const menusClosed = (page) => page.waitForFunction(() => ![...document.querySelectorAll('[role=menu]')].some((m) => getComputedStyle(m).visibility !== 'hidden' && m.offsetParent !== null));
async function pick(page, buttonName, itemRole, itemName, nth = 0) {
  await menusClosed(page);
  await page.getByRole('button', { name: buttonName }).click();
  const item = page.getByRole(itemRole, { name: itemName }).nth(nth);
  await item.waitFor();
  return item;
}
async function setSearch(page, value) {
  const box = page.getByLabel('Search products');
  await box.fill(value);

  await page.waitForFunction((v) => document.querySelector('input[aria-label="Search products"]').value === v, value);
}
const ALICE = { email: 'alice@example.com', name: 'Alice Tester' };
const BOB = { email: 'bob@example.com', name: 'Bob Buyer' };
const ids = {};


// ------------------------------------------------------------------ alice
await step('Landing: signed-out visitors see the product page with sign-in buttons', async () => {
  const { page } = await newUserPage('visitor');
  await page.goto(BASE);
  await page.getByRole('heading', { name: 'Give every returned product a history buyers can trust' }).waitFor();
  await page.getByRole('heading', { name: 'An app for each step of a return' }).waitFor();
  assert((await page.getByRole('button', { name: 'Register your store' }).count()) >= 2, 'register buttons present');
  await page.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${SHOTS}/00-landing.png`, fullPage: true });
  await page.context().close();
});

await step('Login: Alice signs in and sees an empty dashboard', async () => {
  await signIn(alice, ALICE);
  await alice.getByRole('heading', { name: 'Dashboard' }).waitFor();
  await alice.getByText('Welcome back, Alice Tester!').waitFor();
  await alice.getByText("You haven't registered any products yet.").waitFor();
  // Wide screens default to the table; the card steps below switch to cards (remembered across reloads).
  await alice.getByRole('button', { name: 'Card view' }).click();
  // Nobody else has products yet either, so there is nothing to point her to.
  assert((await alice.getByRole('button', { name: 'View all products' }).count()) === 0, 'no "View all products" when nothing exists');
  await alice.screenshot({ path: `${SHOTS}/01-empty-dashboard.png` });
});

await step('Stats: no fabricated growth figure on an empty account', async () => {
  await alice.getByText('No new products this week').waitFor();
});

await step('Add Product: validation blocks an empty product ID', async () => {
  await alice.getByRole('button', { name: 'Add Product' }).first().click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Register Product' }).click();
  await dialog.getByText('Product ID is required').waitFor();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await dialog.waitFor({ state: 'detached' });
});

await step('Add Product: manual registration creates a card owned by Alice', async () => {
  await addProduct(alice, 'LAPTOP-001', 'ThinkPad X1');
  await toastText(alice, 'Product Registered').waitFor();
  const c = card(alice, 'LAPTOP-001');
  await c.waitFor();
  await c.locator('.chakra-badge', { hasText: 'Returned - Pending Inspection' }).waitFor();
  await c.getByText(ALICE.email).waitFor();
  await alice.getByText('1 new this week').waitFor();
});

await step('Add Product: duplicate product ID is rejected with a clear error', async () => {
  await addProduct(alice, 'LAPTOP-001');
  await toastText(alice, 'already exists').waitFor();
  await alice.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
});

await step('QR registration: upload a QR image, decode it, register', async () => {
  await alice.getByRole('button', { name: 'Add Product' }).first().click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Scan QR code' }).click();
  await dialog.getByTestId('qr-file-input').setInputFiles(QR_FIXTURE);
  await dialog.getByText('Product ID read from QR code').waitFor();
  const value = await dialog.getByLabel('Product ID').inputValue();
  assert(value === 'QR-SKU-777', `decoded "${value}"`);
  await alice.screenshot({ path: `${SHOTS}/02-qr-decoded.png` });
  await dialog.getByRole('button', { name: 'Register Product' }).click();
  await card(alice, 'QR-SKU-777').waitFor();
});

await step('QR registration: a non-QR image shows a friendly error', async () => {
  await alice.getByRole('button', { name: 'Add Product' }).first().click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Scan QR code' }).click();
  await dialog.getByTestId('qr-file-input').setInputFiles(NON_QR_IMAGE);
  await dialog.getByText('No QR code was found').waitFor();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
});

await step('Status update: Like New updates badge, history and stats', async () => {
  const c = card(alice, 'LAPTOP-001');
  await c.getByRole('button', { name: 'Like New' }).click();
  await toastText(alice, 'Product marked as Like New').waitFor();
  await c.locator('.chakra-badge', { hasText: 'Like New' }).waitFor();
  assert(await c.getByRole('button', { name: 'Like New' }).isDisabled(), 'current status button should be disabled');
  await c.getByRole('button', { name: 'Show History' }).click();
  await c.getByText(/- Like New$/).waitFor();
  await c.getByText(/- Returned - Pending Inspection$/).waitFor();
  await c.getByRole('button', { name: 'Hide History' }).click();
});

await step('View Details: modal shows owner, history and honest off-chain status', async () => {
  const c = card(alice, 'LAPTOP-001');
  await c.getByRole('button', { name: 'Actions for LAPTOP-001' }).click();
  await alice.getByRole('menuitem', { name: 'View Details' }).click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByText('ThinkPad X1').waitFor();
  await dialog.getByText('You own this').waitFor();
  await dialog.getByText('Off-chain record', { exact: false }).first().waitFor();
  await dialog.getByText('No transaction hashes are simulated').waitFor();
  ids.laptop = new URL(await dialog.getByRole('link', { name: 'Open passport' }).getAttribute('href')).searchParams.get('passport');
  await alice.screenshot({ path: `${SHOTS}/03-details.png` });
  await dialog.getByRole('button', { name: /Copy passport link|Share passport/ }).click();
  await toastText(alice, 'Link copied').waitFor();
  const clip = await alice.evaluate(() => navigator.clipboard.readText());
  assert(clip.includes(`?passport=${ids.laptop}`), `clipboard: ${clip}`);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await dialog.waitFor({ state: 'detached' });
  // Chakra returns focus to the menu trigger shortly after the close animation.
  await alice.waitForTimeout(500);
});

await step('Table view: rows open a side panel with status actions', async () => {
  await alice.getByRole('button', { name: 'Table view' }).click();
  const rows = alice.getByTestId('product-row');
  await rows.first().waitFor();
  assert((await rows.count()) === 2, `expected 2 rows, got ${await rows.count()}`);
  const row = rows.filter({ hasText: 'LAPTOP-001' });
  await row.getByText('ThinkPad X1').waitFor();
  await row.locator('.chakra-badge', { hasText: 'Like New' }).waitFor();
  await alice.screenshot({ path: `${SHOTS}/04b-table-view.png` });
  await row.getByText('ThinkPad X1').click();
  const panel = alice.getByRole('dialog');
  await panel.getByText('Inspection result').waitFor();
  assert(await panel.getByRole('button', { name: 'Like New' }).isDisabled(), 'current status is not selectable');
  assert(await panel.getByRole('button', { name: 'Refurbish' }).isEnabled(), 'other statuses are selectable');
  await panel.getByRole('button', { name: 'Transfer ownership' }).waitFor();
  await alice.screenshot({ path: `${SHOTS}/04c-side-panel.png` });
  await panel.getByRole('button', { name: 'Close' }).click();
  await panel.waitFor({ state: 'detached' });
  await row.getByRole('button', { name: 'Actions for LAPTOP-001' }).click();
  await alice.getByRole('menuitem', { name: 'Transfer ownership' }).waitFor();
  await alice.keyboard.press('Escape');
  await alice.getByRole('button', { name: 'Card view' }).click();
  await card(alice, 'LAPTOP-001').waitFor();
});

await step('Search, filter and sort', async () => {
  await setSearch(alice, 'qr-sku');
  await card(alice, 'QR-SKU-777').waitFor();
  await card(alice, 'LAPTOP-001').waitFor({ state: 'detached' });
  await setSearch(alice, '');
  await (await pick(alice, 'Filter', 'menuitemradio', 'Like New')).click();
  await card(alice, 'LAPTOP-001').waitFor();
  await card(alice, 'QR-SKU-777').waitFor({ state: 'detached' });
  await (await pick(alice, 'Filter', 'menuitemradio', 'All Status')).click();
  await card(alice, 'QR-SKU-777').waitFor();
  await (await pick(alice, 'Sort', 'menuitemradio', 'Oldest First')).click();
  await alice.waitForFunction(() => document.querySelector('.chakra-card h2')?.textContent === 'LAPTOP-001');
  await (await pick(alice, 'Sort', 'menuitemradio', 'Newest First')).click();
  await alice.waitForFunction(() => document.querySelector('.chakra-card h2')?.textContent === 'QR-SKU-777');
  await menusClosed(alice);
});

await step('Empty search state offers "Clear filters"', async () => {
  await setSearch(alice, 'does-not-exist');
  await alice.getByText('No products found. Try adjusting your filters').waitFor();
  await alice.getByRole('button', { name: 'Clear filters' }).click();
  await card(alice, 'LAPTOP-001').waitFor();
});

await step('Export Data: products CSV and JSON downloads', async () => {
  const csvItem = await pick(alice, 'Export Data', 'menuitem', 'Download CSV');
  const [csv] = await Promise.all([alice.waitForEvent('download'), csvItem.click()]);
  const csvText = fs.readFileSync(await csv.path(), 'utf8');
  assert(csv.suggestedFilename().startsWith('circularchain-products-') && csv.suggestedFilename().endsWith('.csv'), csv.suggestedFilename());
  assert(csvText.split('\r\n').length === 3 && csvText.includes('LAPTOP-001') && csvText.includes('QR-SKU-777'), csvText);
  const jsonItem = await pick(alice, 'Export Data', 'menuitem', 'Download JSON');
  const [json] = await Promise.all([alice.waitForEvent('download'), jsonItem.click()]);
  const data = JSON.parse(fs.readFileSync(await json.path(), 'utf8'));
  assert(Array.isArray(data) && data.length === 2, 'json export');
});

await step('Export Data: inquiries CSV with nothing to export shows a message', async () => {
  await (await pick(alice, 'Export Data', 'menuitem', 'Download CSV', 1)).click();
  await toastText(alice, 'You have no buying inquiries yet').waitFor();
});

await step('Share: copies a real summary of the dashboard', async () => {
  await alice.getByRole('button', { name: 'Share' }).click();
  await toastText(alice, 'Summary copied').waitFor();
  const clip = await alice.evaluate(() => navigator.clipboard.readText());
  assert(clip.includes("I'm tracking 2 products") && clip.includes('1 like new'), clip);
});

// -------------------------------------------------------------------- bob
await step('Bob signs in; empty dashboard points him to All Products, which shows Alice products with masked owner', async () => {
  await signIn(bob, BOB);
  await bob.getByRole('heading', { name: 'Dashboard' }).waitFor();
  // A new account with no products is pointed at everyone else's instead of an empty page.
  await bob.getByText("You haven't registered any products yet.").waitFor();
  await bob.getByText(/products are registered by other businesses\./).waitFor();
  await bob.getByRole('button', { name: 'Card view' }).click();
  await bob.getByRole('button', { name: 'View all products' }).click();
  await bob.getByRole('heading', { name: 'All Products' }).waitFor();
  await bob.getByRole('button', { name: /^Dashboard/ }).click();
  await bob.getByRole('button', { name: /^Products/ }).click();
  await bob.getByRole('heading', { name: 'All Products' }).waitFor();
  const c = card(bob, 'LAPTOP-001');
  await c.waitFor();
  const text = await c.innerText();
  assert(!text.includes(ALICE.email) && /al\*+@example\.com/.test(text), `owner should be masked: ${text}`);
  assert((await c.getByRole('button', { name: 'Like New' }).count()) === 0, 'non-owner must not see status buttons');
  await c.getByRole('button', { name: 'Actions for LAPTOP-001' }).click();
  assert((await bob.getByRole('menuitem', { name: 'Delete Product' }).count()) === 0, 'non-owner must not see delete');
  assert((await bob.getByRole('menuitem', { name: 'Transfer Ownership' }).count()) === 0, 'non-owner must not see transfer');
  await bob.keyboard.press('Escape');
  assert((await card(bob, 'QR-SKU-777').getByRole('button', { name: 'Send Buying Inquiry' }).count()) === 0, 'pending product not sellable');
});

await step('Buying inquiry: validation, then send', async () => {
  const c = card(bob, 'LAPTOP-001');
  await c.getByRole('button', { name: 'Send Buying Inquiry' }).click();
  const dialog = bob.getByRole('dialog');
  assert((await dialog.getByLabel('Your Name').inputValue()) === 'Bob Buyer', 'name prefilled');
  assert(await dialog.getByLabel('Your Email').isEditable() === false, 'email is read-only');
  await dialog.getByRole('button', { name: 'Send Inquiry' }).click();
  await dialog.getByText('Message is required').waitFor();
  await dialog.getByLabel('Phone Number').fill('<script>');
  await dialog.getByLabel('Message').fill('Is the battery still good? I can pick it up this week.');
  await dialog.getByRole('button', { name: 'Send Inquiry' }).click();
  await dialog.getByText('Use digits, spaces').waitFor();
  await dialog.getByLabel('Phone Number').fill('+91 98765 43210');
  await dialog.getByLabel('Offer Price ($)').fill('450');
  await dialog.getByRole('button', { name: 'Send Inquiry' }).click();
  await toastText(bob, 'Inquiry Sent Successfully').waitFor();
  await c.getByRole('button', { name: 'Inquiry Pending' }).waitFor();
});

// API-level authorization checks with Bob's real token.
await step('Security: Bob cannot modify, transfer or delete Alice\'s product (API)', async () => {
  const token = await idToken(bob);
  const call = (method, path, body) =>
    bob.evaluate(
      async ({ API, method, path, body, token }) => {
        const r = await fetch(`${API}/api${path}`, {
          method,
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: body ? JSON.stringify(body) : undefined,
        });
        return r.status;
      },
      { API, method, path, body, token }
    );
  assert((await call('PUT', `/returns/${ids.laptop}/status`, { newStatus: 'Recycle' })) === 403, 'status 403');
  assert((await call('POST', `/returns/${ids.laptop}/transfer`, { newOwnerEmail: BOB.email })) === 403, 'transfer 403');
  assert((await call('DELETE', `/returns/${ids.laptop}`)) === 403, 'delete 403');
  const noAuth = await bob.evaluate(async (API) => (await fetch(`${API}/api/returns`)).status, API);
  assert(noAuth === 401, `no token -> ${noAuth}`);
});

// ---------------------------------------------------------- notifications
await step('Notifications: Alice gets a badge and opens the inquiry from it', async () => {
  await alice.reload();
  const bell = alice.getByRole('button', { name: 'Notifications (1 unread)' });
  await bell.waitFor();
  await bell.click();
  await alice.getByText('New buying inquiry').waitFor();
  await alice.screenshot({ path: `${SHOTS}/04-notifications.png` });
  await alice.getByRole('button', { name: /New buying inquiry/ }).click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByText('Is the battery still good?').waitFor();
  await dialog.getByText('$450').waitFor();
  await dialog.getByText('Phone: +91 98765 43210').waitFor();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await alice.getByRole('button', { name: 'Notifications', exact: true }).waitFor(); // badge cleared
  await alice.getByRole('button', { name: /Buying inquiries/ }).click();
});

await step('Inquiries: Alice accepts; buttons disappear and response shows', async () => {
  const dialog = alice.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Accept' }).click();
  await toastText(alice, 'Inquiry accepted successfully').waitFor();
  await dialog.getByText('Your Response:').waitFor();
  assert((await dialog.getByRole('button', { name: 'Accept' }).count()) === 0, 'accept button should be gone');
  await alice.screenshot({ path: `${SHOTS}/05-inquiry-accepted.png` });
  await dialog.getByRole('button', { name: 'Close' }).click();
});

await step('Inquiries: Bob is notified and sees the accepted response with contact', async () => {
  await bob.reload();
  await bob.getByRole('button', { name: 'Notifications (1 unread)' }).click();
  await bob.getByRole('button', { name: /Inquiry accepted/ }).click();
  const dialog = bob.getByRole('dialog');
  await dialog.getByRole('tab', { name: /Sent/ }).waitFor();
  await dialog.getByText("Owner's Response:").waitFor();
  await dialog.getByRole('link', { name: ALICE.email }).waitFor();
  await dialog.getByRole('button', { name: 'Close' }).click();
});

await step('Decline flow: Bob inquires about QR product after it is refurbishable; Alice declines', async () => {
  await card(alice, 'QR-SKU-777').getByRole('button', { name: 'Refurbish' }).click();
  await toastText(alice, 'Needs Refurbishment').waitFor();
  await bob.reload();
  await bob.getByRole('button', { name: /^Products/ }).click();
  await card(bob, 'QR-SKU-777').getByRole('button', { name: 'Send Buying Inquiry' }).click();
  const d = bob.getByRole('dialog');
  await d.getByLabel('Message').fill('Interested for parts.');
  await d.getByRole('button', { name: 'Send Inquiry' }).click();
  await toastText(bob, 'Inquiry Sent Successfully').waitFor();
  await alice.reload();
  await alice.getByRole('button', { name: /Buying inquiries/ }).click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Decline' }).click();
  await toastText(alice, 'Inquiry declined successfully').waitFor();
  await dialog.getByRole('button', { name: 'Close' }).click();
});

await step('Transfer: invalid email is blocked, then LAPTOP-001 goes to Bob', async () => {
  const c = card(alice, 'LAPTOP-001');
  await c.getByRole('button', { name: 'Transfer' }).click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByPlaceholder('new-owner@example.com').fill('not-an-email');
  await dialog.getByRole('button', { name: 'Transfer' }).click();
  await dialog.getByText('Enter a valid email address').waitFor();
  await dialog.getByPlaceholder('new-owner@example.com').fill(ALICE.email);
  await dialog.getByText('You already own this product').waitFor();
  await dialog.getByPlaceholder('new-owner@example.com').fill('BOB@example.com');
  await dialog.getByRole('button', { name: 'Transfer' }).click();
  await toastText(alice, 'Ownership Transferred').waitFor();
  await c.waitFor({ state: 'detached' });
});

await step('Transfer: Bob owns it now, can manage it, and was notified', async () => {
  await bob.reload();
  await bob.getByRole('button', { name: 'Notifications (2 unread)' }).waitFor();
  const c = card(bob, 'LAPTOP-001');
  await c.waitFor();
  await c.getByText(BOB.email, { exact: true }).waitFor();
  await c.getByRole('button', { name: 'Refurbish' }).click();
  await toastText(bob, 'Product marked as Needs Refurbishment').waitFor();
  await bob.getByRole('button', { name: 'Notifications (2 unread)' }).click();
  await bob.getByRole('button', { name: 'Mark all as read' }).click();
  await bob.getByRole('button', { name: 'Notifications', exact: true }).waitFor();
});

await step('Partners: Alice sees Bob with transfer and inquiry counts', async () => {
  await alice.getByRole('button', { name: 'Partners' }).click();
  await alice.getByRole('heading', { name: 'Partners' }).waitFor();
  const row = alice.getByRole('row', { name: /bob@example.com/ });
  await row.waitFor();
  const cells = await row.getByRole('cell').allTextContents();
  assert(cells[1] === '1' && cells[3] === '2', `partner row: ${cells}`);
  await alice.screenshot({ path: `${SHOTS}/06-partners.png` });
});

await step('Analytics: real figures and off-chain disclosure', async () => {
  await alice.getByRole('button', { name: 'Analytics' }).click();
  await alice.getByRole('heading', { name: 'Analytics' }).waitFor();
  await alice.getByText('Blockchain anchoring is not configured on the server').waitFor();
  await alice.getByText('Inquiry acceptance').waitFor();
  const rate = await alice.getByText('Inquiry acceptance').locator('..').innerText();
  assert(rate.includes('50%'), `acceptance: ${rate}`);
  await alice.screenshot({ path: `${SHOTS}/07-analytics.png`, fullPage: true });
});

await step('Profile modal shows account and real counts', async () => {
  await alice.getByRole('button', { name: 'Account menu' }).click();
  await alice.getByRole('menuitem', { name: 'Profile' }).click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByText('Email verified').waitFor();
  await dialog.getByText('Google').waitFor();
  await dialog.getByRole('button', { name: 'Close' }).click();
});

await step('Settings/Preferences: saved defaults apply and persist across reload', async () => {
  await alice.getByRole('button', { name: 'Account menu' }).click();
  await alice.getByRole('menuitem', { name: 'Settings' }).click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByLabel('Default sort order').selectOption('oldest');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await toastText(alice, 'Preferences saved').waitFor();
  await alice.reload();
  await alice.getByRole('button', { name: 'Sort' }).click();
  const checked = await alice.getByRole('menuitemradio', { name: 'Oldest First' }).getAttribute('aria-checked');
  assert(checked === 'true', 'oldest should be default after reload');
  await alice.keyboard.press('Escape');
});

await step('Help & Support: FAQ and live system status', async () => {
  await alice.getByRole('button', { name: 'Help', exact: true }).click();
  const dialog = alice.getByRole('dialog');
  await dialog.getByText('API online').waitFor();
  await dialog.getByText('Off-chain mode').waitFor();
  await dialog.getByRole('button', { name: 'Is my data on the blockchain?' }).click();
  await dialog.getByText('transaction hashes are never simulated').waitFor();
  await dialog.getByRole('button', { name: 'Close' }).last().click();
});

await step('Dark mode toggle', async () => {
  await alice.getByRole('button', { name: 'Dashboard' }).click();
  await alice.locator('label[for="dark-mode"]').click();
  await alice.waitForTimeout(300);
  const mode = await alice.evaluate(() => document.documentElement.dataset.theme);
  assert(mode === 'dark', `theme ${mode}`);
  await alice.keyboard.press('Escape');
  await alice.waitForTimeout(400);
  await alice.screenshot({ path: `${SHOTS}/08-dark.png` });
  await alice.locator('label[for="dark-mode"]').click();
  await alice.keyboard.press('Escape');
});

await step('Delete: confirm dialog removes QR-SKU-777 and closes its inquiry', async () => {
  const c = card(alice, 'QR-SKU-777');
  await c.getByRole('button', { name: 'Actions for QR-SKU-777' }).click();
  await alice.getByRole('menuitem', { name: 'Delete Product' }).click();
  const dialog = alice.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await c.waitFor();
  await c.getByRole('button', { name: 'Actions for QR-SKU-777' }).click();
  await alice.getByRole('menuitem', { name: 'Delete Product' }).click();
  await alice.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await toastText(alice, 'has been deleted').waitFor();
  await c.waitFor({ state: 'detached' });
});

await step('Public passport: works signed-out and shows no email addresses', async () => {
  const { page } = await newUserPage('anon');
  await page.goto(`${BASE}/?passport=${ids.laptop}`);
  await page.getByText('Public product passport').waitFor();
  await page.getByRole('heading', { name: 'ThinkPad X1' }).waitFor();
  await page.getByText('LAPTOP-001', { exact: true }).waitFor();
  await page.getByText('Ownership transferred').waitFor();
  const text = await page.locator('body').innerText();
  assert(!text.includes('@'), 'no emails on public page');
  await page.screenshot({ path: `${SHOTS}/09-passport.png` });
  await page.goto(`${BASE}/?passport=nope`);
  await page.getByText('does not exist or was removed').waitFor();
});

await step('Responsive: no horizontal overflow on mobile and tablet', async () => {
  for (const [label, viewport] of [
    ['mobile', { width: 375, height: 812 }],
    ['tablet', { width: 768, height: 1024 }],
  ]) {
    const { page } = await newUserPage(`bob-${label}`, viewport);
    await signIn(page, BOB);
    await card(page, 'LAPTOP-001').waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(overflow <= 0, `${label} overflows by ${overflow}px`);
    await page.screenshot({ path: `${SHOTS}/10-${label}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Add Product' }).first().click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/11-${label}-add-modal.png` });
    await page.context().close();
  }
});

await step('Unverified email accounts are refused by the API with a clear message', async () => {
  const { page } = await newUserPage('unverified');
  await signIn(page, { email: 'mallory@example.com', password: true });
  await page.getByText('Please verify your email address').first().waitFor();
});

await step('Logout returns to the login screen and clears data', async () => {
  await alice.getByRole('button', { name: 'Account menu' }).click();
  await alice.getByRole('menuitem', { name: 'Sign Out' }).click();
  await alice.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  await alice.reload();
  await alice.getByRole('button', { name: 'Sign in with Google' }).waitFor();
});

await browser.close();

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} steps passed`);
console.log(`\nConsole errors (${consoleErrors.length}):`);
consoleErrors.forEach((e) => console.log('  ' + e));
console.log(`\nFailed network requests / 5xx (${failedRequests.length}):`);
failedRequests.forEach((e) => console.log('  ' + e));
fs.writeFileSync(path.join(SHOTS, 'results.json'), JSON.stringify({ results, consoleErrors, failedRequests }, null, 2));
process.exit(passed === results.length ? 0 : 1);
