import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const Ctx = createContext(null);
export const useCart = () => useContext(Ctx);

const EMPTY = { items: [], summary: { count: 0, selectedLines: 0, totalLines: 0, partnerCount: 0, normalTotal: 0, payable: 0, saving: 0, savingPercent: 0, foodKg: 0, co2Kg: 0 } };

export function CartProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [cart, setCart] = useState(EMPTY);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) { setCart(EMPTY); return; }
    setLoading(true);
    api('/cart').then(setCart).catch(() => {}).finally(() => setLoading(false));
  }, [user]);

  // Semua aksi keranjang: kirim ke server, lalu pakai keadaan resmi dari server.
  const run = useCallback(async (path, opts, okMessage) => {
    try {
      const next = await api(path, opts);
      setCart(next);
      if (okMessage) toast(okMessage, 'success');
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  }, [toast]);

  const actions = useMemo(() => ({
    add: (product, qty = 1) => run('/cart/items', { method: 'POST', body: { productId: product.id, qty } }, `${product.name} masuk keranjang`),
    setQty: (id, qty) => run(`/cart/items/${id}`, { method: 'PATCH', body: { qty } }),
    setSelected: (id, selected) => run(`/cart/items/${id}`, { method: 'PATCH', body: { selected } }),
    selectAll: (selected, partnerId) => run('/cart/select', { method: 'POST', body: { selected, partnerId } }),
    remove: (id) => run(`/cart/items/${id}`, { method: 'DELETE' }),
    removeSelected: () => run('/cart?selected=true', { method: 'DELETE' }),
    reload: () => api('/cart').then(setCart),
  }), [run]);

  const totals = useMemo(() => {
    const all = cart.items;
    return {
      qty: all.reduce((s, i) => s + i.qty, 0),
      payable: all.reduce((s, i) => s + i.product.price * i.qty, 0),
      saving: all.reduce((s, i) => s + (i.product.normalPrice - i.product.price) * i.qty, 0),
    };
  }, [cart.items]);

  const qtyOf = useCallback((id) => cart.items.find((i) => i.productId === id)?.qty || 0, [cart.items]);

  return <Ctx.Provider value={{ ...cart, loading, totals, qtyOf, ...actions }}>{children}</Ctx.Provider>;
}
