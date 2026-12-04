import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { cartApi } from '../api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await cartApi.get();
      setCart(res.data || null);
      setError('');
      return res.data;
    } catch (err) {
      setError(err.message || 'Unable to load cart');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh, isAuthenticated]);

  const run = useCallback(async (fn, successMessage = '') => {
    try {
      const res = await fn();
      // Backend mutators return a success envelope with no cart; reload for fresh data.
      await refresh();
      if (successMessage) window.dispatchEvent(new CustomEvent('af:toast', { detail: { type: 'success', message: successMessage } }));
      return res;
    } catch (err) {
      window.dispatchEvent(new CustomEvent('af:toast', { detail: { type: 'error', message: err.message || 'Cart update failed' } }));
      throw err;
    }
  }, [refresh]);

  const addItem = useCallback((foodId, quantity = 1) =>
    run(() => cartApi.add(foodId, quantity), 'Added to your cart'), [run]);

  const updateItem = useCallback((foodId, quantity) =>
    run(() => cartApi.update(foodId, quantity)), [run]);

  const removeItem = useCallback((foodId) =>
    run(() => cartApi.remove(foodId), 'Removed from cart'), [run]);

  const clearCart = useCallback(async () => {
    try { await cartApi.clear(); } catch { /* best effort */ }
    await refresh();
  }, [refresh]);

  const items = cart?.items || [];
  const count = Number(cart?.itemCount || items.reduce((s, i) => s + Number(i.quantity || 0), 0));
  const subtotal = Number(cart?.subtotal || items.reduce((s, i) => s + Number(i.line_total || 0), 0));

  const value = useMemo(() => ({
    cart, items, count, subtotal, loading, error,
    refresh, addItem, updateItem, removeItem, clearCart,
  }), [cart, items, count, subtotal, loading, error, refresh, addItem, updateItem, removeItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
};
