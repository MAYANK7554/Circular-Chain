'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { HttpError } = require('./validation');
const { createAuthMiddleware } = require('./auth');

const pkg = require('../package.json');

/**
 * Builds the Express app. Dependencies are injected so tests can supply an
 * in-memory repository and a fake token verifier.
 */
function createApp({ config, service, repo, chain, verifyIdToken, logger = console }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  const allowed = new Set(config.corsOrigins);
  app.use(
    cors({
      origin(origin, cb) {
        // Requests without an Origin header (mobile app, curl, server-to-server) are allowed;
        // they still need a valid Firebase token for anything private.
        if (!origin) return cb(null, true);
        const clean = origin.replace(/\/+$/, '');
        if (allowed.has(clean) || (config.corsOriginRegex && config.corsOriginRegex.test(clean))) {
          return cb(null, true);
        }
        return cb(new HttpError(403, `Origin ${origin} is not allowed`));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type'],
      maxAge: 600,
    })
  );

  app.use(express.json({ limit: '32kb' }));

  const limiter = (max, message) =>
    rateLimit({
      windowMs: config.rateLimit.windowMs,
      limit: max,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: message },
    });
  const apiLimiter = limiter(config.rateLimit.max, 'Too many requests, please slow down.');
  const writeLimiter = limiter(config.rateLimit.writeMax, 'Too many changes in a short time, please wait a moment.');
  const publicLimiter = limiter(config.rateLimit.publicMax, 'Too many requests, please slow down.');
  const writes = (req, res, next) => (req.method === 'GET' ? next() : writeLimiter(req, res, next));

  const requireAuth = createAuthMiddleware({
    verifyIdToken,
    requireVerifiedEmail: config.requireVerifiedEmail,
    logger,
  });

  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  // ----------------------------- public endpoints -----------------------------
  app.get('/', (_req, res) => {
    res.json({ name: 'CircularChain API', version: pkg.version, health: '/api/health' });
  });

  const healthHandler = wrap(async (req, res) => {
    const body = {
      status: repo.ready ? 'ok' : 'starting',
      version: pkg.version,
      uptimeSeconds: Math.round(process.uptime()),
      storage: { kind: repo.persistence.kind, durable: repo.persistence.durable },
      blockchain: chain.info(),
      time: new Date().toISOString(),
    };
    if (req.query.deep === 'true' && chain.enabled) {
      try {
        body.blockchain = { ...body.blockchain, ...(await chain.health()) };
      } catch (err) {
        body.blockchain = { ...body.blockchain, healthError: err.message };
      }
    }
    res.status(repo.ready ? 200 : 503).json(body);
  });
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  app.get('/api/config', (_req, res) => {
    // signer is the API wallet's public address (never the key).
    const { enabled, mode, network, contractAddress, explorerUrl, reason, signer } = chain.info();
    res.json({ blockchain: { enabled, mode, network, contractAddress, explorerUrl, reason, signer } });
  });

  app.get(
    '/api/public/passports/:id',
    publicLimiter,
    wrap(async (req, res) => {
      res.json(service.getPublicPassport(req.params.id));
    })
  );

  // ---------------------------- protected endpoints ---------------------------
  const api = express.Router();
  api.use(apiLimiter, requireAuth, writes);

  api.get('/me', (req, res) => res.json(req.user));

  // Products ("returns" kept as the path for compatibility with the mobile app)
  api.get('/returns', wrap(async (req, res) => res.json(service.listProducts(req.user, req.query))));
  api.post('/returns', wrap(async (req, res) => res.status(201).json(await service.createProduct(req.user, req.body))));
  api.get('/returns/:id', wrap(async (req, res) => res.json(service.getProduct(req.user, req.params.id))));
  api.put(
    '/returns/:id/status',
    wrap(async (req, res) => res.json(await service.updateStatus(req.user, req.params.id, req.body)))
  );
  api.post(
    '/returns/:id/transfer',
    wrap(async (req, res) => res.json(await service.transferProduct(req.user, req.params.id, req.body)))
  );
  api.post(
    '/returns/:id/anchor',
    wrap(async (req, res) => res.status(202).json(await service.retryAnchor(req.user, req.params.id)))
  );
  api.delete('/returns/:id', wrap(async (req, res) => res.json(await service.deleteProduct(req.user, req.params.id))));

  // Buying inquiries
  api.get('/buying-inquiries', wrap(async (req, res) => res.json(service.listInquiries(req.user))));
  api.post(
    '/buying-inquiries',
    wrap(async (req, res) => res.status(201).json(await service.createInquiry(req.user, req.body)))
  );
  const respond = wrap(async (req, res) => res.json(await service.respondToInquiry(req.user, req.params.id, req.body)));
  api.put('/buying-inquiries/:id', respond);
  api.patch('/buying-inquiries/:id', respond);

  // Notifications
  api.get('/notifications', wrap(async (req, res) => res.json(service.listNotifications(req.user))));
  api.post(
    '/notifications/read-all',
    wrap(async (req, res) => res.json(await service.markAllNotificationsRead(req.user)))
  );
  api.post(
    '/notifications/:id/read',
    wrap(async (req, res) => res.json(await service.markNotificationRead(req.user, req.params.id)))
  );

  // Partners
  api.get('/partners', wrap(async (req, res) => res.json(service.listPartners(req.user))));

  app.use('/api', api);

  // ------------------------------ errors / 404 -------------------------------
  app.use((req, _res, next) => next(new HttpError(404, `Route ${req.method} ${req.path} not found`)));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    let status = err.status || err.statusCode || 500;
    let message = err.message || 'Internal server error';
    if (err.type === 'entity.parse.failed') message = 'Request body is not valid JSON';
    if (err.type === 'entity.too.large') message = 'Request body is too large';
    if (status >= 500) {
      logger.error(`[error] ${req.method} ${req.originalUrl}:`, err);
      message = 'Internal server error';
      status = 500;
    }
    const body = { error: message };
    if (err.details) body.details = err.details;
    res.status(status).json(body);
  });

  return app;
}

module.exports = { createApp };
