'use strict';

const { ethers } = require('ethers');
const { abi, bytecode } = require('./abi/ProductPassport.json');
const { createRpc, parseRpcUrls } = require('./rpc');

const settingsId = (chainId) => `chain-${chainId}`;

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function deployPassport(wallet) {
  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  const tx = contract.deploymentTransaction();
  return { contractAddress: await contract.getAddress(), txHash: tx ? tx.hash : null };
}

/**
 * Finds the contract address to use when CHAIN_PRIVATE_KEY is set but
 * CONTRACT_ADDRESS is not:
 *   1. a contract this same wallet deployed earlier on this chain (remembered
 *      in the `settings` collection), if it still has code; otherwise
 *   2. deploys a new ProductPassport with that wallet and remembers it.
 *
 * The API wallet must own the contract (all writes are onlyOwner), so the
 * server deploying it itself avoids a separate manual deploy step.
 * Never throws: on failure it returns the config with `setupError`, and the
 * API keeps running off-chain with that reason shown in /api/config.
 */
async function resolveChainConfig(chainConfig, repo, logger = console, { deploy = deployPassport, timeoutMs = 120_000 } = {}) {
  const { rpcUrl, privateKey, contractAddress, autoDeploy } = chainConfig;
  if (contractAddress || !rpcUrl || !privateKey || autoDeploy === false) return chainConfig;

  let rpc;
  try {
    rpc = createRpc(parseRpcUrls(rpcUrl), { chainId: chainConfig.chainId, logger });
    const wallet = new ethers.Wallet(privateKey);

    const result = await withTimeout(
      (async () => {
        const { chainId } = await rpc.call((p) => p.getNetwork(), 'getNetwork');
        const id = settingsId(chainId);
        const saved = repo.get('settings', id);
        if (saved && saved.deployer === wallet.address) {
          const code = await rpc.call((p) => p.getCode(saved.contractAddress), 'getCode');
          if (code !== '0x') {
            logger.log(`[chain] using ProductPassport ${saved.contractAddress} deployed earlier by ${wallet.address}`);
            return saved.contractAddress;
          }
        }

        const balance = await rpc.call((p) => p.getBalance(wallet.address), 'getBalance');
        if (balance === 0n) {
          throw new Error(`wallet ${wallet.address} has no funds; get free testnet tokens from a faucet, then restart the API`);
        }

        logger.log(`[chain] deploying ProductPassport from ${wallet.address} (chain ${chainId})...`);
        const deployed = await deploy(wallet.connect(rpc.current()));
        await repo.save('settings', {
          id,
          contractAddress: deployed.contractAddress,
          txHash: deployed.txHash,
          chainId: Number(chainId),
          deployer: wallet.address,
          deployedAt: new Date().toISOString(),
        });
        logger.log(`[chain] ProductPassport deployed at ${deployed.contractAddress} (tx ${deployed.txHash})`);
        return deployed.contractAddress;
      })(),
      timeoutMs,
      'Contract setup'
    );
    return { ...chainConfig, contractAddress: result };
  } catch (err) {
    const message = (err && (err.shortMessage || err.message)) || String(err);
    logger.error(`[chain] contract auto-deploy failed: ${message}`);
    return { ...chainConfig, setupError: message.slice(0, 300) };
  } finally {
    if (rpc) rpc.destroy();
  }
}

module.exports = { resolveChainConfig, deployPassport };
