import { get, post, put, patch, del, API_URL } from './client';

export { API_URL };

export const authApi = {
  register: (payload) => post('/auth/register', payload),
  login: (identifier, password) => post('/auth/login', { identifier, password }),
  logout: (refreshToken) => post('/auth/logout', refreshToken ? { refreshToken } : {}),
  me: () => get('/auth/me'),
  updateProfile: (payload) => put('/auth/me', payload),
  changePassword: (currentPassword, newPassword) => post('/auth/change-password', { currentPassword, newPassword }),
  uploadAvatar: (avatar) => post('/auth/avatar', { avatar }),
  forgotPassword: (identifier) => post('/auth/forgot-password', { identifier }),
  resetPassword: (token, newPassword) => post('/auth/reset-password', { token, newPassword }),
};

export const addressApi = {
  list: () => get('/addresses'),
  create: (payload) => post('/addresses', payload),
  update: (id, payload) => put(`/addresses/${id}`, payload),
  remove: (id) => del(`/addresses/${id}`),
  setDefault: (id) => post(`/addresses/${id}/default`),
};

export const areasApi = {
  list: () => get('/delivery-areas'),
  check: (area) => get('/delivery-areas/check', { area }),
  get: (name) => get(`/delivery-areas/${encodeURIComponent(name)}`),
  update: (name, payload) => put(`/delivery-areas/${encodeURIComponent(name)}`, payload),
  stats: (name) => get(`/delivery-areas/${encodeURIComponent(name)}/stats`),
};

export const categoryApi = {
  list: (activeOnly = true) => get('/categories', activeOnly ? undefined : { active: 'false' }),
  get: (idOrSlug) => get(`/categories/${encodeURIComponent(idOrSlug)}`),
  create: (payload) => post('/categories', payload),
  update: (id, payload) => put(`/categories/${id}`, payload),
  remove: (id) => del(`/categories/${id}`),
};

export const foodApi = {
  list: (params) => get('/foods', params),
  popular: () => get('/foods/popular'),
  get: (idOrSlug) => get(`/foods/${encodeURIComponent(idOrSlug)}`),
  create: (payload) => post('/foods', payload),
  update: (id, payload) => put(`/foods/${id}`, payload),
  patch: (id, payload) => patch(`/foods/${id}`, payload),
  remove: (id) => del(`/foods/${id}`),
};

export const cartApi = {
  get: () => get('/cart'),
  add: (foodId, quantity = 1) => post('/cart/items', { foodId, quantity }),
  update: (foodId, quantity) => put(`/cart/items/${foodId}`, { quantity }),
  remove: (foodId) => del(`/cart/items/${foodId}`),
  clear: () => del('/cart'),
};

export const orderApi = {
  create: (payload) => post('/orders', payload),
  mine: (params) => get('/orders/my', params),
  tracking: (key) => get(`/orders/tracking/${encodeURIComponent(key)}`),
  locations: (key) => get(`/orders/locations/${encodeURIComponent(key)}`),
  get: (key) => get(`/orders/${encodeURIComponent(key)}`),
  invoiceUrl: (key) => `${API_URL}/orders/${encodeURIComponent(key)}/invoice`,
  cancel: (id, reason) => post(`/orders/${id}/cancel`, reason ? { reason } : {}),
  review: (id, payload) => post(`/orders/${id}/review`, payload),
};

export const paymentApi = {
  methods: () => get('/payments/methods'),
  list: (params) => get('/payments', params),
  summary: () => get('/payments/summary'),
  sandboxConfirm: (orderId) => post(`/payments/${orderId}/sandbox-confirm`),
};

export const couponApi = {
  validate: (code, subtotal) => post('/coupons/validate', { code, subtotal }),
  list: () => get('/coupons'),
  create: (payload) => post('/coupons', payload),
  update: (id, payload) => put(`/coupons/${id}`, payload),
  remove: (id) => del(`/coupons/${id}`),
};

export const notificationApi = {
  list: (unread = false) => get('/notifications', unread ? { unread: 'true' } : undefined),
  markRead: (id) => post(`/notifications/${id}/read`),
  markAllRead: () => post('/notifications/read-all'),
};

export const reviewApi = {
  list: (foodId) => get('/reviews', foodId ? { food_id: foodId } : undefined),
  all: () => get('/reviews/all'),
  approve: (id, approved = true) => post(`/reviews/${id}/approve`, { approved }),
  remove: (id) => del(`/reviews/${id}`),
};

export const adminApi = {
  dashboard: () => get('/admin/dashboard'),
  salesReport: (params) => get('/admin/reports/sales', params),
  areaReport: () => get('/admin/reports/areas'),
  orders: (params) => get('/admin/orders', params),
  order: (id) => get(`/admin/orders/${id}`),
  updateStatus: (id, status, note) => patch(`/admin/orders/${id}/status`, { status, note }),
  assignRider: (id, riderId, notes) => post(`/admin/orders/${id}/assign-rider`, { riderId, notes }),
  updatePayment: (id, paymentStatus) => patch(`/admin/orders/${id}/payment`, { payment_status: paymentStatus }),
  customers: (params) => get('/admin/customers', params),
  customer: (id) => get(`/admin/customers/${id}`),
  toggleCustomer: (id, isActive) => patch(`/admin/customers/${id}`, { is_active: isActive ? 1 : 0 }),
  staff: () => get('/admin/staff'),
  createStaff: (payload) => post('/admin/staff', payload),
  updateStaff: (id, payload) => patch(`/admin/staff/${id}`, payload),
  deactivateStaff: (id) => del(`/admin/staff/${id}`),
  riders: () => get('/admin/riders'),
  createRider: (payload) => post('/admin/riders', payload),
  updateRider: (id, payload) => patch(`/admin/riders/${id}`, payload),
  deactivateRider: (id) => del(`/admin/riders/${id}`),
  inventory: () => get('/admin/inventory'),
  updateInventory: (id, payload) => patch(`/admin/inventory/${id}`, payload),
  settings: () => get('/admin/settings'),
  saveSettings: (payload) => put('/admin/settings', payload),
  auditLogs: (params) => get('/admin/audit-logs', params),
};

export const riderApi = {
  me: () => get('/rider/me'),
  orders: () => get('/rider/orders'),
  history: () => get('/rider/history'),
  order: (id) => get(`/rider/orders/${id}`),
  accept: (id) => post(`/rider/orders/${id}/accept`),
  updateStatus: (id, status, note) => patch(`/rider/orders/${id}/status`, { status, note }),
  delivered: (id, note) => post(`/rider/orders/${id}/delivered`, note ? { note } : {}),
  availability: (isAvailable) => patch('/rider/availability', { is_available: isAvailable }),
};

export const settingsApi = { get: () => get('/settings') };
export const contactApi = { send: (payload) => post('/contact', payload) };
