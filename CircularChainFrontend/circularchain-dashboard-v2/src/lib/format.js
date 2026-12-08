export const formatDate = (dateString) => {
  if (!dateString) return 'Unknown Date';
  const date = new Date(dateString);
  return isNaN(date.getTime()) ? 'Unknown Date' : date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
};

export const formatShortDate = (dateString) => {
  if (!dateString) return '—';
  const date = new Date(dateString);
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
};

export const timeAgo = (dateString, now = Date.now()) => {
  const t = new Date(dateString).getTime();
  if (isNaN(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d}d ago` : formatShortDate(dateString);
};

export const getUrgencyColor = (urgency) => {
  switch (urgency) {
    case 'high':
      return 'red';
    case 'medium':
      return 'yellow';
    case 'low':
      return 'green';
    default:
      return 'gray';
  }
};

export const getStatusColor = (status) => {
  const s = status?.toLowerCase() || '';
  if (s === 'like new' || s === 'accepted') return 'green';
  if (s === 'needs refurbishment' || s === 'pending') return 'yellow';
  if (s === 'recycle' || s === 'declined') return 'red';
  return 'gray';
};

export const formatMoney = (value) =>
  value === null || value === undefined || value === ''
    ? null
    : `$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const sameEmail = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export const passportUrl = (id, origin = globalThis.location?.origin || '') =>
  `${origin}/?passport=${encodeURIComponent(id)}`;
