'use strict';

/**
 * End-to-end test against a real EVM node using the real ethers client.
 * Skipped unless IT_CHAIN_RPC_URL, IT_CHAIN_PRIVATE_KEY and IT_CONTRACT_ADDRESS are set, e.g.:
 *
 *   npx hardhat node &
 *   npx hardhat run scripts/deploy.ts --network localhost
 *   IT_CHAIN_RPC_URL=http://127.0.0.1:8545 IT_CHAIN_PRIVATE_KEY=<hardhat account #0 key> \
 *   IT_CONTRACT_ADDRESS=<deployed address> node --test api-tests/chain.integration.test.js
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ethers } = require('ethers');
const { makeApp } = require('./helpers');
const { createChain, hashEmail } = require('../src/chain');
const { abi } = require('../src/abi/ProductPassport.json');

const { IT_CHAIN_RPC_URL: rpcUrl, IT_CHAIN_PRIVATE_KEY: privateKey, IT_CONTRACT_ADDRESS: contractAddress } = process.env;
const skip = !(rpcUrl && privateKey && contractAddress) && 'IT_CHAIN_* env vars not set';

test('products are minted, updated and transferred on a real chain', { skip, timeout: 60_000 }, async () => {
  const chain = createChain(
    { rpcUrl, privateKey, contractAddress, networkName: 'Hardhat local', explorerUrl: 'http://localhost', confirmations: 1 },
    { log() {}, error: console.error }
  );
  assert.equal(chain.enabled, true);
  const health = await chain.health();
  assert.equal(health.contractDeployed, true);

  const ctx = await makeApp({ chain });
  const alice = 'alice@example.com';
  const bob = 'bob@example.com';
  const productID = `IT-${Date.now()}`;

  const created = (await ctx.as(alice).post('/api/returns', { productID })).body;
  assert.equal(created.chain.status, 'pending');
  await ctx.service.chainIdle();
  await ctx.as(alice).put(`/api/returns/${created.id}/status`, { newStatus: 'Like New' });
  await ctx.as(alice).post(`/api/returns/${created.id}/transfer`, { newOwnerEmail: bob });
  await ctx.service.chainIdle();

  const view = (await ctx.as(bob).get(`/api/returns/${created.id}`)).body;
  assert.equal(view.chain.status, 'confirmed', JSON.stringify(view.chain));
  assert.match(view.chain.txHash, /^0x[0-9a-f]{64}$/);
  for (const entry of view.history) assert.equal(entry.chain.status, 'confirmed', JSON.stringify(entry));

  // Verify independently by reading the contract and the receipts from the node.
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const contract = new ethers.Contract(contractAddress, abi, provider);
  const onChain = await contract.productData(BigInt(view.chain.tokenId));
  assert.equal(onChain.productID, productID);
  assert.equal(onChain.status, 'Like New');
  assert.equal(onChain.custodianHash, hashEmail(bob));
  for (const entry of view.history) {
    const receipt = await provider.getTransactionReceipt(entry.chain.txHash);
    assert.equal(receipt.status, 1);
  }
});
