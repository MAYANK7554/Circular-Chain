// End-to-end tests for the CircularChain mobile app, run on its web build in a
// phone-sized browser. Run with ./e2e/run-mobile.sh, which starts the Firebase
// Auth emulator, the API and a static server for the build, and creates a fake
// camera video of a QR code (FAKE_CAMERA_Y4M) for the scanner.
import { chromium } from 'playwright';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');
const API = process.env.API || 'http://localhost:3001';
const AUTH_EMULATOR = 'http://127.0.0.1:9099';
const PROJECT = 'circular-chain-6769e';
const BUILD_DIR = process.env.MOBILE_BUILD || path.join(REPO, 'circularchain-mobile/dist-web-test');
const FAKE_CAMERA = process.env.FAKE_CAMERA_Y4M;
const SHOTS = process.env.E2E_SHOTS || path.join(HERE, 'screenshots');
const QR_PRODUCT = 'QR-SKU-777'; // what fixtures/qr-sku-777.png encodes
const JSQR = path.join(REPO, 'CircularChainFrontend/node_modules/jsqr/dist/jsQR.js');
fs.mkdirSync(SHOTS, { recursive: true });

const USER = { email: 'riya@example.com', password: 'riya-pass-123' };
const OTHER = { email: 'store@example.com', password: 'store-pass-123' };

// ---------------------------------------------------------------- harness
const results = [];
const consoleErrors = [];
let page;
let current = '';
const dialogs = []; // every alert/confirm the app showed
let nextDialogAnswer = 'accept';

async function step(name, fn) {
  current = name;
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false });
    await page.screenshot({ path: `${SHOTS}/MOBILE-FAIL-${results.length}.png` }).catch(() => {});
    console.log(`FAIL  ${name}\n      ${err.message.split('\n').slice(0, 3).join('\n      ')}`);
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
async function waitForDialog(re, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const hit = dialogs.find((d) => !d.seen && re.test(d.message));
    if (hit) {
      hit.seen = true;
      return hit;
    }
    await page.waitForTimeout(100);
  }
  throw new Error(`no dialog matching ${re}; saw: ${dialogs.map((d) => JSON.stringify(d.message)).join(', ') || 'none'}`);
}
const noNewDialogs = () => dialogs.forEach((d) => (d.seen = true));

// Static server for the exported web build (Expo Router writes one .html per route).
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const candidates = [url, `${url}.html`, path.join(url, 'index.html')].map((p) => path.join(BUILD_DIR, p));
  const file = candidates.find((p) => p.startsWith(BUILD_DIR) && fs.existsSync(p) && fs.statSync(p).isFile());
  const target = file || path.join(BUILD_DIR, 'index.html');
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon' }[
    path.extname(target)
  ];
  res.writeHead(200, type ? { 'Content-Type': type } : {});
  fs.createReadStream(target).pipe(res);
});
await new Promise((r) => server.listen(8081, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:8081';

// Emulator helpers: accounts, verification links, ID tokens.
async function emu(pathname, body) {
  const res = await fetch(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/${pathname}?key=test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}
async function verifyEmailLinks(email) {
  const { oobCodes } = await (await fetch(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT}/oobCodes`)).json();
  const links = oobCodes.filter((c) => c.email === email && c.requestType === 'VERIFY_EMAIL');
  for (const c of links) await fetch(c.oobLink);
  return links.length;
}
async function resetLinks(email) {
  const { oobCodes } = await (await fetch(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT}/oobCodes`)).json();
  return oobCodes.filter((c) => c.email === email && c.requestType === 'PASSWORD_RESET').length;
}
async function verifiedToken({ email, password }) {
  const { idToken } = await emu('accounts:signUp', { email, password, returnSecureToken: true });
  await emu('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken });
  await verifyEmailLinks(email);
  return (await emu('accounts:signInWithPassword', { email, password, returnSecureToken: true })).idToken;
}

// Another business already has a graded product in the registry.
const otherToken = await verifiedToken(OTHER);
const authed = (token) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });
const seeded = await (
  await fetch(`${API}/api/returns`, { method: 'POST', headers: authed(otherToken), body: JSON.stringify({ productID: 'STORE-TV-01' }) })
).json();
await fetch(`${API}/api/returns/${seeded.id}/status`, {
  method: 'PUT',
  headers: authed(otherToken),
  body: JSON.stringify({ newStatus: 'Like New' }),
});

// ---------------------------------------------------------------- browser
const browser = await chromium.launch({
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    ...(FAKE_CAMERA ? [`--use-file-for-fake-video-capture=${FAKE_CAMERA}`] : []),
  ],
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
});
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  permissions: ['camera'],
});
// The web QR decoder loads jsQR from a CDN; serve the same library locally.
await ctx.route('https://cdn.jsdelivr.net/npm/jsqr@1.2.0/dist/jsQR.min.js', (route) =>
  route.fulfill({ path: JSQR, contentType: 'text/javascript' })
);
page = await ctx.newPage();
page.on('dialog', async (d) => {
  dialogs.push({ type: d.type(), message: d.message() });
  if (nextDialogAnswer === 'dismiss' && d.type() === 'confirm') await d.dismiss();
  else await d.accept();
  nextDialogAnswer = 'accept';
});
page.on('console', (m) => {
  if (m.type() !== 'error' || /favicon|DevTools/.test(m.text())) return;
  // The browser logs Firebase's 400 response to a wrong password; that one is expected.
  if (current.startsWith('Sign in: wrong password') && /status of 400/.test(m.text())) return;
  // ...and the API's 409 when the same code is registered twice, which the test does on purpose.
  if (current.startsWith('Scanner: scanning the same code again') && /status of 409/.test(m.text())) return;
  consoleErrors.push(`(${current}) ${m.text()}`);
});
page.on('pageerror', (e) => consoleErrors.push(`(${current}) PAGEERROR ${e.message}`));

// Expo Router keeps earlier screens in the page (hidden), so only use what is on screen.
const input = (placeholder) => page.getByPlaceholder(placeholder, { exact: true }).filter({ visible: true });
const visibleText = (text, exact = false) => page.getByText(text, { exact }).filter({ visible: true });
const see = (text, options) => visibleText(text).first().waitFor(options);
const tap = (text) => visibleText(text, true).last().click();

// ---------------------------------------------------------------- tests
await step('Opens on the sign-in screen when signed out', async () => {
  await page.goto(BASE);
  await see('Welcome Back');
  await see('Sign in to continue');
  await page.screenshot({ path: `${SHOTS}/mobile-01-login.png` });
});

await step('Sign in: empty form is rejected', async () => {
  await tap('Sign In');
  await waitForDialog(/Please fill in all fields/);
});

await step('Forgot password: asks for the email, then sends a reset link', async () => {
  await tap('Forgot Password?');
  await waitForDialog(/enter your email/i);
  await input('Email').fill(OTHER.email);
  await tap('Forgot Password?');
  await waitForDialog(/reset link/i);
  assert((await resetLinks(OTHER.email)) === 1, 'the emulator should have one password-reset email');
});

await step('No dead buttons: Google sign-in is not offered without being set up', async () => {
  assert((await visibleText('Continue with Google').count()) === 0, '"Continue with Google" does nothing when tapped');
});

await step('Sign up: validation (mismatch, short password)', async () => {
  await tap('Sign Up');
  await see('Create Account');
  assert((await visibleText('Sign up with Google').count()) === 0, '"Sign up with Google" does nothing when tapped');
  await input('Full Name').fill('Riya Tester');
  await input('Email').fill(USER.email);
  await input('Password').fill('abc12');
  await input('Confirm Password').fill('abc123');
  await tap('Create Account');
  await waitForDialog(/Passwords do not match/);
  await input('Confirm Password').fill('abc12');
  await tap('Create Account');
  await waitForDialog(/at least 6 characters/);
});

await step('Sign up: creates the account, sends a verification email, returns to sign in', async () => {
  await input('Password').fill(USER.password);
  await input('Confirm Password').fill(USER.password);
  await tap('Create Account');
  await waitForDialog(/verification email/);
  // Unverified accounts cannot use the API, so the app must not sign them in.
  await see('Welcome Back', { timeout: 10000 });
  const { oobCodes } = await (await fetch(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT}/oobCodes`)).json();
  assert(oobCodes.some((c) => c.email === USER.email && c.requestType === 'VERIFY_EMAIL'), 'verification email was not sent');
});

await step('Sign in: wrong password shows an error and keeps what was typed', async () => {
  await input('Email').fill(USER.email);
  await input('Password').fill('wrong-password');
  await tap('Sign In');
  await waitForDialog(/Wrong email or password/);
  await see('Welcome Back');
  assert((await input('Email').inputValue()) === USER.email, 'the email field was cleared after a failed sign-in');
});

await step('Sign in before verifying: explains that the email must be verified', async () => {
  await input('Email').fill(USER.email);
  await input('Password').fill(USER.password);
  await tap('Sign In');
  await waitForDialog(/verify/i);
  await see('Welcome Back');
});

await step('Sign in after verifying: home shows real registry numbers', async () => {
  assert((await verifyEmailLinks(USER.email)) >= 1, 'no verification link to open');
  noNewDialogs();
  await input('Email').fill(USER.email);
  await input('Password').fill(USER.password);
  await tap('Sign In');
  await see('Total Products', { timeout: 15000 });
  await see('No recent products found.'); // "Recent Products" lists the user's own
  const text = await page.locator('body').innerText();
  assert(/1\s*\n\s*Total Products/.test(text), `expected 1 product in total:\n${text.slice(0, 400)}`);
  assert(/0\s*\n\s*My Products/.test(text), 'a new user should own no products');
  assert(/1\s*\n\s*Like New/.test(text), 'the other business graded its product Like New');
  assert(!text.includes(OTHER.email), "another business's email must be masked");
  await page.screenshot({ path: `${SHOTS}/mobile-02-home.png` });
});

await step('Scanner: "Scan Product to Begin" opens the camera and a scanned QR code can be registered', async () => {
  assert(FAKE_CAMERA, 'FAKE_CAMERA_Y4M is not set');
  await tap('Scan Product to Begin');
  await see('CircularChain Scanner');
  await see(USER.email);
  const detected = await waitForDialog(new RegExp(`QR Code Detected[\\s\\S]*${QR_PRODUCT}`), 20000);
  assert(detected.type === 'confirm', 'the scan should ask before registering');
  await waitForDialog(new RegExp(`${QR_PRODUCT} registered successfully`));
  await page.screenshot({ path: `${SHOTS}/mobile-03-scanned.png` });
});

await step('Registered product is saved as the user\'s own, from the mobile app', async () => {
  const token = (await emu('accounts:signInWithPassword', { ...USER, returnSecureToken: true })).idToken;
  const mine = await (await fetch(`${API}/api/returns?mine=true`, { headers: authed(token) })).json();
  assert(mine.length === 1 && mine[0].productID === QR_PRODUCT, `expected ${QR_PRODUCT}, got ${JSON.stringify(mine)}`);
  assert(mine[0].owner === USER.email && mine[0].source === 'mobile', `owner/source wrong: ${mine[0].owner} ${mine[0].source}`);
});

await step('Home reloads after registering and shows the new product', async () => {
  await see('Total Products', { timeout: 10000 });
  await see(QR_PRODUCT, { timeout: 10000 });
  const text = await page.locator('body').innerText();
  assert(/2\s*\n\s*Total Products/.test(text), 'Total Products should now be 2');
  assert(/1\s*\n\s*My Products/.test(text), 'My Products should now be 1');
});

await step('Tapping a product opens its details and history', async () => {
  await tap(QR_PRODUCT);
  await see('Activity History', { timeout: 15000 });
  const text = await page.locator('body').innerText();
  assert(!text.includes('This screen does not exist'), 'product card led to a missing screen');
  for (const expected of ['Returned - Pending Inspection', USER.email, 'mobile', 'Off-chain record']) {
    assert(text.includes(expected), `product screen is missing "${expected}":\n${text.slice(0, 600)}`);
  }
  await page.screenshot({ path: `${SHOTS}/mobile-05-product.png` });
  await page.getByLabel('Back').filter({ visible: true }).first().click();
  await see('Total Products', { timeout: 10000 });
});

await step('Scanner: scanning the same code again explains it already exists', async () => {
  noNewDialogs();
  await tap('Scanner');
  await waitForDialog(/QR Code Detected/, 20000);
  await waitForDialog(/Registration Failed[\s\S]*already/i);
});

await step('Scanner: View History shows the product timeline', async () => {
  noNewDialogs();
  nextDialogAnswer = 'dismiss'; // the next "QR Code Detected" prompt, if any
  await tap('View History');
  await see('Product History', { timeout: 20000 });
  await see('Activity History');
  const modal = await page.locator('body').innerText();
  assert(modal.includes(QR_PRODUCT) && modal.includes('Returned - Pending Inspection'), `history modal wrong:\n${modal.slice(0, 500)}`);
  await page.screenshot({ path: `${SHOTS}/mobile-04-history.png` });
  await tap('Close');
  // With the camera still on the code, closing must not reopen the history.
  await page.waitForTimeout(2000);
  assert((await visibleText('Activity History').count()) === 0, 'history reopened right after closing it');
  await see('Scan Again');
});

await step('Sign out: asks first, then returns to sign in', async () => {
  noNewDialogs();
  await tap('Home'); // the sign-out button is in the Home header
  await see('Total Products');
  await page.getByLabel('Sign out').filter({ visible: true }).first().click();
  await waitForDialog(/sign out of CircularChain/);
  await see('Welcome Back', { timeout: 10000 });
});

await step('No page errors while using the app', async () => {
  assert(consoleErrors.length === 0, consoleErrors.slice(0, 5).join('\n'));
});

await browser.close();
server.close();
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} steps passed`);
process.exit(passed === results.length ? 0 : 1);
