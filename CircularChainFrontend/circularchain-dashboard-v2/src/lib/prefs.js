export const DEFAULT_PREFS = {
  defaultSort: 'newest',
  defaultFilter: 'all',
  autoRefresh: true,
  notificationToasts: true,
  listLayout: 'table', // 'table' or 'cards' on wide screens
};

const key = (uid) => `circularchain:prefs:${uid || 'anon'}`;

export function loadPrefs(uid, storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(key(uid));
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_PREFS };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(uid, prefs, storage = globalThis.localStorage) {
  try {
    storage?.setItem(key(uid), JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}
