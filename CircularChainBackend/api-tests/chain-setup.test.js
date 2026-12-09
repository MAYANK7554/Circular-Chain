'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ethers } = require('ethers');
const { loadConfig } = require('../src/config');
const { createChain } = require('../src/chain');
const { resolveChainConfig } = require('../src/chain-setup');
const { makeApp, silentLogger } = require('./helpers');

const KEY = '0x' + '11'.repeat(32);
const ADDRESS = new ethers.Wallet(KEY).address;

test('a private key alone defaults to the Polygon Amoy RPC and auto-deploy', () => {
  const config = loadConfig({ NODE_ENV: 'test', CHAIN_PRIVATE_KEY: '11'.repeat(32) });
  assert.match(config.chain.rpcUrl, /^https:\/\/polygon-amoy-bor-rpc\.publicnode\.com,https:\/\/polygon-amoy\.drpc\.org,/);
  assert.equal(config.chain.chainId, 80002);
  assert.equal(config.chain.privateKey, KEY);
  assert.equal(config.chain.autoDeploy, true);
  assert.equal(loadConfig({ NODE_ENV: 'test' }).chain.rpcUrl, '');
  assert.equal(loadConfig({ NODE_ENV: 'test', CHAIN_PRIVATE_KEY: KEY, CHAIN_AUTO_DEPLOY: 'false' }).chain.autoDeploy, false);
});

test('auto-deploy is skipped when a contract address is given or nothing is configured', async () => {
  const repo = { get: () => assert.fail('should not read settings') };
  const given = { rpcUrl: 'http://x', privateKey: KEY, contractAddress: '0xabc' };
  assert.equal(await resolveChainConfig(given, repo, silentLogger), given);
  const none = { rpcUrl: '', privateKey: '', contractAddress: '' };
  assert.equal(await resolveChainConfig(none, repo, silentLogger), none);
  const off = { rpcUrl: 'http://x', privateKey: KEY, contractAddress: '', autoDeploy: false };
  assert.equal(await resolveChainConfig(off, repo, silentLogger), off);
});

test('an unreachable RPC leaves the API off-chain with the reason and the wallet to fund', async () => {
  const cfg = { rpcUrl: 'http://127.0.0.1:9', privateKey: KEY, contractAddress: '' };
  const resolved = await resolveChainConfig(cfg, { get: () => null }, silentLogger, { timeoutMs: 1500 });
  assert.ok(resolved.setupError, 'expected a setup error');
  assert.equal(resolved.contractAddress, '');
  const info = createChain(resolved, silentLogger).info();
  assert.equal(info.enabled, false);
  assert.match(info.reason, /^Contract auto-deploy failed: /);
  assert.equal(info.signer, ADDRESS);
});

test('/api/config shows the signer address while blockchain is off', async () => {
  const ctx = await makeApp({ chain: createChain({ rpcUrl: 'http://x', privateKey: KEY, contractAddress: '' }, silentLogger) });
  const res = await ctx.request().get('/api/config');
  assert.equal(res.status, 200);
  assert.equal(res.body.blockchain.enabled, false);
  assert.equal(res.body.blockchain.signer, ADDRESS);
  assert.doesNotMatch(JSON.stringify(res.body), /1111111111/, 'private key must never be exposed');
});
