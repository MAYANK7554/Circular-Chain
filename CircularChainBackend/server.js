'use strict';

require('dotenv/config');
const { loadConfig } = require('./src/config');
const { bootstrap } = require('./src/bootstrap');

// A failing RPC call deep inside a library must not take the whole API down;
// blockchain jobs record their own failures on the affected product.
process.on('unhandledRejection', (err) => {
  console.error('[unhandled rejection]', (err && (err.shortMessage || err.message)) || err);
});

async function main() {
  const config = loadConfig();
  const { app, repo, chain } = await bootstrap(config);

  const server = app.listen(config.port, config.host, () => {
    const counts = repo.counts();
    console.log(`CircularChain API listening on port ${config.port} (${config.nodeEnv})`);
    console.log(`  storage:    ${repo.persistence.kind}${repo.persistence.durable ? '' : ' (not durable)'}`);
    console.log(`  data:       ${counts.products} products, ${counts.inquiries} inquiries`);
    console.log(`  blockchain: ${chain.enabled ? `${chain.info().network} @ ${chain.info().contractAddress}` : chain.info().reason}`);
    console.log(`  CORS:       ${config.corsOrigins.join(', ')}${config.corsOriginRegex ? ` + /${config.corsOriginRegex.source}/` : ''}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, closing server`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('Failed to start CircularChain API:', err.message);
  process.exit(1);
});
