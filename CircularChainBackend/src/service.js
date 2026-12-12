'use strict';

const crypto = require('crypto');
const { HttpError, validate } = require('./validation');

const STATUS = {
  PENDING: 'Returned - Pending Inspection',
  LIKE_NEW: 'Like New',
  REFURBISH: 'Needs Refurbishment',
  RECYCLE: 'Recycle',
};
const SETTABLE_STATUSES = [STATUS.PENDING, STATUS.LIKE_NEW, STATUS.REFURBISH, STATUS.RECYCLE];
const SELLABLE_STATUSES = [STATUS.LIKE_NEW, STATUS.REFURBISH];
const SOURCES = ['manual', 'qr', 'mobile'];
const INQUIRY_RESPONSES = ['accepted', 'declined'];
const MAX_NOTIFICATIONS_PER_USER = 100;
// On-chain status given to the passport of a product deleted from the app.
const REMOVED_STATUS = 'Removed from registry';

const DEFAULT_RESPONSES = {
  accepted: 'Inquiry accepted! Please contact me to proceed.',
  declined: 'Thank you for your interest, but this item is not available.',
};

const newId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

function maskEmail(email) {
  if (!email || typeof email !== 'string' || !email.includes('@')) return email || null;
  const [local, domain] = email.split('@');
  const visible = local.slice(0, Math.min(2, Math.max(1, local.length - 1)));
  return `${visible}${'*'.repeat(Math.max(3, local.length - visible.length))}@${domain}`;
}

/**
 * Business rules for products, inquiries, notifications and partners.
 * Every method takes the authenticated actor ({ uid, email, name }) and
 * enforces authorization itself, so routes stay thin.
 */
function createService({ repo, chain, logger = console }) {
  // ---------- chain job queue (one transaction at a time, in order) ----------
  let chainQueue = Promise.resolve();
  function enqueueChain(label, job) {
    if (!chain || !chain.enabled) return;
    chainQueue = chainQueue
      .then(job)
      .catch((err) => logger.error(`[chain] ${label} failed:`, err.message || err));
  }

  async function patchProduct(id, mutate) {
    return repo.withLock(async () => {
      const current = repo.get('products', id);
      if (!current) return null;
      const next = structuredClone(current);
      mutate(next);
      next.updatedAt = now();
      return repo.save('products', next);
    });
  }

  function chainFailure(err) {
    const message = (err && (err.shortMessage || err.reason || err.message)) || 'Unknown error';
    return message.slice(0, 300);
  }

  // -------- minting (with the tx hash saved as soon as it is broadcast) --------
  const markMintSent = (productId) => (txHash) =>
    patchProduct(productId, (p) => {
      p.chain = { ...p.chain, pendingTxHash: txHash };
    });

  async function finishMint(productId, run) {
    try {
      const result = await run();
      await patchProduct(productId, (p) => {
        const { pendingTxHash, ...rest } = p.chain || {};
        p.chain = { ...rest, status: 'confirmed', ...result, error: null, anchoredAt: now() };
        const entry = p.history.find((h) => h.type === 'registered');
        if (entry) entry.chain = { status: 'confirmed', txHash: result.txHash };
      });
    } catch (err) {
      await patchProduct(productId, (p) => {
        p.chain = { ...p.chain, status: 'failed', error: chainFailure(err) };
        const entry = p.history.find((h) => h.type === 'registered');
        if (entry) entry.chain = { status: 'failed' };
      });
      throw err;
    }
    await syncLateStatus(productId);
  }

  /**
   * dedupe: the product may already have been minted by an earlier attempt
   * whose result was lost (retry, or a restart mid-transaction), so look on
   * the contract first instead of minting a second passport.
   */
  function scheduleMint(productId, { dedupe = false } = {}) {
    enqueueChain(`mint ${productId}`, async () => {
      const product = repo.get('products', productId);
      if (!product) return;
      await finishMint(productId, async () => {
        const existing = dedupe ? await chain.findMinted(product.productID) : null;
        return existing || chain.mint(product.productID, product.owner, { onSent: markMintSent(productId) });
      });
    });
  }

  function resumeMint(productId, txHash) {
    enqueueChain(`mint ${productId} (resume)`, async () => {
      if (!repo.get('products', productId)) return;
      await finishMint(productId, () => chain.resumeMint(txHash));
    });
  }

  // ------------- status / custody transactions for history entries -------------
  const markEntrySent = (productId, entryId) => (txHash) =>
    patchProduct(productId, (p) => {
      const e = p.history.find((h) => h.id === entryId);
      if (e) e.chain = { status: 'pending', txHash };
    });

  async function finishEntry(productId, entryId, run) {
    try {
      const { txHash } = await run();
      await patchProduct(productId, (p) => {
        const e = p.history.find((h) => h.id === entryId);
        if (e) e.chain = { status: 'confirmed', txHash };
      });
    } catch (err) {
      await patchProduct(productId, (p) => {
        const e = p.history.find((h) => h.id === entryId);
        if (e) e.chain = { ...(e.chain || {}), status: 'failed', error: chainFailure(err) };
      });
      throw err;
    }
  }

  /**
   * A passport anchored after the fact (e.g. via "anchor" on an older product)
   * is minted with the initial status. If the product has moved on since,
   * write its current status on-chain too and attach the tx to the latest
   * status entry, so the chain matches what the app shows.
   */
  async function syncLateStatus(productId) {
    const product = repo.get('products', productId);
    if (!product || product.chain?.status !== 'confirmed' || product.currentStatus === STATUS.PENDING) return;
    const latest = [...product.history].reverse().find((h) => h.type === 'status');
    if (!latest || latest.status !== product.currentStatus || ['confirmed', 'pending'].includes(latest.chain?.status)) return;
    await finishEntry(productId, latest.id, () =>
      chain.updateStatus(product.chain.tokenId, product.currentStatus, { onSent: markEntrySent(productId, latest.id) })
    );
  }

  function scheduleHistoryTx(productId, entryId, label, send) {
    enqueueChain(`${label} ${productId}`, async () => {
      const product = repo.get('products', productId);
      if (!product) return;
      if (product.chain?.status !== 'confirmed' || product.chain.tokenId === undefined) {
        await patchProduct(productId, (p) => {
          const e = p.history.find((h) => h.id === entryId);
          if (e) e.chain = { status: 'skipped', reason: 'Product passport is not on-chain' };
        });
        return;
      }
      await finishEntry(productId, entryId, () => send(product, { onSent: markEntrySent(productId, entryId) }));
    });
  }

  /**
   * Called once at startup. The chain queue lives in memory, so work that was
   * in flight when the server stopped would otherwise stay "pending" forever:
   * transactions that were already broadcast are awaited again by hash, mints
   * that were not are retried (checking the contract first), and status /
   * custody entries that never got a hash are marked failed.
   */
  async function recoverInterrupted() {
    const interrupted = 'Interrupted by a server restart before it was sent';
    let resumed = 0;
    for (const product of repo.all('products')) {
      for (const entry of product.history) {
        if (entry.chain?.status !== 'pending') continue;
        if (chain?.enabled && entry.chain.txHash) {
          const { txHash } = entry.chain;
          enqueueChain(`resume ${product.id}`, () => finishEntry(product.id, entry.id, () => chain.resume(txHash)));
          resumed += 1;
        } else {
          // (If the product is re-minted below, syncLateStatus re-sends its latest status.)
          await patchProduct(product.id, (p) => {
            const e = p.history.find((h) => h.id === entry.id);
            if (e) e.chain = { status: 'failed', error: interrupted };
          });
        }
      }
      if (product.chain?.status === 'pending') {
        if (!chain?.enabled) {
          await patchProduct(product.id, (p) => {
            p.chain = { ...p.chain, status: 'failed', error: 'Blockchain anchoring was turned off on the server' };
          });
        } else if (product.chain.pendingTxHash) {
          resumeMint(product.id, product.chain.pendingTxHash);
          resumed += 1;
        } else {
          scheduleMint(product.id, { dedupe: true });
          resumed += 1;
        }
      }
    }
    if (resumed) logger.log(`[chain] resuming ${resumed} interrupted blockchain job(s)`);
  }

  function initialChainState() {
    if (!chain || !chain.enabled) return { status: 'disabled' };
    return { status: 'pending', network: chain.info().network, contractAddress: chain.info().contractAddress };
  }

  // ---------------------------------- views ----------------------------------
  const isParticipant = (product, email) => !!email && (product.participants || []).includes(email);

  function productView(product, viewerEmail) {
    const { participants, ...rest } = product;
    const view = structuredClone(rest);
    if (isParticipant(product, viewerEmail)) return view;

    // Not an owner (past or present): hide other people's email addresses.
    view.owner = maskEmail(view.owner);
    view.scannedBy = maskEmail(view.scannedBy);
    view.history = view.history.map((h) => ({
      ...h,
      actor: h.type === 'registered' ? 'Registrar' : maskEmail(h.actor),
      status: h.type === 'transfer' ? 'Ownership transferred' : h.status,
      from: undefined,
      to: undefined,
    }));
    return view;
  }

  function publicPassportView(product) {
    return {
      id: product.id,
      productID: product.productID,
      name: product.name || null,
      currentStatus: product.currentStatus,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
      history: product.history.map((h) => ({
        type: h.type,
        status: h.type === 'transfer' ? 'Ownership transferred' : h.status,
        timestamp: h.timestamp,
        chain: h.chain ? { status: h.chain.status, txHash: h.chain.txHash || null } : undefined,
      })),
      chain: product.chain,
    };
  }

  // -------------------------------- products ---------------------------------
  function requireProduct(id) {
    const product = repo.get('products', id);
    if (!product) throw new HttpError(404, 'Product not found');
    return product;
  }

  function requireOwner(product, actor) {
    if (product.owner !== actor.email) {
      throw new HttpError(403, 'Only the current owner can do this');
    }
  }

  function listProducts(actor, query = {}) {
    let items = repo.all('products');
    if (query.productID) items = items.filter((p) => p.productID === String(query.productID).trim());
    if (query.mine === 'true') items = items.filter((p) => p.owner === actor.email);
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return items.map((p) => productView(p, actor.email));
  }

  function getProduct(actor, id) {
    return productView(requireProduct(id), actor.email);
  }

  async function createProduct(actor, body) {
    const input = validate(body, {
      productID: { type: 'string', required: true, min: 1, max: 100, singleLine: true, label: 'Product ID' },
      name: { type: 'string', max: 120, singleLine: true, label: 'Name' },
      notes: { type: 'string', max: 1000, label: 'Notes' },
      source: { type: 'string', enum: SOURCES, default: 'manual', label: 'Source' },
    });

    const product = await repo.withLock(async () => {
      const duplicate = repo.all('products').find((p) => p.productID === input.productID);
      if (duplicate) {
        throw new HttpError(409, `A passport for product ${input.productID} already exists`);
      }
      const timestamp = now();
      const doc = {
        id: newId(),
        productID: input.productID,
        name: input.name,
        notes: input.notes,
        source: input.source,
        owner: actor.email,
        scannedBy: actor.email,
        participants: [actor.email],
        createdAt: timestamp,
        updatedAt: timestamp,
        currentStatus: STATUS.PENDING,
        history: [
          {
            id: newId(),
            type: 'registered',
            status: STATUS.PENDING,
            timestamp,
            actor: actor.email,
            source: input.source,
          },
        ],
        chain: initialChainState(),
      };
      return repo.save('products', doc);
    });

    if (product.chain.status === 'pending') scheduleMint(product.id);
    return productView(product, actor.email);
  }

  async function updateStatus(actor, id, body) {
    const { newStatus } = validate(body, {
      newStatus: { type: 'string', required: true, enum: SETTABLE_STATUSES, label: 'Status' },
    });
    let entryId;
    const updated = await repo.withLock(async () => {
      const product = structuredClone(requireProduct(id));
      requireOwner(product, actor);
      if (product.currentStatus === newStatus) {
        throw new HttpError(409, `Product is already marked as ${newStatus}`);
      }
      entryId = newId();
      product.currentStatus = newStatus;
      product.updatedAt = now();
      product.history.push({
        id: entryId,
        type: 'status',
        status: newStatus,
        timestamp: product.updatedAt,
        actor: actor.email,
        chain: chain?.enabled ? { status: 'pending' } : undefined,
      });
      return repo.save('products', product);
    });
    if (chain?.enabled) {
      scheduleHistoryTx(id, entryId, 'status', (p, opts) => chain.updateStatus(p.chain.tokenId, newStatus, opts));
    }
    return productView(updated, actor.email);
  }

  async function closePendingInquiries(productId, reason, { acceptFor } = {}) {
    const pending = repo.all('inquiries').filter((i) => i.productId === productId && i.status === 'pending');
    for (const inquiry of pending) {
      const accepted = acceptFor && inquiry.buyerEmail === acceptFor;
      const next = {
        ...inquiry,
        status: accepted ? 'accepted' : 'declined',
        response: accepted ? 'Ownership of this product was transferred to you.' : reason,
        respondedAt: now(),
        closedAutomatically: true,
      };
      await repo.save('inquiries', next);
      await notify(inquiry.buyerEmail, {
        type: accepted ? 'inquiry_accepted' : 'inquiry_declined',
        title: accepted ? 'Inquiry accepted' : 'Inquiry closed',
        message: `${inquiry.productDetails.productID}: ${next.response}`,
        productId,
        inquiryId: inquiry.id,
      });
    }
  }

  async function transferProduct(actor, id, body) {
    const { newOwnerEmail } = validate(body, {
      newOwnerEmail: { type: 'email', required: true, label: 'New owner email' },
    });
    let entryId;
    const updated = await repo.withLock(async () => {
      const product = structuredClone(requireProduct(id));
      requireOwner(product, actor);
      if (newOwnerEmail === actor.email) {
        throw new HttpError(400, 'You already own this product');
      }
      entryId = newId();
      product.owner = newOwnerEmail;
      if (!product.participants.includes(newOwnerEmail)) product.participants.push(newOwnerEmail);
      product.updatedAt = now();
      product.history.push({
        id: entryId,
        type: 'transfer',
        status: `Transferred to ${newOwnerEmail}`,
        timestamp: product.updatedAt,
        actor: actor.email,
        from: actor.email,
        to: newOwnerEmail,
        chain: chain?.enabled ? { status: 'pending' } : undefined,
      });
      const saved = await repo.save('products', product);
      await closePendingInquiries(id, 'Automatically closed: ownership of this product was transferred.', {
        acceptFor: newOwnerEmail,
      });
      await notify(newOwnerEmail, {
        type: 'product_received',
        title: 'Product transferred to you',
        message: `${actor.email} transferred ${product.productID} to you.`,
        productId: id,
      });
      return saved;
    });
    if (chain?.enabled) {
      scheduleHistoryTx(id, entryId, 'transfer', (p, opts) => chain.transferCustody(p.chain.tokenId, newOwnerEmail, opts));
    }
    return productView(updated, actor.email);
  }

  async function deleteProduct(actor, id) {
    const deleted = await repo.withLock(async () => {
      const product = requireProduct(id);
      requireOwner(product, actor);
      await repo.delete('products', id);
      await closePendingInquiries(id, 'Automatically closed: the owner removed this product.');
      return product;
    });
    if (chain?.enabled && deleted.chain?.status === 'confirmed') {
      enqueueChain(`delete ${id}`, () => chain.updateStatus(deleted.chain.tokenId, REMOVED_STATUS));
    } else if (chain?.enabled && deleted.chain?.status === 'pending') {
      // The mint is still queued or in flight. Jobs run in order, so by the time this
      // runs the mint has finished; look its passport up and mark it removed too.
      enqueueChain(`delete ${id}`, async () => {
        const minted = await chain.findMinted(deleted.productID);
        if (minted) await chain.updateStatus(minted.tokenId, REMOVED_STATUS);
      });
    }
    return { message: 'Product deleted successfully', product: productView(deleted, actor.email) };
  }

  async function retryAnchor(actor, id) {
    const product = requireProduct(id);
    requireOwner(product, actor);
    if (!chain?.enabled) throw new HttpError(409, 'Blockchain anchoring is not configured on this server');
    if (product.chain?.status === 'confirmed') throw new HttpError(409, 'Product is already anchored on-chain');
    if (product.chain?.status === 'pending') throw new HttpError(409, 'Anchoring is already in progress');
    const updated = await patchProduct(id, (p) => {
      p.chain = { ...initialChainState(), error: null };
    });
    // A failed attempt may still have minted on-chain; check before minting again.
    scheduleMint(id, { dedupe: product.chain?.status === 'failed' });
    return productView(updated, actor.email);
  }

  // -------------------------------- inquiries --------------------------------
  const inquiryVisibleTo = (inquiry, email) => inquiry.buyerEmail === email || inquiry.productOwner === email;

  function listInquiries(actor) {
    return repo
      .all('inquiries')
      .filter((i) => inquiryVisibleTo(i, actor.email))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async function createInquiry(actor, body) {
    const input = validate(body, {
      productId: { type: 'string', required: true, max: 100, label: 'Product' },
      buyerName: { type: 'string', required: true, max: 100, singleLine: true, label: 'Your name' },
      buyerPhone: {
        type: 'string',
        max: 30,
        pattern: /^[0-9+()\-.\s]{5,30}$/,
        patternMessage: 'Phone number may only contain digits, spaces and + ( ) - .',
        label: 'Phone number',
      },
      message: { type: 'string', required: true, min: 5, max: 2000, label: 'Message' },
      offerPrice: { type: 'number', min: 0, max: 1e9, label: 'Offer price' },
      urgency: { type: 'string', enum: ['low', 'medium', 'high'], default: 'medium', label: 'Urgency' },
    });
    const { productId } = input;

    const inquiry = await repo.withLock(async () => {
      const product = requireProduct(productId);
      if (product.owner === actor.email) throw new HttpError(400, 'You cannot send an inquiry for your own product');
      if (!SELLABLE_STATUSES.includes(product.currentStatus)) {
        throw new HttpError(409, 'This product is not available for purchase');
      }
      const duplicate = repo
        .all('inquiries')
        .find((i) => i.productId === productId && i.buyerEmail === actor.email && i.status === 'pending');
      if (duplicate) throw new HttpError(409, 'You already have a pending inquiry for this product');

      const doc = {
        id: newId(),
        productId,
        productOwner: product.owner,
        buyerEmail: actor.email,
        buyerName: input.buyerName,
        buyerPhone: input.buyerPhone,
        message: input.message,
        offerPrice: input.offerPrice,
        urgency: input.urgency,
        status: 'pending',
        response: null,
        respondedAt: null,
        createdAt: now(),
        productDetails: { productID: product.productID, currentStatus: product.currentStatus },
      };
      await repo.save('inquiries', doc);
      await notify(product.owner, {
        type: 'inquiry_received',
        title: 'New buying inquiry',
        message: `${input.buyerName} sent an inquiry for ${product.productID}.`,
        productId,
        inquiryId: doc.id,
      });
      return doc;
    });
    return inquiry;
  }

  async function respondToInquiry(actor, id, body) {
    const input = validate(body, {
      status: { type: 'string', required: true, enum: INQUIRY_RESPONSES, label: 'Status' },
      response: { type: 'string', max: 1000, label: 'Response' },
    });
    return repo.withLock(async () => {
      const inquiry = repo.get('inquiries', id);
      if (!inquiry || !inquiryVisibleTo(inquiry, actor.email)) throw new HttpError(404, 'Inquiry not found');
      if (inquiry.productOwner !== actor.email) {
        throw new HttpError(403, 'Only the product owner can respond to this inquiry');
      }
      if (inquiry.status !== 'pending') throw new HttpError(409, `Inquiry was already ${inquiry.status}`);
      const next = {
        ...inquiry,
        status: input.status,
        response: input.response || DEFAULT_RESPONSES[input.status],
        respondedAt: now(),
      };
      await repo.save('inquiries', next);
      await notify(inquiry.buyerEmail, {
        type: input.status === 'accepted' ? 'inquiry_accepted' : 'inquiry_declined',
        title: input.status === 'accepted' ? 'Inquiry accepted' : 'Inquiry declined',
        message: `${inquiry.productDetails.productID}: ${next.response}`,
        productId: inquiry.productId,
        inquiryId: inquiry.id,
      });
      return next;
    });
  }

  // ------------------------------ notifications ------------------------------
  // Must be called while holding the repository lock.
  async function notify(recipient, { type, title, message, productId = null, inquiryId = null }) {
    const doc = { id: newId(), recipient, type, title, message, productId, inquiryId, read: false, createdAt: now() };
    await repo.save('notifications', doc);
    const mine = repo
      .all('notifications')
      .filter((n) => n.recipient === recipient)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    for (const old of mine.slice(MAX_NOTIFICATIONS_PER_USER)) await repo.delete('notifications', old.id);
    return doc;
  }

  function listNotifications(actor) {
    return repo
      .all('notifications')
      .filter((n) => n.recipient === actor.email)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ recipient, ...n }) => n);
  }

  async function markNotificationRead(actor, id) {
    return repo.withLock(async () => {
      const n = repo.get('notifications', id);
      if (!n || n.recipient !== actor.email) throw new HttpError(404, 'Notification not found');
      if (!n.read) await repo.save('notifications', { ...n, read: true });
      return { ok: true };
    });
  }

  async function markAllNotificationsRead(actor) {
    return repo.withLock(async () => {
      let updated = 0;
      for (const n of repo.all('notifications')) {
        if (n.recipient === actor.email && !n.read) {
          await repo.save('notifications', { ...n, read: true });
          updated++;
        }
      }
      return { updated };
    });
  }

  // -------------------------------- partners ---------------------------------
  function listPartners(actor) {
    const me = actor.email;
    const partners = new Map();
    const touch = (email, field, timestamp, product) => {
      if (!email || email === me) return;
      const p = partners.get(email) || {
        email,
        productsSent: 0,
        productsReceived: 0,
        inquiriesSent: 0,
        inquiriesReceived: 0,
        acceptedDeals: 0,
        products: new Set(),
        lastInteraction: null,
      };
      p[field]++;
      if (product) p.products.add(product);
      if (!p.lastInteraction || timestamp > p.lastInteraction) p.lastInteraction = timestamp;
      partners.set(email, p);
    };

    for (const product of repo.all('products')) {
      if (!isParticipant(product, me)) continue;
      for (const h of product.history) {
        if (h.type !== 'transfer') continue;
        if (h.from === me) touch(h.to, 'productsSent', h.timestamp, product.productID);
        if (h.to === me) touch(h.from, 'productsReceived', h.timestamp, product.productID);
      }
    }
    for (const i of repo.all('inquiries')) {
      const pid = i.productDetails?.productID;
      if (i.buyerEmail === me) touch(i.productOwner, 'inquiriesSent', i.createdAt, pid);
      if (i.productOwner === me) touch(i.buyerEmail, 'inquiriesReceived', i.createdAt, pid);
      if (i.status === 'accepted' && (i.buyerEmail === me || i.productOwner === me)) {
        const other = i.buyerEmail === me ? i.productOwner : i.buyerEmail;
        if (partners.has(other)) partners.get(other).acceptedDeals++;
      }
    }
    return [...partners.values()]
      .map((p) => ({ ...p, products: [...p.products] }))
      .sort((a, b) => (b.lastInteraction || '').localeCompare(a.lastInteraction || ''));
  }

  // --------------------------------- public ----------------------------------
  function getPublicPassport(id) {
    return publicPassportView(requireProduct(id));
  }

  return {
    listProducts,
    getProduct,
    createProduct,
    updateStatus,
    transferProduct,
    deleteProduct,
    retryAnchor,
    listInquiries,
    createInquiry,
    respondToInquiry,
    listNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    listPartners,
    getPublicPassport,
    recoverInterrupted,
    /** Resolves when all queued blockchain jobs have finished (used by tests). */
    chainIdle: () => chainQueue,
  };
}

module.exports = { createService };
