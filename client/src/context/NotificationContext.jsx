import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL, storage } from '../api/client';
import { notificationApi } from '../api';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);
const ORDER_EVENTS = [
  'order:created', 'order:status', 'order:updated', 'order:assigned',
  'order:assignment-updated', 'order:payment', 'delivery:assigned', 'delivery:accepted',
  'delivery:location', 'customer:location',
];

export function NotificationProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const listeners = useRef(new Set());

  const load = useCallback(async () => {
    if (!isAuthenticated) { setNotifications([]); setUnreadCount(0); return; }
    try {
      const res = await notificationApi.list();
      setNotifications(res.data || []);
      setUnreadCount(Number(res.meta?.unreadCount || 0));
    } catch { /* non-critical */ }
  }, [isAuthenticated]);

  useEffect(() => { load(); }, [load, user?.id]);

  useEffect(() => {
    const token = storage.getToken();
    if (!token) { setSocket(null); setConnected(false); return undefined; }
    const s = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });
    s.on('connect', () => {
      setConnected(true);
      s.emit('notifications:subscribe');
    });
    s.on('disconnect', () => setConnected(false));
    s.on('notification', (payload) => {
      setNotifications((prev) => [payload, ...prev.filter((n) => n.id !== payload?.id)].slice(0, 100));
      if (!payload?.is_read) setUnreadCount((n) => n + 1);
      window.dispatchEvent(new CustomEvent('af:toast', {
        detail: { type: 'info', message: `${payload?.title || 'Notification'}: ${payload?.message || ''}` },
      }));
    });
    ORDER_EVENTS.forEach((event) => s.on(event, (payload) => {
      listeners.current.forEach((fn) => { try { fn(event, payload); } catch { /* ignore */ } });
    }));
    setSocket(s);
    return () => { s.removeAllListeners(); s.disconnect(); setSocket(null); setConnected(false); };
  }, [tokenOf(user)]);

  const subscribeOrder = useCallback((key) => {
    if (key != null) socket?.emit('order:subscribe', String(key));
  }, [socket]);
  const unsubscribeOrder = useCallback((key) => {
    if (key != null) socket?.emit('order:unsubscribe', String(key));
  }, [socket]);
  const onOrderEvent = useCallback((fn) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  const markRead = useCallback(async (id) => {
    try {
      await notificationApi.markRead(id);
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, is_read: 1 } : n));
      setUnreadCount((n) => Math.max(0, n - 1));
    } catch { /* non-critical */ }
  }, []);
  const markAllRead = useCallback(async () => {
    try {
      await notificationApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch { /* non-critical */ }
  }, []);

  const value = useMemo(() => ({
    socket, connected, notifications, unreadCount, load,
    subscribeOrder, unsubscribeOrder, onOrderEvent, markRead, markAllRead,
  }), [socket, connected, notifications, unreadCount, load, subscribeOrder, unsubscribeOrder, onOrderEvent, markRead, markAllRead]);

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

function tokenOf(user) { return storage.getToken() || user?.id || 'guest'; }

export const useNotifications = () => {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
};
