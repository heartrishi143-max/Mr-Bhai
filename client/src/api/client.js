import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
export const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000').replace(/\/$/, '');

const TOKEN_KEY = 'af_access_token';
const REFRESH_KEY = 'af_refresh_token';
const USER_KEY = 'af_user';
const SESSION_KEY = 'af_session_id';

export const storage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (token) => token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  setRefresh: (token) => token ? localStorage.setItem(REFRESH_KEY, token) : localStorage.removeItem(REFRESH_KEY),
  getUser: () => { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; } },
  setUser: (user) => user ? localStorage.setItem(USER_KEY, JSON.stringify(user)) : localStorage.removeItem(USER_KEY),
  getSessionId: () => {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = (globalThis.crypto?.randomUUID?.() || `s-${Date.now()}-${Math.random().toString(36).slice(2)}`);
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  },
  clearAuth: () => { storage.setToken(null); storage.setRefresh(null); storage.setUser(null); },
};

const api = axios.create({ baseURL: API_URL, timeout: 25000 });

api.interceptors.request.use((config) => {
  const token = storage.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers['x-session-id'] = storage.getSessionId();
  return config;
});

let refreshing = null;

async function refreshAccessToken() {
  const refreshToken = storage.getRefresh();
  if (!refreshToken) throw new Error('No refresh token');
  if (!refreshing) {
    refreshing = axios.post(`${API_URL}/auth/refresh`, { refreshToken }, { timeout: 15000 })
      .then((res) => {
        const data = res.data?.data || {};
        storage.setToken(data.accessToken);
        storage.setRefresh(data.refreshToken);
        if (data.user) storage.setUser(data.user);
        return data.accessToken;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config || {};
    const status = error.response?.status;
    const url = original.url || '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/refresh');
    if (status === 401 && !original._retry && !isAuthCall && storage.getRefresh()) {
      original._retry = true;
      try {
        const token = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        storage.clearAuth();
        window.dispatchEvent(new CustomEvent('af:session-expired'));
      }
    }
    if (status === 401 && !isAuthCall && !storage.getRefresh()) {
      storage.clearAuth();
      window.dispatchEvent(new CustomEvent('af:session-expired'));
    }
    return Promise.reject(error);
  },
);

/** Unwraps the backend envelope {success,message,data,...} and throws a friendly Error. */
export async function request(method, path, options = {}) {
  const { body, params, headers, responseType } = options;
  try {
    const res = await api.request({ method, url: path, data: body, params, headers, responseType });
    if (responseType) return res.data;
    const payload = res.data;
    if (payload && payload.success === false) throw new Error(payload.message || 'Request failed');
    return payload;
  } catch (err) {
    if (err.response?.data?.message) {
      const e = new Error(err.response.data.message);
      e.code = err.response.data.code;
      e.status = err.response.status;
      e.details = err.response.data.details;
      throw e;
    }
    if (err.code === 'ERR_NETWORK') throw new Error('Cannot connect to the Mr Bhai server. Please try again.');
    throw err;
  }
}

export const get = (path, params) => request('get', path, { params });
export const post = (path, body, options) => request('post', path, { body, ...options });
export const put = (path, body) => request('put', path, { body });
export const patch = (path, body) => request('patch', path, { body });
export const del = (path, body) => request('delete', path, { body });

export default api;
