import { ethers, network } from "hardhat";

/**
 * Deploys ProductPassport.
 *
 *   npx hardhat run scripts/deploy.ts --network amoy
 *
 * Requires CHAIN_RPC_URL (optional for amoy, a public RPC is the default) and
 * CHAIN_PRIVATE_KEY in CircularChainBackend/.env. Use a dedicated testnet
 * wallet: the same key is what the API server uses to sign transactions.
 */
async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) {
    throw new Error("No deployer account. Set CHAIN_PRIVATE_KEY in CircularChainBackend/.env");
  }
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Network:  ${network.name} (chainId ${network.config.chainId ?? "local"})`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance:  ${ethers.formatEther(balance)}`);
  if (balance === 0n) {
    throw new Error("Deployer has no funds. Get testnet tokens from a faucet first.");
  }

  const passport = await ethers.deployContract("ProductPassport");
  await passport.waitForDeployment();
  const tx = passport.deploymentTransaction();

  console.log(`\nProductPassport deployed to: ${passport.target}`);
  if (tx) console.log(`Deployment tx: ${tx.hash}`);
  console.log(`\nSet CONTRACT_ADDRESS=${passport.target} on the API server.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
