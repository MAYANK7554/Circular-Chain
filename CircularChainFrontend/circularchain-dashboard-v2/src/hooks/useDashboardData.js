import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { api, API_URL, apiConfigured, getErrorMessage } from '../lib/api';

const POLL_MS = 20_000;
const SLOW_HINT_MS = 6_000;

const initialStatus = { loading: true, error: null, slow: false, lastUpdated: null };

/**
 * Loads products, buying inquiries and notifications for the signed-in user
 * and keeps them fresh by polling while the tab is visible.
 */
export function useDashboardData(user, { autoRefresh = true, onNewNotifications } = {}) {
  const [products, setProducts] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [status, setStatus] = useState(initialStatus);

  const seenIds = useRef(null);
  const inFlight = useRef(false);
  const onNewRef = useRef(onNewNotifications);
  useEffect(() => {
    onNewRef.current = onNewNotifications;
  }, [onNewNotifications]);

  const refresh = useCallback(async () => {
    if (!apiConfigured) {
      setStatus({ ...initialStatus, loading: false, error: 'The API URL is not configured for this deployment (VITE_API_URL).' });
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    const slowTimer = setTimeout(() => setStatus((s) => ({ ...s, slow: true })), SLOW_HINT_MS);
    try {
      const [p, i, n] = await Promise.allSettled([
        api.get('/returns'),
        api.get('/buying-inquiries'),
        api.get('/notifications'),
      ]);
      if (p.status === 'fulfilled') setProducts(p.value.data);
      if (i.status === 'fulfilled') setInquiries(i.value.data);
      if (n.status === 'fulfilled') {
        const list = n.value.data;
        setNotifications(list);
        if (seenIds.current) {
          const fresh = list.filter((x) => !x.read && !seenIds.current.has(x.id));
          if (fresh.length) onNewRef.current?.(fresh);
        }
        seenIds.current = new Set(list.map((x) => x.id));
      }
      const failed = [p, i, n].find((r) => r.status === 'rejected');
      setStatus({
        loading: false,
        slow: false,
        error: failed ? getErrorMessage(failed.reason) : null,
        lastUpdated: new Date(),
      });
    } finally {
      clearTimeout(slowTimer);
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setProducts([]);
      setInquiries([]);
      setNotifications([]);
      setStatus(initialStatus);
      seenIds.current = null;
      return undefined;
    }
    refresh();
    if (!autoRefresh) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, autoRefresh, refresh]);

  const upsertProduct = useCallback((product) => {
    setProducts((list) => {
      const idx = list.findIndex((p) => p.id === product.id);
      if (idx === -1) return [product, ...list];
      const next = [...list];
      next[idx] = product;
      return next;
    });
  }, []);

  const removeProduct = useCallback((id) => setProducts((list) => list.filter((p) => p.id !== id)), []);

  const upsertInquiry = useCallback((inquiry) => {
    setInquiries((list) => {
      const idx = list.findIndex((i) => i.id === inquiry.id);
      if (idx === -1) return [inquiry, ...list];
      const next = [...list];
      next[idx] = inquiry;
      return next;
    });
  }, []);

  return {
    products,
    inquiries,
    notifications,
    setNotifications,
    status,
    refresh,
    upsertProduct,
    removeProduct,
    upsertInquiry,
  };
}

/** Public server configuration (blockchain mode, explorer URL). */
export function useApiConfig() {
  const [config, setConfig] = useState(null);
  useEffect(() => {
    if (!apiConfigured) return undefined;
    let cancelled = false;
    axios
      .get(`${API_URL}/api/config`, { timeout: 70_000 })
      .then((res) => !cancelled && setConfig(res.data))
      .catch(() => !cancelled && setConfig(null));
    return () => {
      cancelled = true;
    };
  }, []);
  return config;
}
