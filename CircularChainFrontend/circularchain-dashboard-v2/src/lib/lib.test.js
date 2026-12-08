import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats, filterAndSort, inquiryStats, registrationsPerDay, scopeProducts, chainStats } from './products.js';
import { toCSV, PRODUCT_COLUMNS } from './exporters.js';
import { formatMoney, getStatusColor, passportUrl, sameEmail, timeAgo } from './format.js';
import { DEFAULT_PREFS, loadPrefs, savePrefs } from './prefs.js';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-08T12:00:00Z');
const iso = (msAgo) => new Date(NOW - msAgo).toISOString();

const products = [
  { id: '1', productID: 'A-1', owner: 'me@x.com', currentStatus: 'Like New', createdAt: iso(1 * DAY), name: 'Phone' },
  { id: '2', productID: 'B-2', owner: 'me@x.com', currentStatus: 'Recycle', createdAt: iso(2 * DAY) },
  { id: '3', productID: 'C-3', owner: 'ot***@x.com', currentStatus: 'Needs Refurbishment', createdAt: iso(9 * DAY) },
  { id: '4', productID: 'D-4', owner: 'ME@x.com', currentStatus: 'Returned - Pending Inspection', createdAt: iso(10 * DAY) },
];

test('scopeProducts: dashboard shows own products (case-insensitive), products shows all', () => {
  assert.deepEqual(scopeProducts(products, 'dashboard', 'me@x.com').map((p) => p.id), ['1', '2', '4']);
  assert.equal(scopeProducts(products, 'products', 'me@x.com').length, 4);
});

test('filterAndSort: filter, search (id, name, owner), sort and no mutation', () => {
  const copy = [...products];
  assert.deepEqual(filterAndSort(products, { filterStatus: 'refurbishment' }).map((p) => p.id), ['3']);
  assert.deepEqual(filterAndSort(products, { filterStatus: 'pending inspection' }).map((p) => p.id), ['4']);
  assert.deepEqual(filterAndSort(products, { searchQuery: 'phone' }).map((p) => p.id), ['1']);
  assert.deepEqual(filterAndSort(products, { searchQuery: '  b-2 ' }).map((p) => p.id), ['2']);
  assert.deepEqual(filterAndSort(products, { sortBy: 'oldest' }).map((p) => p.id), ['4', '3', '2', '1']);
  assert.deepEqual(filterAndSort(products, { sortBy: 'newest' }).map((p) => p.id), ['1', '2', '3', '4']);
  assert.equal(filterAndSort([{ id: 'x' }, ...products], { sortBy: 'status' }).length, 5, 'missing status does not crash');
  assert.deepEqual(products, copy);
});

test('computeStats: real counts and week-over-week growth (no randomness)', () => {
  const s = computeStats(products, NOW);
  assert.equal(s.totalProducts, 4);
  assert.equal(s.likeNew, 1);
  assert.equal(s.refurbished, 1);
  assert.equal(s.recycled, 1);
  assert.equal(s.pending, 1);
  assert.equal(s.thisWeek, 2);
  assert.equal(s.lastWeek, 2);
  assert.equal(s.weeklyGrowth, 0);
  assert.deepEqual(computeStats(products, NOW), s, 'deterministic');
  assert.equal(computeStats([products[0]], NOW).weeklyGrowth, null, 'not computable without last-week data');
  assert.equal(computeStats([], NOW).totalProducts, 0);
});

test('registrationsPerDay buckets by local day', () => {
  const days = registrationsPerDay(products, 14, new Date(NOW));
  assert.equal(days.length, 14);
  assert.equal(days.reduce((n, d) => n + d.count, 0), 4);
});

test('inquiryStats and chainStats', () => {
  const inquiries = [
    { productOwner: 'me@x.com', buyerEmail: 'b@x.com', status: 'accepted' },
    { productOwner: 'me@x.com', buyerEmail: 'c@x.com', status: 'declined' },
    { productOwner: 'me@x.com', buyerEmail: 'd@x.com', status: 'pending' },
    { productOwner: 'o@x.com', buyerEmail: 'me@x.com', status: 'accepted' },
  ];
  const s = inquiryStats(inquiries, 'me@x.com');
  assert.equal(s.received, 3);
  assert.equal(s.sent, 1);
  assert.equal(s.pendingReceived, 1);
  assert.equal(s.acceptanceRate, 50);
  assert.equal(inquiryStats([], 'me@x.com').acceptanceRate, null);
  const c = chainStats([{ chain: { status: 'confirmed' } }, { chain: { status: 'disabled' } }, {}]);
  assert.deepEqual(c, { confirmed: 1, pending: 0, failed: 0, offChain: 2 });
});

test('toCSV escapes quotes, commas, newlines and formula injection', () => {
  const csv = toCSV(
    [{ productID: '=HYPERLINK("x")', name: 'a, "b"\nc', currentStatus: 'Like New', history: [] }],
    PRODUCT_COLUMNS
  );
  const [header, row] = csv.split('\r\n');
  assert.match(header, /^Product ID,Name,Status/);
  assert.ok(row.startsWith(`"'=HYPERLINK(""x"")"`));
  assert.ok(row.includes('"a, ""b""\nc"'));
});

test('format helpers', () => {
  assert.equal(getStatusColor('Like New'), 'green');
  assert.equal(getStatusColor('Needs Refurbishment'), 'yellow');
  assert.equal(getStatusColor(undefined), 'gray');
  assert.equal(formatMoney(null), null);
  assert.equal(formatMoney(0), '$0');
  assert.ok(sameEmail('A@x.com', 'a@X.com'));
  assert.ok(!sameEmail(null, 'a@x.com'));
  assert.equal(timeAgo(iso(30_000), NOW), 'just now');
  assert.equal(timeAgo(iso(3 * 3_600_000), NOW), '3h ago');
  assert.equal(passportUrl('a b', 'https://app.example'), 'https://app.example/?passport=a%20b');
});

test('prefs load defaults, merge saved values and survive bad storage', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.deepEqual(loadPrefs('u1', storage), DEFAULT_PREFS);
  savePrefs('u1', { ...DEFAULT_PREFS, defaultSort: 'oldest' }, storage);
  assert.equal(loadPrefs('u1', storage).defaultSort, 'oldest');
  assert.equal(loadPrefs('u2', storage).defaultSort, 'newest', 'per user');
  store.set('circularchain:prefs:u3', '{not json');
  assert.deepEqual(loadPrefs('u3', storage), DEFAULT_PREFS);
  const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.deepEqual(loadPrefs('u4', throwing), DEFAULT_PREFS);
  assert.equal(savePrefs('u4', DEFAULT_PREFS, throwing), false);
});
