'use strict';

const { ethers } = require('ethers');
const { abi } = require('./abi/ProductPassport.json');

const hashEmail = (email) => ethers.keccak256(ethers.toUtf8Bytes(String(email).trim().toLowerCase()));

/**
 * Real on-chain anchoring through the ProductPassport contract.
 *
 * Enabled only when CHAIN_RPC_URL, CHAIN_PRIVATE_KEY and CONTRACT_ADDRESS are
 * all set (CONTRACT_ADDRESS can come from the automatic deploy in chain-setup.js). When disabled the API stores records off-chain and reports
 * chain.status = "disabled"; it never invents transaction hashes.
 */
function createChain(chainConfig, logger = console) {
  const { rpcUrl, privateKey, contractAddress, networkName, explorerUrl, confirmations } = chainConfig;
  const missing = [];
  if (!rpcUrl) missing.push('CHAIN_RPC_URL');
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
  let contract;
  try {
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    wallet = new ethers.Wallet(privateKey, provider);
    contract = new ethers.Contract(contractAddress, abi, new ethers.NonceManager(wallet));
  } catch (err) {
    logger.error('[chain] invalid configuration:', err.message);
    return {
      enabled: false,
      info: () => ({ enabled: false, mode: 'off-chain', reason: `Invalid configuration: ${err.message}` }),
    };
  }

  const baseInfo = {
    enabled: true,
    mode: 'on-chain',
    network: networkName,
    contractAddress,
    explorerUrl,
    signer: wallet.address,
  };

  async function send(method, args) {
    const tx = await contract[method](...args);
    const receipt = await tx.wait(confirmations);
    if (!receipt || receipt.status !== 1) throw new Error(`Transaction ${tx.hash} reverted`);
    return { tx, receipt };
  }

  return {
    enabled: true,
    info: () => baseInfo,

    async mint(productID, ownerEmail) {
      const { tx, receipt } = await send('mintPassportFor', [productID, hashEmail(ownerEmail)]);
      let tokenId = null;
      for (const log of receipt.logs) {
        try {
          const parsed = contract.interface.parseLog(log);
          if (parsed && parsed.name === 'PassportMinted') tokenId = parsed.args.tokenId.toString();
        } catch {
          /* not our event */
        }
      }
      if (tokenId === null) throw new Error(`Mint ${tx.hash} confirmed but no PassportMinted event was found`);
      return {
        txHash: tx.hash,
        tokenId,
        blockNumber: receipt.blockNumber,
        network: networkName,
        contractAddress,
      };
    },

    async updateStatus(tokenId, status) {
      const { tx, receipt } = await send('updateStatus', [BigInt(tokenId), status]);
      return { txHash: tx.hash, blockNumber: receipt.blockNumber };
    },

    async transferCustody(tokenId, newOwnerEmail) {
      const { tx, receipt } = await send('transferCustody', [BigInt(tokenId), hashEmail(newOwnerEmail)]);
      return { txHash: tx.hash, blockNumber: receipt.blockNumber };
    },

    async health() {
      const [network, balance, code] = await Promise.all([
        wallet.provider.getNetwork(),
        wallet.provider.getBalance(wallet.address),
        wallet.provider.getCode(contractAddress),
      ]);
      return {
        chainId: Number(network.chainId),
        signerBalance: ethers.formatEther(balance),
        contractDeployed: code !== '0x',
      };
    },
  };
}

module.exports = { createChain, hashEmail };
