'use strict';

const fs = require('fs');
const path = require('path');

// `settings` holds server-level records such as the auto-deployed contract address.
const COLLECTIONS = ['products', 'inquiries', 'notifications', 'settings'];
const emptyCollections = (make) => Object.fromEntries(COLLECTIONS.map((c) => [c, make()]));

/** Keeps nothing on disk. Used by the automated tests. */
function createMemoryPersistence() {
  return {
    kind: 'memory',
    durable: false,
    async load() {
      return emptyCollections(() => []);
    },
    async put() {},
    async remove() {},
  };
}

/**
 * Stores everything in one JSON file. Good for local development; NOT durable
 * on hosts with ephemeral disks such as Render's free tier.
 */
function createFilePersistence(filePath) {
  const absolute = path.resolve(filePath);
  const data = emptyCollections(() => ({}));
  let writing = Promise.resolve();

  function flush() {
    writing = writing.then(async () => {
      await fs.promises.mkdir(path.dirname(absolute), { recursive: true });
      const tmp = `${absolute}.tmp`;
      await fs.promises.writeFile(tmp, JSON.stringify(data, null, 2));
      await fs.promises.rename(tmp, absolute);
    });
    return writing;
  }

  return {
    kind: 'file',
    durable: false,
    location: absolute,
    async load() {
      try {
        const parsed = JSON.parse(await fs.promises.readFile(absolute, 'utf8'));
        for (const c of COLLECTIONS) data[c] = parsed[c] || {};
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
      return Object.fromEntries(COLLECTIONS.map((c) => [c, Object.values(data[c])]));
    },
    async put(collection, doc) {
      data[collection][doc.id] = doc;
      await flush();
    },
    async remove(collection, id) {
      delete data[collection][id];
      await flush();
    },
  };
}

/** Cloud Firestore via firebase-admin (free Spark tier is enough). */
function createFirestorePersistence(firestore, prefix = '') {
  firestore.settings({ ignoreUndefinedProperties: true });
  const col = (name) => firestore.collection(`${prefix}${name}`);
  return {
    kind: 'firestore',
    durable: true,
    async load() {
      const result = {};
      for (const c of COLLECTIONS) {
        const snap = await col(c).get();
        result[c] = snap.docs.map((d) => d.data());
      }
      return result;
    },
    async put(collection, doc) {
      await col(collection).doc(doc.id).set(doc);
    },
    async remove(collection, id) {
      await col(collection).doc(id).delete();
    },
  };
}

module.exports = {
  COLLECTIONS,
  createMemoryPersistence,
  createFilePersistence,
  createFirestorePersistence,
};
