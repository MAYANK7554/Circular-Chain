'use strict';

/**
 * Restart recovery and RPC failover against a real EVM node. Skipped unless
 * IT_CHAIN_RPC_URL and IT_CHAIN_PRIVATE_KEY point at a Hardhat node:
 *
 *   npx hardhat node &
 *   IT_CHAIN_RPC_URL=http://127.0.0.1:8545 IT_CHAIN_PRIVATE_KEY=<hardhat account #0 key> \
 *   node --test api-tests/chain-recovery.integration.test.js
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ethers } = require('ethers');
const { makeApp } = require('./helpers');
const { createFilePersistence } = require('../src/store/persistence');
const { abi, bytecode } = require('../src/abi/ProductPassport.json');

const { IT_CHAIN_RPC_URL: rpcUrl, IT_CHAIN_PRIVATE_KEY: privateKey } = process.env;
const skip = !(rpcUrl && privateKey) && 'IT_CHAIN_RPC_URL / IT_CHAIN_PRIVATE_KEY not set';
const alice = 'alice@example.com';

async function deployFresh(provider) {
  const wallet = new ethers.Wallet(privateKey, provider);
  const c = await new ethers.ContractFactory(abi, bytecode, wallet).deploy();
  await c.waitForDeployment();
  return c.getAddress();
}

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cc-recovery-')), 'db.json');
const readDb = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeDb = (file, data) => fs.writeFileSync(file, JSON.stringify(data));

test('restart recovery: resumes a broadcast mint by hash and never mints twice', { skip, timeout: 120_000 }, async () => {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const contractAddress = await deployFresh(provider);
  const contract = new ethers.Contract(contractAddress, abi, provider);
  // A dead endpoint first: every call must fail over to the working one.
  const env = {
    CHAIN_RPC_URL: `http://127.0.0.1:9,${rpcUrl}`,
    CHAIN_ID: '31337',
    CHAIN_PRIVATE_KEY: privateKey,
    CONTRACT_ADDRESS: contractAddress,
  };

  // --- A: mint confirmed on-chain, but the server "crashed" before saving the result.
  const fileA = tmpFile();
  const appA = await makeApp({ env, persistence: createFilePersistence(fileA) });
  const a = (await appA.as(alice).post('/api/returns', { productID: 'REC-A' })).body;
  await appA.service.chainIdle();
  const minted = (await appA.as(alice).get(`/api/returns/${a.id}`)).body.chain;
  assert.equal(minted.status, 'confirmed', JSON.stringify(minted));
  const totalAfterMint = await contract.totalMinted();

  // Rewind the stored record to "pending, hash known" and restart.
  const dbA = readDb(fileA);
  dbA.products[a.id].chain = { status: 'pending', pendingTxHash: minted.txHash, contractAddress };
  writeDb(fileA, dbA);
  const restartA = await makeApp({ env, persistence: createFilePersistence(fileA) });
  await restartA.service.chainIdle();
  const resumed = (await restartA.as(alice).get(`/api/returns/${a.id}`)).body.chain;
  assert.equal(resumed.status, 'confirmed');
  assert.equal(resumed.tokenId, minted.tokenId);
  assert.equal(resumed.txHash, minted.txHash);
  assert.equal(await contract.totalMinted(), totalAfterMint, 'resume must not send a new mint');

  // --- B: same, but no hash was saved: the contract is checked before re-minting.
  const dbB = readDb(fileA);
  dbB.products[a.id].chain = { status: 'pending', contractAddress };
  writeDb(fileA, dbB);
  const restartB = await makeApp({ env, persistence: createFilePersistence(fileA) });
  await restartB.service.chainIdle();
  const deduped = (await restartB.as(alice).get(`/api/returns/${a.id}`)).body.chain;
  assert.equal(deduped.status, 'confirmed', JSON.stringify(deduped));
  assert.equal(deduped.tokenId, minted.tokenId);
  assert.equal(await contract.totalMinted(), totalAfterMint, 'dedupe must not mint a second passport');

  // --- C: a product that was never minted is minted once after the restart,
  // and a status entry left pending without a hash is re-sent by the status sync.
  const c = (await restartB.as(alice).post('/api/returns', { productID: 'REC-C' })).body;
  await restartB.service.chainIdle();
  await restartB.as(alice).put(`/api/returns/${c.id}/status`, { newStatus: 'Recycle' });
  await restartB.service.chainIdle();
  const dbC = readDb(fileA);
  const productC = dbC.products[c.id];
  productC.chain = { status: 'pending', contractAddress };
  productC.history[productC.history.length - 1].chain = { status: 'pending' };
  writeDb(fileA, dbC);
  // Pretend the earlier mint never happened by using a fresh contract.
  const fresh = await deployFresh(provider);
  const restartC = await makeApp({ env: { ...env, CONTRACT_ADDRESS: fresh }, persistence: createFilePersistence(fileA) });
  await restartC.service.chainIdle();
  const viewC = (await restartC.as(alice).get(`/api/returns/${c.id}`)).body;
  assert.equal(viewC.chain.status, 'confirmed', JSON.stringify(viewC.chain));
  const freshContract = new ethers.Contract(fresh, abi, provider);
  const onChain = await freshContract.productData(BigInt(viewC.chain.tokenId));
  assert.equal(onChain.productID, 'REC-C');
  assert.equal(onChain.status, 'Recycle');
  assert.equal(viewC.history[viewC.history.length - 1].chain.status, 'confirmed');

  // Health works through the failover pool.
  const health = (await restartC.request().get('/api/health?deep=true')).body.blockchain;
  assert.equal(health.contractDeployed, true);
  assert.equal(health.rpcUrls, 2);
  provider.destroy();
});

test('deleting a product while its mint is in flight retires the passport, and retries skip retired passports', { skip, timeout: 120_000 }, async () => {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const contractAddress = await deployFresh(provider);
  const contract = new ethers.Contract(contractAddress, abi, provider);
  const env = { CHAIN_RPC_URL: rpcUrl, CHAIN_ID: '31337', CHAIN_PRIVATE_KEY: privateKey, CONTRACT_ADDRESS: contractAddress };
  const app = await makeApp({ env, persistence: createFilePersistence(tmpFile()) });

  // Delete straight after registering, before the queued mint has confirmed.
  const first = (await app.as(alice).post('/api/returns', { productID: 'DEL-1' })).body;
  assert.equal(first.chain.status, 'pending');
  assert.equal((await app.as(alice).del(`/api/returns/${first.id}`)).status, 200);
  await app.service.chainIdle();
  assert.equal(await contract.totalMinted(), 1n);
  assert.equal((await contract.productData(0n)).status, 'Removed from registry');

  // The same product ID registered again gets its own, live passport...
  const second = (await app.as(alice).post('/api/returns', { productID: 'DEL-1' })).body;
  await app.service.chainIdle();
  const secondChain = (await app.as(alice).get(`/api/returns/${second.id}`)).body.chain;
  assert.equal(secondChain.tokenId, '1');

  // ...and a retry lookup only ever finds that live one, never the retired #0.
  const { createChain } = require('../src/chain');
  const chain = createChain({ rpcUrl, chainId: 31337, privateKey, contractAddress });
  assert.equal((await chain.findMinted('DEL-1')).tokenId, '1');
  await app.as(alice).del(`/api/returns/${second.id}`);
  await app.service.chainIdle();
  assert.equal(await chain.findMinted('DEL-1'), null);
  provider.destroy();
});
