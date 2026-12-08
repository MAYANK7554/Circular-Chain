import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import "dotenv/config";

// Deployment credentials come from the environment only (never commit them).
// CHAIN_* names are shared with the API server; the older AMOY_RPC_URL /
// PRIVATE_KEY names are still accepted.
const RPC_URL = process.env.CHAIN_RPC_URL || process.env.AMOY_RPC_URL || "";
const PRIVATE_KEY = process.env.CHAIN_PRIVATE_KEY || process.env.PRIVATE_KEY || "";

const normalizedKey = PRIVATE_KEY && !PRIVATE_KEY.startsWith("0x") ? `0x${PRIVATE_KEY}` : PRIVATE_KEY;
const accounts = /^0x[0-9a-fA-F]{64}$/.test(normalizedKey) ? [normalizedKey] : [];

const config: HardhatUserConfig = {
  solidity: "0.8.24",
  networks: {
    amoy: {
      url: RPC_URL || "https://rpc-amoy.polygon.technology",
      chainId: 80002,
      accounts,
    },
    sepolia: {
      url: RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com",
      chainId: 11155111,
      accounts,
    },
  },
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY || "",
  },
};

export default config;
