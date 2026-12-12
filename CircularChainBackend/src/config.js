'use strict';

const DEFAULT_AMOY_RPCS = [
  'https://polygon-amoy-bor-rpc.publicnode.com',
  'https://polygon-amoy.drpc.org',
  'https://polygon-amoy.api.onfinality.io/public',
].join(',');

/**
 * Central configuration. Everything environment-specific is read from
 * process.env so the same code runs locally, in tests and on Render.
 */

const DEFAULT_CORS_ORIGINS = [
  'https://circular-chain-tau.vercel.app',
  'https://circularchain.mayanksingh.tech',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

function bool(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function list(value, fallback) {
  if (!value) return fallback;
  return value
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/** Describes a bad value without revealing it. */
function describeValue(value) {
  const v = value.trim();
  if (!v) return 'it is empty';
  if (/^[0-9a-f]{40}$/i.test(v)) return 'it looks like private_key_id; use the private_key value instead';
  if (/@.*\.iam\.gserviceaccount\.com$/.test(v)) return 'it looks like client_email; use the private_key value instead';
  if (/^\d{15,25}$/.test(v)) return 'it looks like client_id; use the private_key value instead';
  return `it is ${v.length} characters long and has no "BEGIN PRIVATE KEY" header`;
}

/**
 * Accepts the private key however it was copied from the service-account file:
 * the whole JSON file, a `"private_key": "..."` line, the quoted value with
 * literal "\n" sequences, real newlines, or only the base64 body.
 */
function normalizePrivateKey(raw) {
  let key = String(raw).trim();
  if (key.startsWith('{')) {
    try {
      key = String(JSON.parse(key).private_key || '');
    } catch {
      /* fall through to the checks below */
    }
  }
  key = key.replace(/^"?private_key"?\s*[:=]\s*/i, '').replace(/,\s*$/, '').trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  key = key.replace(/\\n/g, '\n').replace(/\r/g, '').trim();
  if (key.includes('BEGIN PRIVATE KEY') && key.includes('END PRIVATE KEY')) {
    return key.endsWith('\n') ? key : `${key}\n`;
  }
  const body = key.replace(/\s+/g, '');
  if (body.length >= 800 && /^[A-Za-z0-9+/]+={0,2}$/.test(body)) {
    const lines = body.match(/.{1,64}/g).join('\n');
    return `-----BEGIN PRIVATE KEY-----\n${lines}\n-----END PRIVATE KEY-----\n`;
  }
  throw new Error(`FIREBASE_PRIVATE_KEY does not look like a private key (${describeValue(String(raw))})`);
}

/**
 * Service account credentials, either as the whole JSON (FIREBASE_SERVICE_ACCOUNT)
 * or as two separate values (FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY).
 */
function serviceAccountFromEnv(env) {
  if (env.FIREBASE_SERVICE_ACCOUNT) return parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  if (env.FIREBASE_PRIVATE_KEY || env.FIREBASE_CLIENT_EMAIL) {
    if (!env.FIREBASE_PRIVATE_KEY || !env.FIREBASE_CLIENT_EMAIL) {
      throw new Error('Set both FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY');
    }
    return {
      type: 'service_account',
      project_id: env.FIREBASE_PROJECT_ID || 'circular-chain-6769e',
      client_email: env.FIREBASE_CLIENT_EMAIL.trim(),
      private_key: normalizePrivateKey(env.FIREBASE_PRIVATE_KEY),
    };
  }
  return null;
}

function parseServiceAccount(raw) {
  if (!raw) return null;
  let text = raw.trim();
  if (!text.startsWith('{')) {
    // Allow base64-encoded JSON (easier to paste into dashboards).
    text = Buffer.from(text, 'base64').toString('utf8');
  }
  const parsed = JSON.parse(text);
  if (parsed.private_key) parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  return parsed;
}

function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';

  let serviceAccount = null;
  let serviceAccountError = null;
  try {
    serviceAccount = serviceAccountFromEnv(env);
  } catch (err) {
    serviceAccountError = `Invalid Firebase service account settings: ${err.message}`;
  }

  // Credentials that are present but invalid still select Firestore, so startup
  // fails with the specific credential error instead of a generic storage error.
  const wantsFirestore = serviceAccount || serviceAccountError || env.FIRESTORE_EMULATOR_HOST;
  const storage = env.STORAGE || (wantsFirestore ? 'firestore' : isTest ? 'memory' : 'file');

  const chainKey = env.CHAIN_PRIVATE_KEY || '';

  return {
    nodeEnv,
    isProduction,
    isTest,
    port: Number(env.PORT) || 3001,
    host: env.HOST || '0.0.0.0',
    trustProxy: env.TRUST_PROXY === undefined ? 1 : Number(env.TRUST_PROXY) || env.TRUST_PROXY,

    corsOrigins: list(env.CORS_ORIGINS, DEFAULT_CORS_ORIGINS),
    corsOriginRegex: env.CORS_ORIGIN_REGEX ? new RegExp(env.CORS_ORIGIN_REGEX) : null,

    firebase: {
      projectId: env.FIREBASE_PROJECT_ID || serviceAccount?.project_id || 'circular-chain-6769e',
      serviceAccount,
      serviceAccountError,
    },
    requireVerifiedEmail: bool(env.REQUIRE_VERIFIED_EMAIL, true),

    storage,
    dataFile: env.DATA_FILE || 'data/db.json',
    allowEphemeralStorage: bool(env.ALLOW_EPHEMERAL_STORAGE, false),

    rateLimit: {
      windowMs: Number(env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
      max: Number(env.RATE_LIMIT_MAX) || 900,
      writeMax: Number(env.RATE_LIMIT_WRITE_MAX) || 120,
      publicMax: Number(env.RATE_LIMIT_PUBLIC_MAX) || 120,
    },

    chain: {
      // One URL or a comma-separated list (tried in turn). With only CHAIN_PRIVATE_KEY
      // set, default to several public Polygon Amoy RPCs, since any single free one
      // times out or rate-limits now and then.
      rpcUrl: env.CHAIN_RPC_URL || (chainKey ? DEFAULT_AMOY_RPCS : ''),
      chainId: Number(env.CHAIN_ID) || (!env.CHAIN_RPC_URL && chainKey ? 80002 : null),
      minPriorityFeeGwei: env.CHAIN_MIN_PRIORITY_FEE_GWEI !== undefined ? Number(env.CHAIN_MIN_PRIORITY_FEE_GWEI) : 30,
      privateKey: chainKey && !chainKey.startsWith('0x') ? `0x${chainKey}` : chainKey,
      contractAddress: env.CONTRACT_ADDRESS || '',
      networkName: env.CHAIN_NAME || 'Polygon Amoy testnet',
      explorerUrl: (env.CHAIN_EXPLORER_URL || 'https://amoy.polygonscan.com').replace(/\/+$/, ''),
      confirmations: Number(env.CHAIN_CONFIRMATIONS) || 1,
      // Deploy the contract automatically when CONTRACT_ADDRESS is not set.
      autoDeploy: bool(env.CHAIN_AUTO_DEPLOY, true),
    },
  };
}

module.exports = { loadConfig, serviceAccountFromEnv };
