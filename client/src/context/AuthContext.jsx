import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api';
import { storage } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => storage.getUser());
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);

  const clear = useCallback(() => {
    storage.clearAuth();
    setUser(null);
    setAddresses([]);
  }, []);

  const refreshMe = useCallback(async () => {
    if (!storage.getToken()) { setLoading(false); return null; }
    try {
      const res = await authApi.me();
      const nextUser = res.data?.user || null;
      setUser(nextUser);
      setAddresses(res.data?.addresses || []);
      if (nextUser) storage.setUser(nextUser);
      return nextUser;
    } catch {
      clear();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clear]);

  useEffect(() => {
    refreshMe();
    const onExpired = () => clear();
    window.addEventListener('af:session-expired', onExpired);
    return () => window.removeEventListener('af:session-expired', onExpired);
  }, [refreshMe, clear]);

  const persistSession = useCallback((data) => {
    if (data?.accessToken) storage.setToken(data.accessToken);
    if (data?.refreshToken) storage.setRefresh(data.refreshToken);
    const nextUser = data?.user || null;
    setUser(nextUser);
    storage.setUser(nextUser);
    return nextUser;
  }, []);

  const login = useCallback(async (identifier, password) => {
    const res = await authApi.login(identifier, password);
    persistSession(res.data);
    await refreshMe();
    return res;
  }, [persistSession, refreshMe]);

  const register = useCallback(async (payload) => {
    const res = await authApi.register(payload);
    persistSession(res.data);
    await refreshMe();
    return res;
  }, [persistSession, refreshMe]);

  const logout = useCallback(async () => {
    const refreshToken = storage.getRefresh();
    try { await authApi.logout(refreshToken); } catch { /* local logout still succeeds */ }
    clear();
  }, [clear]);

  const updateProfile = useCallback(async (payload) => {
    const res = await authApi.updateProfile(payload);
    if (res.data?.user) { setUser(res.data.user); storage.setUser(res.data.user); }
    return res;
  }, []);

  const changePassword = useCallback((currentPassword, newPassword) =>
    authApi.changePassword(currentPassword, newPassword), []);

  const updateAvatar = useCallback((avatarUrl) => {
    const next = { ...(storage.getUser() || {}), avatar_url: avatarUrl || null };
    setUser(next);
    storage.setUser(next);
  }, []);

  const forgotPassword = useCallback((identifier) => authApi.forgotPassword(identifier), []);
  const resetPassword = useCallback((token, newPassword) => authApi.resetPassword(token, newPassword), []);

  const value = useMemo(() => ({
    user, addresses, isAuthenticated: Boolean(user), loading, role: user?.role || null,
    login, register, logout, refreshMe, updateProfile, changePassword, updateAvatar, forgotPassword, resetPassword,
    setAddresses,
  }), [user, addresses, loading, login, register, logout, refreshMe, updateProfile, changePassword, updateAvatar, forgotPassword, resetPassword]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
