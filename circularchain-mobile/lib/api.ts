import axios, { AxiosError } from 'axios';
import { auth } from '../firebaseConfig';

/**
 * Base URL of the CircularChain API. Set EXPO_PUBLIC_API_URL in
 * circularchain-mobile/.env (or in EAS build env) to your Render URL.
 * For a local API on your machine, use your computer's LAN address,
 * e.g. EXPO_PUBLIC_API_URL=http://192.168.1.6:3001 (never commit it).
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');

export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 70_000 });

api.interceptors.request.use(async (config) => {
  if (!API_URL) throw new Error('EXPO_PUBLIC_API_URL is not set. Add it to circularchain-mobile/.env and restart Expo.');
  const user = auth.currentUser;
  if (user) config.headers.Authorization = `Bearer ${await user.getIdToken()}`;
  return config;
});

export function errorMessage(error: unknown, fallback = 'Please check your connection and try again.'): string {
  const e = error as AxiosError<{ error?: string }>;
  if (e?.response?.data?.error) return e.response.data.error;
  if (e?.code === 'ECONNABORTED') return 'The server took too long to respond (it may be waking up). Please try again.';
  if (e?.message) return e.message;
  return fallback;
}
