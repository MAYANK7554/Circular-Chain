'use strict';

const { ethers } = require('ethers');

/** Comma-separated CHAIN_RPC_URL value -> list of URLs. */
const parseRpcUrls = (value) =>
  String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * A small pool of JSON-RPC endpoints. Free public RPCs time out and rate
 * limit regularly, so every read is tried on each endpoint in turn (starting
 * with the last one that worked) and each attempt has its own timeout.
 *
 * With a known chainId the providers skip network auto-detection, which
 * otherwise retries forever in the background when an endpoint is down.
 */
function createRpc(urls, { chainId, logger = console, callTimeoutMs = 20_000 } = {}) {
  const list = Array.isArray(urls) ? urls : parseRpcUrls(urls);
  if (!list.length) throw new Error('No RPC URL configured');
  const network = chainId ? ethers.Network.from(Number(chainId)) : undefined;
  const providers = list.map(
    (url) => new ethers.JsonRpcProvider(url, network, { staticNetwork: network || false, batchMaxCount: 1 })
  );
  let preferred = 0;

  async function call(fn, label = 'RPC call') {
    let lastError;
    for (let i = 0; i < providers.length; i += 1) {
      const index = (preferred + i) % providers.length;
      try {
        const result = await withTimeout(Promise.resolve().then(() => fn(providers[index])), callTimeoutMs, label);
        preferred = index;
        return result;
      } catch (err) {
        lastError = err;
        if (providers.length > 1) {
          logger.warn?.(`[chain] ${label} failed on ${list[index]}: ${(err && (err.shortMessage || err.message)) || err}`);
        }
      }
    }
    throw lastError;
  }

  return {
    urls: list,
    providers,
    call,
    current: () => providers[preferred],
    destroy() {
      for (const p of providers) p.destroy();
    },
  };
}

module.exports = { createRpc, parseRpcUrls, withTimeout };
