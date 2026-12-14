import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from '../lib/api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => { tokenStore.clear(); setUser(null); }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) { setReady(true); return; }
    api('/auth/me').then((d) => setUser(d.user)).catch(() => tokenStore.clear()).finally(() => setReady(true));
  }, [logout]);

  const login = useCallback(async ({ email, password, remember }) => {
    const d = await api('/auth/login', { method: 'POST', body: { email, password, remember }, auth: false });
    tokenStore.set(d.token, remember);
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async (payload) => {
    const d = await api('/auth/register', { method: 'POST', body: payload, auth: false });
    tokenStore.set(d.token, true);
    setUser(d.user);
    return d.user;
  }, []);

  const refreshUser = useCallback(() => api('/auth/me').then((d) => setUser(d.user)), []);

  const value = useMemo(() => ({ user, ready, login, register, logout, refreshUser }), [user, ready, login, register, logout, refreshUser]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
