'use strict';

// Prints the wallet address for CHAIN_PRIVATE_KEY so you can fund it from a faucet.
require('dotenv/config');
const { ethers } = require('ethers');

const raw = process.env.CHAIN_PRIVATE_KEY || process.env.PRIVATE_KEY;
if (!raw) {
  console.error('Set CHAIN_PRIVATE_KEY in CircularChainBackend/.env first.');
  process.exit(1);
}
try {
  const wallet = new ethers.Wallet(raw.startsWith('0x') ? raw : `0x${raw}`);
  console.log('Signer address:', wallet.address);
} catch {
  console.error('CHAIN_PRIVATE_KEY is not a valid private key.');
  process.exit(1);
}
