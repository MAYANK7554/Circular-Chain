import { STATUS } from './constants.js';

const DAY = 24 * 60 * 60 * 1000;

/** Products visible in a view: "dashboard" shows the user's own, "products" shows everything. */
export function scopeProducts(products, view, email) {
  if (view === 'products') return products;
  const me = email?.toLowerCase();
  return products.filter((p) => p.owner?.toLowerCase() === me);
}

export function filterAndSort(products, { filterStatus = 'all', searchQuery = '', sortBy = 'newest' } = {}) {
  let list = [...products];
  if (filterStatus !== 'all') {
    const f = filterStatus.toLowerCase();
    list = list.filter((p) => p.currentStatus?.toLowerCase().includes(f));
  }
  const q = searchQuery.trim().toLowerCase();
  if (q) {
    list = list.filter((p) =>
      [p.productID, p.name, p.currentStatus, p.owner].some((v) => v && String(v).toLowerCase().includes(q))
    );
  }
  const time = (p) => new Date(p.createdAt).getTime() || 0;
  if (sortBy === 'newest') list.sort((a, b) => time(b) - time(a));
  else if (sortBy === 'oldest') list.sort((a, b) => time(a) - time(b));
  else if (sortBy === 'status') list.sort((a, b) => (a.currentStatus || '').localeCompare(b.currentStatus || ''));
  return list;
}

/**
 * Dashboard statistics computed from real data only.
 * weeklyGrowth compares products registered in the last 7 days with the 7 days before.
 */
export function computeStats(products, now = Date.now()) {
  const count = (status) => products.filter((p) => p.currentStatus === status).length;
  const created = (p) => new Date(p.createdAt).getTime();
  const thisWeek = products.filter((p) => now - created(p) < 7 * DAY).length;
  const lastWeek = products.filter((p) => now - created(p) >= 7 * DAY && now - created(p) < 14 * DAY).length;
  let weeklyGrowth = null; // null = not computable (no products last week)
  if (lastWeek > 0) weeklyGrowth = Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
  return {
    totalProducts: products.length,
    likeNew: count(STATUS.LIKE_NEW),
    refurbished: count(STATUS.REFURBISH),
    recycled: count(STATUS.RECYCLE),
    pending: count(STATUS.PENDING),
    thisWeek,
    lastWeek,
    weeklyGrowth,
  };
}

/** Registrations per day for the last `days` days (oldest first). */
export function registrationsPerDay(products, days = 14, now = new Date()) {
  const end = new Date(now);
  end.setHours(0, 0, 0, 0);
  const buckets = [];
  for (let i = days - 1; i >= 0; i--) {
    const start = new Date(end.getTime() - i * DAY);
    buckets.push({ date: start, key: start.toDateString(), count: 0 });
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const p of products) {
    const d = new Date(p.createdAt);
    if (isNaN(d)) continue;
    d.setHours(0, 0, 0, 0);
    const bucket = byKey.get(d.toDateString());
    if (bucket) bucket.count++;
  }
  return buckets;
}

export function inquiryStats(inquiries, email) {
  const me = email?.toLowerCase();
  const received = inquiries.filter((i) => i.productOwner?.toLowerCase() === me);
  const sent = inquiries.filter((i) => i.buyerEmail?.toLowerCase() === me);
  const by = (list, status) => list.filter((i) => i.status === status).length;
  const decided = received.filter((i) => i.status !== 'pending').length;
  return {
    received: received.length,
    sent: sent.length,
    pendingReceived: by(received, 'pending'),
    acceptedReceived: by(received, 'accepted'),
    declinedReceived: by(received, 'declined'),
    acceptedSent: by(sent, 'accepted'),
    acceptanceRate: decided ? Math.round((by(received, 'accepted') / decided) * 100) : null,
  };
}

export function chainStats(products) {
  const by = (s) => products.filter((p) => (p.chain?.status || 'disabled') === s).length;
  return {
    confirmed: by('confirmed'),
    pending: by('pending'),
    failed: by('failed'),
    offChain: by('disabled'),
  };
}
