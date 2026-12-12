#!/usr/bin/env bash
# Runs the blockchain integration tests against a throwaway local Hardhat node:
# real transactions, auto-deploy, restart recovery and RPC failover.
set -euo pipefail
cd "$(dirname "$0")/.."

LOG="$(mktemp)"
./node_modules/.bin/hardhat node > "$LOG" 2>&1 &
NODE_PID=$!
trap 'kill "$NODE_PID" 2>/dev/null || true; rm -f "$LOG"' EXIT

for _ in $(seq 1 60); do
  grep -q "Private Key" "$LOG" && break
  sleep 1
done
KEY="$(grep -m1 "Private Key" "$LOG" | sed 's/.*: //')"
[ -n "$KEY" ] || { echo "Hardhat node did not start:"; cat "$LOG"; exit 1; }

export IT_CHAIN_RPC_URL=http://127.0.0.1:8545
export IT_CHAIN_PRIVATE_KEY="$KEY"
# chain.integration.test.js expects a contract deployed by the test wallet.
IT_CONTRACT_ADDRESS="$(node -e "
const { ethers } = require('ethers');
const { abi, bytecode } = require('./src/abi/ProductPassport.json');
(async () => {
  const wallet = new ethers.Wallet(process.env.IT_CHAIN_PRIVATE_KEY, new ethers.JsonRpcProvider(process.env.IT_CHAIN_RPC_URL));
  const contract = await new ethers.ContractFactory(abi, bytecode, wallet).deploy();
  await contract.waitForDeployment();
  console.log(await contract.getAddress());
  process.exit(0);
})();")"
export IT_CONTRACT_ADDRESS

# One file at a time: every file sends transactions from the same test wallet.
node --test --test-concurrency=1 api-tests/*.integration.test.js
