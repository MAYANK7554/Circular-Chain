import axios from 'axios';
import { auth } from '../firebaseconfig';

/**
 * API base URL comes from VITE_API_URL at build time (set it in Vercel).
 * During `npm run dev` it falls back to the local API server.
 */
const configured = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_URL = configured || (import.meta.env.DEV ? 'http://localhost:3001' : '');
export const apiConfigured = Boolean(API_URL);

/**
 * Wake the API without waiting for it. Free hosting puts the server to sleep when
 * idle, so the site calls this once on load: by the time a visitor signs in or
 * opens a product, the server has usually finished starting.
 */
export function wakeServer() {
  if (!apiConfigured || typeof fetch !== 'function') return;
  fetch(`${API_URL}/api/health`, { method: 'GET', mode: 'cors', cache: 'no-store', keepalive: true }).catch(() => {});
}

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  // Free hosting tiers sleep when idle; the first request can take ~a minute.
  timeout: 70_000,
});

api.interceptors.request.use(async (config) => {
  if (!apiConfigured) {
    throw new axios.CanceledError('API URL is not configured (set VITE_API_URL)');
  }
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Retry once with a freshly minted token if the server says the session expired.
api.interceptors.response.use(undefined, async (error) => {
  const original = error.config;
  if (error.response?.status === 401 && original && !original._retried && auth.currentUser) {
    original._retried = true;
    const token = await auth.currentUser.getIdToken(true);
    original.headers.Authorization = `Bearer ${token}`;
    return api.request(original);
  }
  throw error;
});

/** Public (unauthenticated) client for shared passport pages. */
export const publicApi = axios.create({ baseURL: `${API_URL}/api/public`, timeout: 70_000 });

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (axios.isCancel(error)) return error.message || 'Request cancelled';
  const serverMessage = error?.response?.data?.error;
  if (serverMessage) return serverMessage;
  if (error?.response?.status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (error?.code === 'ECONNABORTED') {
    return 'The server took too long to respond. It may be waking up from sleep, so please try again in a moment.';
  }
  if (error?.code === 'ERR_NETWORK' || error?.message === 'Network Error') {
    return 'Cannot reach the CircularChain server. Check your connection and try again.';
  }
  return error?.message || fallback;
}
