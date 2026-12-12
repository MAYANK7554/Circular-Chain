'use strict';

const { ethers } = require('ethers');
const { abi } = require('./abi/ProductPassport.json');
const { createRpc, parseRpcUrls } = require('./rpc');

const hashEmail = (email) => ethers.keccak256(ethers.toUtf8Bytes(String(email).trim().toLowerCase()));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errorText = (err) => (err && (err.shortMessage || err.reason || err.message)) || String(err);

// A rebroadcast of a transaction the node already has is not a failure.
const ALREADY_SENT = /already known|known transaction|already imported|nonce too low|transaction already exists/i;

/**
 * Real on-chain anchoring through the ProductPassport contract.
 *
 * Enabled only when CHAIN_RPC_URL, CHAIN_PRIVATE_KEY and CONTRACT_ADDRESS are
 * all set (CONTRACT_ADDRESS can come from the automatic deploy in chain-setup.js).
 * When disabled the API stores records off-chain and reports
 * chain.status = "disabled"; it never invents transaction hashes.
 *
 * Transactions are signed locally, broadcast to every configured RPC, and
 * confirmed by polling receipts with retries. The hash is reported through
 * `onSent` as soon as it is known, so a server restart can resume waiting
 * for it instead of sending the transaction again.
 */
function createChain(chainConfig, logger = console) {
  const { privateKey, contractAddress, networkName, explorerUrl } = chainConfig;
  const rpcUrls = parseRpcUrls(chainConfig.rpcUrl);
  const missing = [];
  if (!rpcUrls.length) missing.push('CHAIN_RPC_URL');
  if (!privateKey) missing.push('CHAIN_PRIVATE_KEY');
  if (!contractAddress) missing.push('CONTRACT_ADDRESS');

  if (missing.length) {
    let signer;
    try {
      if (privateKey) signer = new ethers.Wallet(privateKey).address;
    } catch {
      /* reported below */
    }
    const reason = chainConfig.setupError
      ? `Contract auto-deploy failed: ${chainConfig.setupError}`
      : `Not configured (missing ${missing.join(', ')})`;
    return {
      enabled: false,
      // The signer address is public; showing it tells the operator which wallet to fund.
      info: () => ({ enabled: false, mode: 'off-chain', reason, ...(signer ? { signer } : {}) }),
    };
  }

  let wallet;
  let rpc;
  let iface;
  try {
    wallet = new ethers.Wallet(privateKey);
    rpc = createRpc(rpcUrls, { chainId: chainConfig.chainId, logger });
    iface = new ethers.Interface(abi);
  } catch (err) {
    logger.error('[chain] invalid configuration:', err.message);
    return {
      enabled: false,
      info: () => ({ enabled: false, mode: 'off-chain', reason: `Invalid configuration: ${err.message}` }),
    };
  }

  const receiptTimeoutMs = chainConfig.receiptTimeoutMs || 180_000;
  const pollMs = chainConfig.pollMs || 3_000;
  const minTip = ethers.parseUnits(String(chainConfig.minPriorityFeeGwei ?? 30), 'gwei');
  let chainId = chainConfig.chainId ? BigInt(chainConfig.chainId) : null;
  let nextNonce = 0;

  const baseInfo = {
    enabled: true,
    mode: 'on-chain',
    network: networkName,
    contractAddress,
    explorerUrl,
    signer: wallet.address,
  };

  async function waitForReceipt(txHash) {
    const deadline = Date.now() + receiptTimeoutMs;
    for (;;) {
      const receipt = await rpc.call((p) => p.getTransactionReceipt(txHash), 'getTransactionReceipt').catch(() => null);
      if (receipt) {
        if (receipt.status !== 1) throw new Error(`Transaction ${txHash} reverted`);
        return receipt;
      }
      if (Date.now() > deadline) {
        throw new Error(`Transaction ${txHash} was not confirmed within ${Math.round(receiptTimeoutMs / 1000)}s`);
      }
      await sleep(pollMs);
    }
  }

  async function broadcast(signed, txHash) {
    const results = await Promise.allSettled(rpc.providers.map((p) => p.broadcastTransaction(signed)));
    const accepted = results.some((r) => r.status === 'fulfilled' || ALREADY_SENT.test(errorText(r.reason)));
    if (!accepted) {
      const first = results.find((r) => r.status === 'rejected');
      throw new Error(`Broadcast of ${txHash} failed: ${errorText(first.reason)}`);
    }
  }

  async function send(method, args, { onSent } = {}) {
    const data = iface.encodeFunctionData(method, args);
    if (!chainId) chainId = (await rpc.call((p) => p.getNetwork(), 'getNetwork')).chainId;
    const [pendingNonce, gasEstimate, block, feeData] = await Promise.all([
      rpc.call((p) => p.getTransactionCount(wallet.address, 'pending'), 'getTransactionCount'),
      rpc.call((p) => p.estimateGas({ from: wallet.address, to: contractAddress, data }), 'estimateGas'),
      rpc.call((p) => p.getBlock('latest'), 'getBlock'),
      rpc.call((p) => p.getFeeData(), 'getFeeData'),
    ]);
    const nonce = Math.max(Number(pendingNonce), nextNonce);
    const tip = feeData.maxPriorityFeePerGas && feeData.maxPriorityFeePerGas > minTip ? feeData.maxPriorityFeePerGas : minTip;
    const baseFee = block?.baseFeePerGas ?? 0n;

    const signed = await wallet.signTransaction({
      type: 2,
      chainId,
      nonce,
      to: contractAddress,
      data,
      value: 0n,
      gasLimit: (gasEstimate * 12n) / 10n,
      maxPriorityFeePerGas: tip,
      maxFeePerGas: baseFee * 2n + tip,
    });
    const txHash = ethers.Transaction.from(signed).hash;
    await broadcast(signed, txHash);
    nextNonce = nonce + 1;

    if (onSent) {
      try {
        await onSent(txHash);
      } catch (err) {
        logger.error(`[chain] could not record pending tx ${txHash}:`, errorText(err));
      }
    }
    const receipt = await waitForReceipt(txHash);
    return { txHash, receipt };
  }

  function mintResult(txHash, receipt) {
    let tokenId = null;
    for (const log of receipt.logs) {
      try {
        const parsed = iface.parseLog({ topics: [...log.topics], data: log.data });
        if (parsed && parsed.name === 'PassportMinted') tokenId = parsed.args.tokenId.toString();
      } catch {
        /* not our event */
      }
    }
    if (tokenId === null) throw new Error(`Mint ${txHash} confirmed but no PassportMinted event was found`);
    return { txHash, tokenId, blockNumber: receipt.blockNumber, network: networkName, contractAddress };
  }

  const readContract = (provider) => new ethers.Contract(contractAddress, abi, provider);

  return {
    enabled: true,
    info: () => baseInfo,

    async mint(productID, ownerEmail, options) {
      const { txHash, receipt } = await send('mintPassportFor', [productID, hashEmail(ownerEmail)], options);
      return mintResult(txHash, receipt);
    },

    async updateStatus(tokenId, status, options) {
      const { txHash, receipt } = await send('updateStatus', [BigInt(tokenId), status], options);
      return { txHash, blockNumber: receipt.blockNumber };
    },

    async transferCustody(tokenId, newOwnerEmail, options) {
      const { txHash, receipt } = await send('transferCustody', [BigInt(tokenId), hashEmail(newOwnerEmail)], options);
      return { txHash, blockNumber: receipt.blockNumber };
    },

    /** Wait for a transaction sent before a restart. */
    async resume(txHash) {
      const receipt = await waitForReceipt(txHash);
      return { txHash, blockNumber: receipt.blockNumber };
    },

    async resumeMint(txHash) {
      return mintResult(txHash, await waitForReceipt(txHash));
    },

    /**
     * Before re-minting a product whose earlier attempt may have gone through,
     * look for an existing passport with the same productID (newest first).
     * Only scans small registries; returns null when not found.
     */
    async findMinted(productID, { maxScan = 300 } = {}) {
      const total = Number(await rpc.call((p) => readContract(p).totalMinted(), 'totalMinted'));
      for (let id = total - 1; id >= Math.max(0, total - maxScan); id -= 1) {
        const data = await rpc.call((p) => readContract(p).productData(BigInt(id)), 'productData');
        // Skip passports retired when an earlier product with the same ID was deleted.
        if (data.productID === productID && data.status !== 'Removed from registry') {
          return { txHash: null, tokenId: String(id), blockNumber: null, network: networkName, contractAddress, recovered: true };
        }
      }
      return null;
    },

    async health() {
      const [network, balance, code] = await Promise.all([
        rpc.call((p) => p.getNetwork(), 'getNetwork'),
        rpc.call((p) => p.getBalance(wallet.address), 'getBalance'),
        rpc.call((p) => p.getCode(contractAddress), 'getCode'),
      ]);
      return {
        chainId: Number(network.chainId),
        signerBalance: ethers.formatEther(balance),
        contractDeployed: code !== '0x',
        rpcUrls: rpc.urls.length,
      };
    },
  };
}

module.exports = { createChain, hashEmail };
