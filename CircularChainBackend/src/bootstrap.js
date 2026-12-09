'use strict';

const { Repository } = require('./store/repository');
const {
  createMemoryPersistence,
  createFilePersistence,
  createFirestorePersistence,
} = require('./store/persistence');
const { createService } = require('./service');
const { createChain } = require('./chain');
const { resolveChainConfig } = require('./chain-setup');
const { createApp } = require('./app');
const { createFirebaseVerifier, getFirebaseAdmin } = require('./auth');

function createPersistence(config, logger) {
  switch (config.storage) {
    case 'memory':
      return createMemoryPersistence();
    case 'file':
      return createFilePersistence(config.dataFile);
    case 'firestore': {
      if (config.firebase.serviceAccountError) throw new Error(config.firebase.serviceAccountError);
      if (!config.firebase.serviceAccount && !process.env.FIRESTORE_EMULATOR_HOST) {
        throw new Error('STORAGE=firestore needs FIREBASE_SERVICE_ACCOUNT (or FIRESTORE_EMULATOR_HOST for local testing)');
      }
      const { getFirestore } = require('firebase-admin/firestore');
      const db = getFirestore(getFirebaseAdmin(config.firebase));
      logger.log(`[storage] Firestore project ${config.firebase.projectId}`);
      return createFirestorePersistence(db, process.env.FIRESTORE_COLLECTION_PREFIX || '');
    }
    default:
      throw new Error(`Unknown STORAGE "${config.storage}" (use firestore, file or memory)`);
  }
}

/**
 * Wires everything together. Options let tests replace the persistence layer,
 * the token verifier and the blockchain client.
 */
async function bootstrap(config, overrides = {}) {
  const logger = overrides.logger || console;
  const persistence = overrides.persistence || createPersistence(config, logger);

  if (config.isProduction && !persistence.durable && !config.allowEphemeralStorage) {
    throw new Error(
      `Refusing to start in production with non-durable "${persistence.kind}" storage: data would be lost on every ` +
        'restart. Set FIREBASE_SERVICE_ACCOUNT to use Firestore, or ALLOW_EPHEMERAL_STORAGE=true for a throwaway demo.'
    );
  }

  const repo = new Repository(persistence);
  await repo.init();

  const chain = overrides.chain || createChain(await resolveChainConfig(config.chain, repo, logger), logger);
  const service = createService({ repo, chain, logger });
  await service.recoverInterrupted();
  const verifyIdToken = overrides.verifyIdToken || createFirebaseVerifier(config.firebase);
  const app = createApp({ config, service, repo, chain, verifyIdToken, logger });

  return { app, repo, service, chain };
}

module.exports = { bootstrap, createPersistence };
