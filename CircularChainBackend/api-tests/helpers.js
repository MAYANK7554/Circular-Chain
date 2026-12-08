'use strict';

const request = require('supertest');
const { loadConfig } = require('../src/config');
const { bootstrap } = require('../src/bootstrap');
const { createMemoryPersistence } = require('../src/store/persistence');

/**
 * Fake Firebase verifier for tests. Token formats:
 *   "ok:<email>"          verified account
 *   "unverified:<email>"  email not verified
 *   "expired"             throws auth/id-token-expired
 *   anything else         throws auth/argument-error
 */
async function fakeVerify(token) {
  if (token === 'expired') throw Object.assign(new Error('expired'), { code: 'auth/id-token-expired' });
  const [kind, email] = token.split(':');
  if (kind === 'ok') return { uid: `uid-${email}`, email, email_verified: true, name: email.split('@')[0] };
  if (kind === 'unverified') return { uid: `uid-${email}`, email, email_verified: false };
  throw Object.assign(new Error('bad token'), { code: 'auth/argument-error' });
}

const silentLogger = { log() {}, error() {}, warn() {} };

async function makeApp({ env = {}, persistence, chain } = {}) {
  const config = loadConfig({ NODE_ENV: 'test', STORAGE: 'memory', ...env });
  const ctx = await bootstrap(config, {
    persistence: persistence || createMemoryPersistence(),
    verifyIdToken: fakeVerify,
    chain,
    logger: silentLogger,
  });
  const as = (email) => {
    const auth = (req) => req.set('Authorization', `Bearer ok:${email}`);
    return {
      get: (url) => auth(request(ctx.app).get(url)),
      post: (url, body) => auth(request(ctx.app).post(url)).send(body),
      put: (url, body) => auth(request(ctx.app).put(url)).send(body),
      del: (url) => auth(request(ctx.app).delete(url)),
    };
  };
  return { ...ctx, request: () => request(ctx.app), as };
}

module.exports = { makeApp, fakeVerify, silentLogger };
