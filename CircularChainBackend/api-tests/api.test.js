'use strict';

const { test, describe, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { makeApp } = require('./helpers');
const { createFilePersistence } = require('../src/store/persistence');

const ALICE = 'alice@example.com';
const BOB = 'bob@example.com';
const CAROL = 'carol@example.com';

describe('health, CORS and routing', () => {
  let ctx;
  before(async () => {
    ctx = await makeApp();
  });

  test('GET /api/health works without auth and reports storage + chain mode', async () => {
    const res = await ctx.request().get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.storage.kind, 'memory');
    assert.equal(res.body.blockchain.enabled, false);
    assert.equal(res.body.blockchain.mode, 'off-chain');
  });

  test('GET /health alias and /api/config', async () => {
    assert.equal((await ctx.request().get('/health')).status, 200);
    const cfg = await ctx.request().get('/api/config');
    assert.equal(cfg.status, 200);
    assert.equal(cfg.body.blockchain.enabled, false);
  });

  test('allowed origin gets CORS headers, unknown origin is rejected', async () => {
    const ok = await ctx.request().get('/api/health').set('Origin', 'https://circular-chain-tau.vercel.app');
    assert.equal(ok.headers['access-control-allow-origin'], 'https://circular-chain-tau.vercel.app');
    const bad = await ctx.request().get('/api/health').set('Origin', 'https://evil.example');
    assert.equal(bad.status, 403);
    assert.equal(bad.headers['access-control-allow-origin'], undefined);
  });

  test('preflight for allowed origin succeeds', async () => {
    const res = await ctx
      .request()
      .options('/api/returns')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'DELETE')
      .set('Access-Control-Request-Headers', 'authorization,content-type');
    assert.equal(res.status, 204);
    assert.match(res.headers['access-control-allow-methods'], /DELETE/);
  });

  test('unknown routes return JSON 404', async () => {
    const res = await ctx.request().get('/nope');
    assert.equal(res.status, 404);
    assert.match(res.body.error, /not found/);
  });

  test('security headers are set', async () => {
    const res = await ctx.request().get('/api/health');
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
  });
});

describe('authentication', () => {
  let ctx;
  before(async () => {
    ctx = await makeApp();
  });

  test('no token -> 401', async () => {
    const res = await ctx.request().get('/api/returns');
    assert.equal(res.status, 401);
  });

  test('invalid token -> 401', async () => {
    const res = await ctx.request().get('/api/returns').set('Authorization', 'Bearer garbage');
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Invalid session');
  });

  test('expired token -> 401 with a clear message', async () => {
    const res = await ctx.request().get('/api/returns').set('Authorization', 'Bearer expired');
    assert.equal(res.status, 401);
    assert.match(res.body.error, /expired/);
  });

  test('unverified email -> 403', async () => {
    const res = await ctx.request().get('/api/returns').set('Authorization', `Bearer unverified:${ALICE}`);
    assert.equal(res.status, 403);
  });

  test('GET /api/me returns the verified identity', async () => {
    const res = await ctx.as(ALICE).get('/api/me');
    assert.equal(res.status, 200);
    assert.equal(res.body.email, ALICE);
  });

  test('public passport endpoint needs no token', async () => {
    const res = await ctx.request().get('/api/public/passports/does-not-exist');
    assert.equal(res.status, 404);
  });
});

describe('products', () => {
  let ctx;
  let product;
  before(async () => {
    ctx = await makeApp();
  });

  test('create: owner comes from the token, not the body; no fake tx hash', async () => {
    const res = await ctx.as(ALICE).post('/api/returns', { productID: 'SKU-001', scannedBy: 'mallory@evil.com' });
    assert.equal(res.status, 201);
    product = res.body;
    assert.equal(product.owner, ALICE);
    assert.equal(product.scannedBy, ALICE);
    assert.equal(product.currentStatus, 'Returned - Pending Inspection');
    assert.equal(product.history.length, 1);
    assert.equal(product.chain.status, 'disabled');
    assert.equal(product.txHash, undefined);
    assert.ok(!JSON.stringify(product).includes('simulated'));
    assert.equal(product.participants, undefined, 'internal fields are not exposed');
  });

  test('create: validation errors', async () => {
    const a = ctx.as(ALICE);
    assert.equal((await a.post('/api/returns', {})).status, 400);
    assert.equal((await a.post('/api/returns', { productID: '   ' })).status, 400);
    assert.equal((await a.post('/api/returns', { productID: 'x'.repeat(101) })).status, 400);
    assert.equal((await a.post('/api/returns', { productID: 'bad\nid' })).status, 400);
    assert.equal((await a.post('/api/returns', { productID: 123 })).status, 400);
    assert.equal((await a.post('/api/returns', { productID: 'OK', source: 'hacker' })).status, 400);
    const raw = await ctx
      .request()
      .post('/api/returns')
      .set('Authorization', `Bearer ok:${ALICE}`)
      .set('Content-Type', 'application/json')
      .send('{"productID":');
    assert.equal(raw.status, 400);
    assert.match(raw.body.error, /not valid JSON/);
  });

  test('create: duplicate productID -> 409', async () => {
    const res = await ctx.as(BOB).post('/api/returns', { productID: 'SKU-001' });
    assert.equal(res.status, 409);
  });

  test('create: concurrent duplicates only create one product', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => ctx.as(BOB).post('/api/returns', { productID: 'RACE-1' }))
    );
    assert.equal(results.filter((r) => r.status === 201).length, 1);
    assert.equal(results.filter((r) => r.status === 409).length, 4);
  });

  test('list: owners see full data, others see masked emails', async () => {
    const mine = (await ctx.as(ALICE).get('/api/returns')).body.find((p) => p.id === product.id);
    assert.equal(mine.owner, ALICE);
    const theirs = (await ctx.as(BOB).get('/api/returns')).body.find((p) => p.id === product.id);
    assert.notEqual(theirs.owner, ALICE);
    assert.match(theirs.owner, /^al\*+@example\.com$/);
    assert.ok(!JSON.stringify(theirs).includes(ALICE));
  });

  test('list: filter by productID and mine=true', async () => {
    const byId = await ctx.as(BOB).get('/api/returns?productID=SKU-001');
    assert.equal(byId.body.length, 1);
    const mine = await ctx.as(BOB).get('/api/returns?mine=true');
    assert.ok(mine.body.every((p) => p.owner === BOB));
  });

  test('get by id and 404', async () => {
    assert.equal((await ctx.as(ALICE).get(`/api/returns/${product.id}`)).status, 200);
    assert.equal((await ctx.as(ALICE).get('/api/returns/missing')).status, 404);
  });

  test('status: only owner, only valid statuses', async () => {
    assert.equal((await ctx.as(BOB).put(`/api/returns/${product.id}/status`, { newStatus: 'Recycle' })).status, 403);
    assert.equal((await ctx.as(ALICE).put(`/api/returns/${product.id}/status`, { newStatus: 'Stolen' })).status, 400);
    assert.equal((await ctx.as(ALICE).put(`/api/returns/${product.id}/status`, {})).status, 400);
    assert.equal((await ctx.as(ALICE).put('/api/returns/missing/status', { newStatus: 'Like New' })).status, 404);
    const ok = await ctx.as(ALICE).put(`/api/returns/${product.id}/status`, { newStatus: 'Like New' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.currentStatus, 'Like New');
    assert.equal(ok.body.history.at(-1).actor, ALICE);
    const same = await ctx.as(ALICE).put(`/api/returns/${product.id}/status`, { newStatus: 'Like New' });
    assert.equal(same.status, 409);
  });

  test('transfer: only owner, valid email, not self', async () => {
    const url = `/api/returns/${product.id}/transfer`;
    assert.equal((await ctx.as(BOB).post(url, { newOwnerEmail: BOB })).status, 403);
    assert.equal((await ctx.as(ALICE).post(url, { newOwnerEmail: 'not-an-email' })).status, 400);
    assert.equal((await ctx.as(ALICE).post(url, { newOwnerEmail: ALICE.toUpperCase() })).status, 400);
    assert.equal((await ctx.as(ALICE).post(url, {})).status, 400);
  });

  test('delete: non-owner forbidden', async () => {
    assert.equal((await ctx.as(BOB).del(`/api/returns/${product.id}`)).status, 403);
    assert.equal((await ctx.as(BOB).del('/api/returns/missing')).status, 404);
  });

  test('public passport: no emails at all', async () => {
    const res = await ctx.request().get(`/api/public/passports/${product.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.productID, 'SKU-001');
    assert.ok(!JSON.stringify(res.body).includes('@'));
  });
});

describe('ownership transfer, inquiries, notifications and partners', () => {
  let ctx;
  let product;
  let inquiry;
  before(async () => {
    ctx = await makeApp();
    product = (await ctx.as(ALICE).post('/api/returns', { productID: 'PHONE-42', name: 'Phone' })).body;
  });

  const inquiryBody = (overrides = {}) => ({
    productId: product.id,
    buyerName: 'Bob',
    message: 'I would like to buy this.',
    offerPrice: '120.50',
    urgency: 'high',
    ...overrides,
  });

  test('cannot inquire while product is pending inspection', async () => {
    const res = await ctx.as(BOB).post('/api/buying-inquiries', inquiryBody());
    assert.equal(res.status, 409);
  });

  test('owner cannot inquire about own product', async () => {
    await ctx.as(ALICE).put(`/api/returns/${product.id}/status`, { newStatus: 'Like New' });
    const res = await ctx.as(ALICE).post('/api/buying-inquiries', inquiryBody());
    assert.equal(res.status, 400);
  });

  test('inquiry validation', async () => {
    const b = ctx.as(BOB);
    assert.equal((await b.post('/api/buying-inquiries', inquiryBody({ message: '' }))).status, 400);
    assert.equal((await b.post('/api/buying-inquiries', inquiryBody({ buyerName: '' }))).status, 400);
    assert.equal((await b.post('/api/buying-inquiries', inquiryBody({ offerPrice: -5 }))).status, 400);
    assert.equal((await b.post('/api/buying-inquiries', inquiryBody({ offerPrice: 'abc' }))).status, 400);
    assert.equal((await b.post('/api/buying-inquiries', inquiryBody({ urgency: 'now!!' }))).status, 400);
    assert.equal((await b.post('/api/buying-inquiries', inquiryBody({ buyerPhone: '<script>' }))).status, 400);
    assert.equal((await b.post('/api/buying-inquiries', inquiryBody({ productId: 'missing' }))).status, 404);
  });

  test('create inquiry: buyer and owner come from the server, not the body', async () => {
    const res = await ctx.as(BOB).post(
      '/api/buying-inquiries',
      // Surrounding spaces in the id are trimmed like every other field.
      inquiryBody({ productId: ` ${product.id} `, buyerEmail: 'spoof@x.com', productOwner: 'spoof@x.com' })
    );
    assert.equal(res.status, 201);
    inquiry = res.body;
    assert.equal(inquiry.productId, product.id);
    assert.equal(inquiry.buyerEmail, BOB);
    assert.equal(inquiry.productOwner, ALICE);
    assert.equal(inquiry.offerPrice, 120.5);
    assert.equal(inquiry.status, 'pending');
    assert.equal(inquiry.productDetails.productID, 'PHONE-42');
  });

  test('duplicate pending inquiry -> 409', async () => {
    const res = await ctx.as(BOB).post('/api/buying-inquiries', inquiryBody());
    assert.equal(res.status, 409);
  });

  test('inquiries are only visible to buyer and owner (email query param is ignored)', async () => {
    assert.equal((await ctx.as(ALICE).get('/api/buying-inquiries')).body.length, 1);
    assert.equal((await ctx.as(BOB).get('/api/buying-inquiries')).body.length, 1);
    assert.equal((await ctx.as(CAROL).get(`/api/buying-inquiries?email=${ALICE}`)).body.length, 0);
  });

  test('owner is notified', async () => {
    const list = (await ctx.as(ALICE).get('/api/notifications')).body;
    assert.equal(list.length, 1);
    assert.equal(list[0].type, 'inquiry_received');
    assert.equal(list[0].read, false);
    assert.equal(list[0].recipient, undefined);
  });

  test('only the owner can respond; responses are validated', async () => {
    const url = `/api/buying-inquiries/${inquiry.id}`;
    assert.equal((await ctx.as(CAROL).put(url, { status: 'accepted' })).status, 404);
    assert.equal((await ctx.as(BOB).put(url, { status: 'accepted' })).status, 403);
    assert.equal((await ctx.as(ALICE).put(url, { status: 'maybe' })).status, 400);
    const ok = await ctx.as(ALICE).put(url, { status: 'accepted' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.status, 'accepted');
    assert.match(ok.body.response, /accepted/);
    assert.ok(ok.body.respondedAt);
    assert.equal((await ctx.as(ALICE).put(url, { status: 'declined' })).status, 409);
  });

  test('buyer is notified of the response; mark read works and is scoped', async () => {
    const list = (await ctx.as(BOB).get('/api/notifications')).body;
    assert.equal(list[0].type, 'inquiry_accepted');
    assert.equal((await ctx.as(ALICE).post(`/api/notifications/${list[0].id}/read`)).status, 404);
    assert.equal((await ctx.as(BOB).post(`/api/notifications/${list[0].id}/read`)).status, 200);
    assert.equal((await ctx.as(BOB).get('/api/notifications')).body[0].read, true);
    const all = await ctx.as(ALICE).post('/api/notifications/read-all');
    assert.equal(all.body.updated, 1);
  });

  test('transfer moves ownership, closes pending inquiries and notifies', async () => {
    const carolInquiry = await ctx.as(CAROL).post('/api/buying-inquiries', inquiryBody({ buyerName: 'Carol' }));
    assert.equal(carolInquiry.status, 201);

    const res = await ctx.as(ALICE).post(`/api/returns/${product.id}/transfer`, { newOwnerEmail: 'BOB@example.com ' });
    assert.equal(res.status, 200);
    assert.equal(res.body.owner, BOB);
    assert.equal(res.body.currentStatus, 'Like New', 'condition is preserved on transfer');
    assert.equal(res.body.history.at(-1).type, 'transfer');

    const carolView = (await ctx.as(CAROL).get('/api/buying-inquiries')).body[0];
    assert.equal(carolView.status, 'declined');
    assert.match(carolView.response, /transferred/);

    const bobNotes = (await ctx.as(BOB).get('/api/notifications')).body;
    assert.ok(bobNotes.some((n) => n.type === 'product_received'));
  });

  test('previous owner loses control but keeps full history', async () => {
    assert.equal((await ctx.as(ALICE).put(`/api/returns/${product.id}/status`, { newStatus: 'Recycle' })).status, 403);
    assert.equal((await ctx.as(ALICE).post(`/api/returns/${product.id}/transfer`, { newOwnerEmail: ALICE })).status, 403);
    assert.equal((await ctx.as(ALICE).del(`/api/returns/${product.id}`)).status, 403);
    const view = (await ctx.as(ALICE).get(`/api/returns/${product.id}`)).body;
    assert.equal(view.owner, BOB);
    assert.equal(view.history.at(-1).to, BOB);
    const carolSees = (await ctx.as(CAROL).get(`/api/returns/${product.id}`)).body;
    assert.equal(carolSees.history.at(-1).status, 'Ownership transferred');
    assert.ok(!JSON.stringify(carolSees).includes(BOB));
  });

  test('new owner can manage the product', async () => {
    const res = await ctx.as(BOB).put(`/api/returns/${product.id}/status`, { newStatus: 'Needs Refurbishment' });
    assert.equal(res.status, 200);
  });

  test('partners are derived from real transfers and inquiries', async () => {
    const partners = (await ctx.as(ALICE).get('/api/partners')).body;
    const bob = partners.find((p) => p.email === BOB);
    assert.equal(bob.productsSent, 1);
    assert.equal(bob.inquiriesReceived, 1);
    assert.equal(bob.acceptedDeals, 1);
    const carol = partners.find((p) => p.email === CAROL);
    assert.equal(carol.inquiriesReceived, 1);
    assert.equal((await ctx.as('nobody@example.com').get('/api/partners')).body.length, 0);
  });

  test('deleting a product closes its pending inquiries', async () => {
    const p = (await ctx.as(BOB).post('/api/returns', { productID: 'DEL-1' })).body;
    await ctx.as(BOB).put(`/api/returns/${p.id}/status`, { newStatus: 'Like New' });
    const inq = (await ctx.as(CAROL).post('/api/buying-inquiries', inquiryBody({ productId: p.id }))).body;
    const del = await ctx.as(BOB).del(`/api/returns/${p.id}`);
    assert.equal(del.status, 200);
    assert.equal((await ctx.as(BOB).get(`/api/returns/${p.id}`)).status, 404);
    const closed = (await ctx.as(CAROL).get('/api/buying-inquiries')).body.find((i) => i.id === inq.id);
    assert.equal(closed.status, 'declined');
  });
});

describe('rate limiting', () => {
  test('write limit returns 429', async () => {
    const ctx = await makeApp({ env: { RATE_LIMIT_WRITE_MAX: '3' } });
    const statuses = [];
    for (let i = 0; i < 5; i++) {
      statuses.push((await ctx.as(ALICE).post('/api/returns', { productID: `RL-${i}` })).status);
    }
    assert.deepEqual(statuses, [201, 201, 201, 429, 429]);
    // Reads are not affected by the write limit.
    assert.equal((await ctx.as(ALICE).get('/api/returns')).status, 200);
  });
});

describe('persistence', () => {
  test('file storage survives a restart', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cc-')), 'db.json');
    const first = await makeApp({ persistence: createFilePersistence(file) });
    const created = (await first.as(ALICE).post('/api/returns', { productID: 'PERSIST-1' })).body;
    await first.as(ALICE).put(`/api/returns/${created.id}/status`, { newStatus: 'Recycle' });

    const second = await makeApp({ persistence: createFilePersistence(file) });
    const list = (await second.as(ALICE).get('/api/returns')).body;
    assert.equal(list.length, 1);
    assert.equal(list[0].currentStatus, 'Recycle');
    assert.equal(list[0].history.length, 2);
  });

  test('a failed write does not change the in-memory state', async () => {
    const failing = {
      kind: 'failing',
      durable: true,
      load: async () => ({ products: [], inquiries: [], notifications: [] }),
      put: async () => {
        throw new Error('disk full');
      },
      remove: async () => {},
    };
    const ctx = await makeApp({ persistence: failing });
    const res = await ctx.as(ALICE).post('/api/returns', { productID: 'FAIL-1' });
    assert.equal(res.status, 500);
    assert.equal(res.body.error, 'Internal server error');
    assert.equal((await ctx.as(ALICE).get('/api/returns')).body.length, 0);
  });

  test('production refuses to start with non-durable storage', async () => {
    const { loadConfig } = require('../src/config');
    const { bootstrap } = require('../src/bootstrap');
    const config = loadConfig({ NODE_ENV: 'production', STORAGE: 'memory' });
    await assert.rejects(bootstrap(config, { verifyIdToken: async () => ({}) }), /Refusing to start in production/);
  });
});

describe('blockchain orchestration (fake chain client)', () => {
  function fakeChain({ failMint = false } = {}) {
    let token = 0;
    const calls = [];
    return {
      calls,
      enabled: true,
      info: () => ({ enabled: true, mode: 'on-chain', network: 'TestNet', contractAddress: '0xabc', explorerUrl: 'x' }),
      async mint(productID) {
        calls.push(['mint', productID]);
        if (failMint) throw new Error('insufficient funds');
        return { txHash: `0x${'1'.repeat(64)}`, tokenId: String(token++), blockNumber: 7, network: 'TestNet' };
      },
      async updateStatus(tokenId, status) {
        calls.push(['status', tokenId, status]);
        return { txHash: `0x${'2'.repeat(64)}` };
      },
      async transferCustody(tokenId, email) {
        calls.push(['transfer', tokenId, email]);
        return { txHash: `0x${'3'.repeat(64)}` };
      },
    };
  }

  test('mint, status and transfer are anchored with real-looking receipts from the client', async () => {
    const chain = fakeChain();
    const ctx = await makeApp({ chain });
    const p = (await ctx.as(ALICE).post('/api/returns', { productID: 'CHAIN-1' })).body;
    assert.equal(p.chain.status, 'pending');
    await ctx.service.chainIdle();
    await ctx.as(ALICE).put(`/api/returns/${p.id}/status`, { newStatus: 'Like New' });
    await ctx.as(ALICE).post(`/api/returns/${p.id}/transfer`, { newOwnerEmail: BOB });
    await ctx.service.chainIdle();

    const view = (await ctx.as(BOB).get(`/api/returns/${p.id}`)).body;
    assert.equal(view.chain.status, 'confirmed');
    assert.equal(view.chain.tokenId, '0');
    assert.equal(view.history[0].chain.status, 'confirmed');
    assert.equal(view.history[1].chain.txHash, `0x${'2'.repeat(64)}`);
    assert.equal(view.history[2].chain.txHash, `0x${'3'.repeat(64)}`);
    assert.deepEqual(
      chain.calls.map((c) => c[0]),
      ['mint', 'status', 'transfer']
    );
  });

  test('mint failures are recorded honestly and can be retried by the owner', async () => {
    const chain = fakeChain({ failMint: true });
    const ctx = await makeApp({ chain });
    const p = (await ctx.as(ALICE).post('/api/returns', { productID: 'CHAIN-2' })).body;
    await ctx.service.chainIdle();
    let view = (await ctx.as(ALICE).get(`/api/returns/${p.id}`)).body;
    assert.equal(view.chain.status, 'failed');
    assert.match(view.chain.error, /insufficient funds/);
    assert.equal(view.chain.txHash, undefined);

    // Status changes are skipped (not faked) while the passport is not on-chain.
    await ctx.as(ALICE).put(`/api/returns/${p.id}/status`, { newStatus: 'Recycle' });
    await ctx.service.chainIdle();
    view = (await ctx.as(ALICE).get(`/api/returns/${p.id}`)).body;
    assert.equal(view.history[1].chain.status, 'skipped');

    assert.equal((await ctx.as(BOB).post(`/api/returns/${p.id}/anchor`)).status, 403);
    const retry = await ctx.as(ALICE).post(`/api/returns/${p.id}/anchor`);
    assert.equal(retry.status, 202);
    assert.equal(retry.body.chain.status, 'pending');
  });

  test('anchor endpoint reports when chain is disabled', async () => {
    const ctx = await makeApp();
    const p = (await ctx.as(ALICE).post('/api/returns', { productID: 'NOCHAIN' })).body;
    const res = await ctx.as(ALICE).post(`/api/returns/${p.id}/anchor`);
    assert.equal(res.status, 409);
  });
});

describe('real firebase-admin wiring', () => {
  test('the production verifier initialises and rejects malformed tokens without network access', async () => {
    const { createFirebaseVerifier } = require('../src/auth');
    const verify = createFirebaseVerifier({ projectId: 'circular-chain-6769e' });
    await assert.rejects(verify('not-a-jwt'), (err) => String(err.code).startsWith('auth/'));
  });
});

describe('Firebase credentials from separate variables', () => {
  const { loadConfig } = require('../src/config');
  const crypto = require('crypto');
  const pem = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
  const asPasted = `"${pem.replace(/\n/g, '\\n')}"`; // as copied from the JSON file: quoted, literal \n

  test('FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY build a service account and select Firestore', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      FIREBASE_PROJECT_ID: 'circular-chain-6769e',
      FIREBASE_CLIENT_EMAIL: 'svc@circular-chain-6769e.iam.gserviceaccount.com',
      FIREBASE_PRIVATE_KEY: asPasted,
    });
    assert.equal(config.firebase.serviceAccountError, null);
    assert.equal(config.storage, 'firestore');
    assert.equal(config.firebase.serviceAccount.private_key, pem);
    const { cert } = require('firebase-admin/app');
    assert.doesNotThrow(() => cert(config.firebase.serviceAccount));
  });

  test('only one of the two variables is a clear configuration error', () => {
    const config = loadConfig({ NODE_ENV: 'production', FIREBASE_PRIVATE_KEY: asPasted });
    assert.match(config.firebase.serviceAccountError, /FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY/);
  });

  test('something that is not a key is rejected', () => {
    const config = loadConfig({ FIREBASE_CLIENT_EMAIL: 'a@b.c', FIREBASE_PRIVATE_KEY: 'hello' });
    assert.match(config.firebase.serviceAccountError, /does not look like a private key/);
  });
});

describe('startup error reporting', () => {
  test('invalid Firebase credentials surface their own error, not a generic storage error', async () => {
    const { loadConfig } = require('../src/config');
    const { bootstrap } = require('../src/bootstrap');
    const config = loadConfig({ NODE_ENV: 'production', FIREBASE_CLIENT_EMAIL: 'a@b.c', FIREBASE_PRIVATE_KEY: 'oops' });
    await assert.rejects(bootstrap(config, { verifyIdToken: async () => ({}) }), /does not look like a private key/);
  });
});

describe('FIREBASE_PRIVATE_KEY paste formats', () => {
  const { serviceAccountFromEnv } = require('../src/config');
  const crypto = require('crypto');
  const { cert } = require('firebase-admin/app');
  const pem = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
  const escaped = pem.replace(/\n/g, '\\n');
  const body = pem.split('\n').filter((l) => l && !l.startsWith('-----')).join('');
  const env = (key) => ({ FIREBASE_CLIENT_EMAIL: 'svc@p.iam.gserviceaccount.com', FIREBASE_PRIVATE_KEY: key });

  const accepted = {
    'raw PEM with real newlines': pem,
    'escaped \\n without quotes': escaped,
    'escaped \\n with quotes': `"${escaped}"`,
    'the whole "private_key": line': `"private_key": "${escaped}",`,
    'the whole JSON file': JSON.stringify({ type: 'service_account', private_key: pem, client_email: 'x' }),
    'only the base64 body': body,
    'body split over lines': body.match(/.{1,64}/g).join('\n'),
  };
  for (const [name, value] of Object.entries(accepted)) {
    test(`accepts ${name}`, () => {
      const sa = serviceAccountFromEnv(env(value));
      assert.equal(sa.private_key.trim(), pem.trim());
      assert.doesNotThrow(() => cert(sa));
    });
  }

  test('explains common mistakes without printing the value', () => {
    assert.throws(() => serviceAccountFromEnv(env('88fe5a4c6ad579b9a93c3995de9684d80b86ff55')), /looks like private_key_id/);
    assert.throws(() => serviceAccountFromEnv(env('svc@p.iam.gserviceaccount.com')), /looks like client_email/);
    assert.throws(() => serviceAccountFromEnv(env('   ')), /empty|Set both/);
    try {
      serviceAccountFromEnv(env('secret-looking-but-wrong'));
      assert.fail('should throw');
    } catch (err) {
      assert.ok(!err.message.includes('secret-looking-but-wrong'));
      assert.match(err.message, /24 characters long/);
    }
  });
});
