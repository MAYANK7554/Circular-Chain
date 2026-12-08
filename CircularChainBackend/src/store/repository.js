'use strict';

const { COLLECTIONS } = require('./persistence');

/**
 * Write-through cache in front of a persistence adapter.
 *
 * Reads are served from memory (keeps Firestore reads well inside the free
 * quota even with dashboard polling). Writes are persisted first and only
 * then applied to memory, so a failed write never leaves the cache ahead of
 * the database. All mutations are serialized through `withLock`, which makes
 * multi-step operations (uniqueness checks, transfers) atomic for a single
 * server instance. Run exactly one instance (Render free tier does).
 */
class Repository {
  constructor(persistence) {
    this.persistence = persistence;
    this.maps = Object.fromEntries(COLLECTIONS.map((c) => [c, new Map()]));
    this.lock = Promise.resolve();
    this.ready = false;
  }

  async init({ timeoutMs = 30_000 } = {}) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`Loading data from ${this.persistence.kind} storage timed out after ${timeoutMs / 1000}s`)),
        timeoutMs
      );
    });
    const data = await Promise.race([this.persistence.load(), timeout]).finally(() => clearTimeout(timer));
    for (const c of COLLECTIONS) {
      this.maps[c].clear();
      for (const doc of data[c] || []) this.maps[c].set(doc.id, doc);
    }
    this.ready = true;
  }

  all(collection) {
    return [...this.maps[collection].values()];
  }

  get(collection, id) {
    return this.maps[collection].get(String(id)) || null;
  }

  async save(collection, doc) {
    await this.persistence.put(collection, doc);
    this.maps[collection].set(doc.id, doc);
    return doc;
  }

  async delete(collection, id) {
    await this.persistence.remove(collection, id);
    this.maps[collection].delete(id);
  }

  /** Run fn exclusively with respect to other withLock callers. */
  withLock(fn) {
    const run = this.lock.then(fn, fn);
    // Keep the chain alive even if fn rejects.
    this.lock = run.catch(() => {});
    return run;
  }

  counts() {
    return Object.fromEntries(COLLECTIONS.map((c) => [c, this.maps[c].size]));
  }
}

module.exports = { Repository };
