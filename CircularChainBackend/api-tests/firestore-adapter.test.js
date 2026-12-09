'use strict';

/**
 * The Firestore emulator cannot be downloaded in every environment, so this
 * exercises the adapter against a stub that mimics the parts of the
 * firebase-admin Firestore API it uses, including Firestore's rejection of
 * `undefined` values unless ignoreUndefinedProperties is enabled.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createFirestorePersistence } = require('../src/store/persistence');
const { makeApp } = require('./helpers');

function stubFirestore() {
  const data = new Map();
  let ignoreUndefined = false;
  let settingsCalls = 0;
  const hasUndefined = (v) =>
    v === undefined || (v && typeof v === 'object' && Object.values(v).some((x) => hasUndefined(x)));
  const strip = (v) => JSON.parse(JSON.stringify(v));
  return {
    data,
    settings(s) {
      settingsCalls++;
      if (settingsCalls > 1) throw new Error('Firestore has already been initialized');
      ignoreUndefined = !!s.ignoreUndefinedProperties;
    },
    collection(name) {
      if (!data.has(name)) data.set(name, new Map());
      const col = data.get(name);
      return {
        async get() {
          return { docs: [...col.values()].map((d) => ({ data: () => structuredClone(d) })) };
        },
        doc(id) {
          return {
            async set(doc) {
              if (!ignoreUndefined && hasUndefined(doc)) throw new Error('Cannot use "undefined" as a Firestore value');
              col.set(id, strip(doc));
            },
            async delete() {
              col.delete(id);
            },
          };
        },
      };
    },
  };
}

test('firestore adapter round-trips products, inquiries and notifications', async () => {
  const fs = stubFirestore();
  const first = await makeApp({ persistence: createFirestorePersistence(fs) });
  const p = (await first.as('a@example.com').post('/api/returns', { productID: 'FS-1' })).body;
  await first.as('a@example.com').put(`/api/returns/${p.id}/status`, { newStatus: 'Like New' });
  await first.as('b@example.com').post('/api/buying-inquiries', { productId: p.id, buyerName: 'B', message: 'hello there' });
  assert.equal(fs.data.get('products').size, 1);
  assert.equal(fs.data.get('inquiries').size, 1);
  assert.equal(fs.data.get('notifications').size, 1);

  // Simulate a restart: a fresh repository loads the same Firestore data.
  const fs2 = { ...fs, settings() {} };
  const second = await makeApp({ persistence: createFirestorePersistence(fs2) });
  const list = (await second.as('a@example.com').get('/api/returns')).body;
  assert.equal(list[0].currentStatus, 'Like New');
  assert.equal((await second.as('a@example.com').get('/api/buying-inquiries')).body.length, 1);

  await second.as('a@example.com').del(`/api/returns/${p.id}`);
  assert.equal(fs.data.get('products').size, 0);
});
