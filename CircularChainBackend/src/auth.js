'use strict';

const { HttpError, normalizeEmail } = require('./validation');

let adminApp = null;

/** Initialise firebase-admin once. A service account is only needed for Firestore. */
function getFirebaseAdmin(firebaseConfig) {
  if (adminApp) return adminApp;
  const admin = require('firebase-admin');
  const options = { projectId: firebaseConfig.projectId };
  if (firebaseConfig.serviceAccount) {
    options.credential = admin.credential.cert(firebaseConfig.serviceAccount);
  }
  adminApp = admin.apps.length ? admin.app() : admin.initializeApp(options);
  return adminApp;
}

/** Returns an async (idToken) => decodedToken function backed by Firebase Auth. */
function createFirebaseVerifier(firebaseConfig) {
  const app = getFirebaseAdmin(firebaseConfig);
  const auth = app.auth();
  // Signature, audience, issuer and expiry are checked locally against Google's
  // public keys. Revocation checks are skipped: they need an Admin API call per
  // request and ID tokens already expire after one hour.
  return (idToken) => auth.verifyIdToken(idToken);
}

/**
 * Express middleware: requires `Authorization: Bearer <Firebase ID token>`.
 * Sets req.user = { uid, email, name, emailVerified, provider }.
 */
function createAuthMiddleware({ verifyIdToken, requireVerifiedEmail, logger = console }) {
  return async function requireAuth(req, _res, next) {
    try {
      const header = req.get('authorization') || '';
      const match = header.match(/^Bearer\s+(.+)$/i);
      if (!match) throw new HttpError(401, 'Sign in required');

      let decoded;
      try {
        decoded = await verifyIdToken(match[1].trim());
      } catch (err) {
        const code = err && err.code ? String(err.code) : '';
        if (code.includes('id-token-expired')) throw new HttpError(401, 'Session expired, please sign in again');
        if (code.includes('id-token-revoked')) throw new HttpError(401, 'Session revoked, please sign in again');
        if (code.includes('argument-error') || code.includes('invalid')) throw new HttpError(401, 'Invalid session');
        logger.error('[auth] token verification failed:', err && err.message);
        throw new HttpError(401, 'Could not verify session');
      }

      const email = normalizeEmail(decoded.email);
      if (!email) throw new HttpError(403, 'Your account has no email address');
      const provider = decoded.firebase && decoded.firebase.sign_in_provider;
      if (requireVerifiedEmail && !decoded.email_verified) {
        throw new HttpError(403, 'Please verify your email address before using CircularChain');
      }
      req.user = { uid: decoded.uid, email, name: decoded.name || null, emailVerified: !!decoded.email_verified, provider };
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { createFirebaseVerifier, createAuthMiddleware, getFirebaseAdmin };
