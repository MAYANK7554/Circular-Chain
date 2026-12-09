export const STATUS = {
  PENDING: 'Returned - Pending Inspection',
  LIKE_NEW: 'Like New',
  REFURBISH: 'Needs Refurbishment',
  RECYCLE: 'Recycle',
};

/** Statuses for which other users may send a buying inquiry (mirrors the API). */
export const SELLABLE_STATUSES = [STATUS.LIKE_NEW, STATUS.REFURBISH];

export const FILTER_OPTIONS = [
  { value: 'all', label: 'All Status' },
  { value: 'like new', label: 'Like New' },
  { value: 'refurbishment', label: 'Refurbishment' },
  { value: 'recycle', label: 'Recycle' },
  { value: 'pending inspection', label: 'Pending Inspection' },
];

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'status', label: 'By Status' },
];

export const GITHUB_URL = 'https://github.com/MAYANK7554/Circular-Chain';
