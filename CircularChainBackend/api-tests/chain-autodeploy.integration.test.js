'use strict';

/**
 * Auto-deploy against a real EVM node. Skipped unless IT_CHAIN_RPC_URL and
 * IT_CHAIN_PRIVATE_KEY are set, e.g.:
 *
 *   npx hardhat node &
 *   IT_CHAIN_RPC_URL=http://127.0.0.1:8545 IT_CHAIN_PRIVATE_KEY=<hardhat account #0 key> \
 *   node --test api-tests/chain-autodeploy.integration.test.js
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ethers } = require('ethers');
const { makeApp } = require('./helpers');
const { createFilePersistence } = require('../src/store/persistence');
const { abi } = require('../src/abi/ProductPassport.json');

const { IT_CHAIN_RPC_URL: rpcUrl, IT_CHAIN_PRIVATE_KEY: privateKey } = process.env;
const skip = !(rpcUrl && privateKey) && 'IT_CHAIN_RPC_URL / IT_CHAIN_PRIVATE_KEY not set';

test('the API deploys its own contract, anchors older products and reuses the contract after a restart', { skip, timeout: 90_000 }, async () => {
  const dataFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cc-autodeploy-')), 'db.json');
  const alice = 'alice@example.com';
  const productID = `AUTO-${Date.now()}`;

  // 1. Blockchain off: register a product and grade it.
  const offline = await makeApp({ persistence: createFilePersistence(dataFile) });
  const created = (await offline.as(alice).post('/api/returns', { productID })).body;
  assert.equal(created.chain.status, 'disabled');
  await offline.as(alice).put(`/api/returns/${created.id}/status`, { newStatus: 'Needs Refurbishment' });
  await offline.as(alice).put(`/api/returns/${created.id}/status`, { newStatus: 'Like New' });

  // 2. Restart with only RPC + key: the API deploys the contract itself.
  const env = { CHAIN_RPC_URL: rpcUrl, CHAIN_PRIVATE_KEY: privateKey, CHAIN_NAME: 'Hardhat local' };
  const first = await makeApp({ env, persistence: createFilePersistence(dataFile) });
  const cfg = (await first.request().get('/api/config')).body.blockchain;
  assert.equal(cfg.enabled, true, JSON.stringify(cfg));
  assert.match(cfg.contractAddress, /^0x[0-9a-fA-F]{40}$/);
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  assert.notEqual(await provider.getCode(cfg.contractAddress), '0x');

  // 3. Anchor the older product: minted, and its current status synced on-chain.
  const anchored = await first.as(alice).post(`/api/returns/${created.id}/anchor`, {});
  assert.equal(anchored.status, 202, JSON.stringify(anchored.body));
  await first.service.chainIdle();
  const view = (await first.as(alice).get(`/api/returns/${created.id}`)).body;
  assert.equal(view.chain.status, 'confirmed', JSON.stringify(view.chain));
  const contract = new ethers.Contract(cfg.contractAddress, abi, provider);
  const onChain = await contract.productData(BigInt(view.chain.tokenId));
  assert.equal(onChain.productID, productID);
  assert.equal(onChain.status, 'Like New');
  const latest = view.history[view.history.length - 1];
  assert.equal(latest.chain.status, 'confirmed');
  assert.equal((await provider.getTransactionReceipt(latest.chain.txHash)).status, 1);

  // 4. New products after that are minted straight away.
  const fresh = (await first.as(alice).post('/api/returns', { productID: `${productID}-2` })).body;
  assert.equal(fresh.chain.status, 'pending');
  await first.service.chainIdle();
  assert.equal((await first.as(alice).get(`/api/returns/${fresh.id}`)).body.chain.status, 'confirmed');

  // 5. Another restart reuses the same contract instead of deploying again.
  const second = await makeApp({ env, persistence: createFilePersistence(dataFile) });
  const cfg2 = (await second.request().get('/api/config')).body.blockchain;
  assert.equal(cfg2.contractAddress, cfg.contractAddress);
  provider.destroy();
});
