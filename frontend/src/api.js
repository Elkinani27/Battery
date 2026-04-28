/**
 * api.js — Centralized API utility for all backend communication.
 * Handles JWT token management, error handling, and base URL configuration.
 */

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

/**
 * Get the stored JWT token.
 */
function getToken() {
  return localStorage.getItem('battery_token');
}
function getRefreshToken() {
  return localStorage.getItem('battery_refresh_token');
}

export function setToken(token, refreshToken) {
  localStorage.setItem('battery_token', token);
  if (refreshToken) {
    localStorage.setItem('battery_refresh_token', refreshToken);
  }
}

export function removeToken() {
  localStorage.removeItem('battery_token');
  localStorage.removeItem('battery_refresh_token');
}

let refreshTokenPromise = null;

/**
 * Core fetch wrapper with auth headers and error handling.
 */
async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const config = {
    ...options,
    headers,
  };

  // Convert body to JSON if it's an object
  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  
  const response = await fetch(url, config);

  // Handle 401 — attempt token refresh
  if (response.status === 401) {
    if (endpoint === '/auth/login') {
      // Do nothing here for login endpoint — let it fall through to normal error handling
    } else {
      const refreshToken = getRefreshToken();
      if (refreshToken && endpoint !== '/auth/refresh') {
        
        if (!refreshTokenPromise) {
          refreshTokenPromise = fetch(`${API_BASE}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh_token: refreshToken })
          }).then(async refreshRes => {
            if (!refreshRes.ok) throw new Error('Refresh failed');
            const authData = await refreshRes.json();
            setToken(authData.access_token, authData.refresh_token);
            return authData.access_token;
          }).finally(() => {
            refreshTokenPromise = null; // Reset single flight lock
          });
        }

        try {
          const newAccessToken = await refreshTokenPromise;
          // Retry original request with new token
          headers.Authorization = `Bearer ${newAccessToken}`;
          config.headers = headers;
          const retryRes = await fetch(url, config);
          if (retryRes.status === 204) return null;
          if (retryRes.ok) return retryRes.json();
        } catch (err) {
          // Fall back to logout
        }
      }
      
      // If we get here, refresh failed or doesn't exist
      removeToken();
      localStorage.removeItem('battery_user');
      window.location.href = '/login';
      throw new Error('انتهت صلاحية الجلسة — يرجى تسجيل الدخول مجدداً');
    }
  }

  // Handle non-OK responses
  if (!response.ok) {
    let errorMsg = `خطأ ${response.status}`;
    try {
      const errorData = await response.json();
      const detail = errorData.detail;
      if (typeof detail === 'string') {
        errorMsg = detail;
      } else if (Array.isArray(detail)) {
        // Pydantic validation errors: [{msg, loc, type}, ...]
        errorMsg = detail.map(e => e.msg || JSON.stringify(e)).join('، ');
      } else if (detail) {
        errorMsg = JSON.stringify(detail);
      }
    } catch {
      // ignore parse errors
    }
    throw new Error(errorMsg);
  }

  // Handle 204 No Content
  if (response.status === 204) return null;

  return response.json();
}

// ── Convenience methods ──────────────────────────────────
export const api = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),
  post: (endpoint, data) => request(endpoint, { method: 'POST', body: data }),
  put: (endpoint, data) => request(endpoint, { method: 'PUT', body: data }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
};

// ── Auth API ─────────────────────────────────────────────
export const authApi = {
  login: (username, pin_code) =>
    api.post('/auth/login', { username, pin_code }),
};

// ── Dashboard API ────────────────────────────────────────
export const dashboardApi = {
  getStats: () => api.get('/dashboard/stats'),
  getSummary: () => api.get('/finance/dashboard-summary'), // Base Balance Sheet
};

// ── Inventory API ────────────────────────────────────────
export const inventoryApi = {
  // Chemistry
  getChemistry: () => api.get('/inventory/chemistry'),
  // Categories
  getCategories: () => api.get('/inventory/categories'),
  createCategory: (data) => api.post('/inventory/categories', data),
  updateCategory: (id, data) => api.put(`/inventory/categories/${id}`, data),
  deleteCategory: (id) => api.delete(`/inventory/categories/${id}`),
  // Units
  getUnits: () => api.get('/inventory/units'),
  createUnit: (data) => api.post('/inventory/units', data),
  deleteUnit: (id) => api.delete(`/inventory/units/${id}`),
  // Cells
  getCells: (activeOnly = true) => api.get(`/inventory/cells?active_only=${activeOnly}`),
  createCell: (data) => api.post('/inventory/cells', data),
  getCell: (id) => api.get(`/inventory/cells/${id}`),
  updateCell: (id, data) => api.put(`/inventory/cells/${id}`, data),
  // Materials
  getMaterials: (activeOnly = true) => api.get(`/inventory/materials?active_only=${activeOnly}`),
  createMaterial: (data) => api.post('/inventory/materials', data),
  getMaterial: (id) => api.get(`/inventory/materials/${id}`),
  updateMaterial: (id, data) => api.put(`/inventory/materials/${id}`, data),
  // Transactions
  getTransactions: (skip = 0, limit = 50, filters = {}) => {
    let url = `/inventory/transactions?skip=${skip}&limit=${limit}`;
    if (filters.cell_model_id) url += `&cell_model_id=${filters.cell_model_id}`;
    if (filters.material_id) url += `&material_id=${filters.material_id}`;
    if (filters.txn_type) url += `&txn_type=${filters.txn_type}`;
    return api.get(url);
  },
  getItemPurchases: (itemType, itemId) => {
    const key = itemType === 'cell' ? 'cell_model_id' : 'material_id';
    return api.get(`/inventory/transactions?${key}=${itemId}&txn_type=purchase&limit=200`);
  },
  getItemBatches: (itemType, itemId, activeOnly = false) => {
    const key = itemType === 'cell' ? 'cell_model_id' : 'material_id';
    return api.get(`/inventory/batches?${key}=${itemId}&active_only=${activeOnly}`);
  },
  createTransaction: (data) => api.post('/inventory/transactions', data),
};

// ── Orders API ───────────────────────────────────────────
export const ordersApi = {
  list: (skip = 0, limit = 50, statusFilter, customerId) => {
    let url = `/orders/?skip=${skip}&limit=${limit}`;
    if (statusFilter) url += `&status_filter=${statusFilter}`;
    if (customerId) url += `&customer_id=${customerId}`;
    return api.get(url);
  },
  create: (data) => api.post('/orders', data),
  get: (id) => api.get(`/orders/${id}`),
  update: (id, data) => api.put(`/orders/${id}`, data),
  // Payments
  addPayment: (id, data) => api.post(`/orders/${id}/payment`, data),
  getPayments: (id) => api.get(`/orders/${id}/payments`),
  // Material Consumption (BOM)
  consumeMaterials: (id, data) => api.post(`/orders/${id}/consume-materials`, data),
  getBOM: (id) => api.get('/orders/' + id + '/bom'),
};

// ── Customers API ────────────────────────────────────────
export const customersApi = {
  list: (skip = 0, limit = 100, search) => {
    let url = `/customers/?skip=${skip}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return api.get(url);
  },
  create: (data) => api.post('/customers', data),
  get: (id) => api.get(`/customers/${id}`),
  update: (id, data) => api.put(`/customers/${id}`, data),
  addContactLog: (id, data) => api.post(`/customers/${id}/contact-logs`, data),
  getContactLogs: (id) => api.get(`/customers/${id}/contact-logs`),
  addFeedback: (id, data) => api.post(`/customers/${id}/feedbacks`, data),
  getFeedbacks: (id) => api.get(`/customers/${id}/feedbacks`),
};

// ── Finance API ──────────────────────────────────────────
export const financeApi = {
  getCashTransactions: (skip = 0, limit = 50) => api.get(`/finance/cash?skip=${skip}&limit=${limit}`),
  createCashTransaction: (data) => api.post('/finance/cash', data),
  getExpenses: (skip = 0, limit = 50) => api.get(`/finance/expenses?skip=${skip}&limit=${limit}`),
  createExpense: (data) => api.post('/finance/expenses', data),
  getDailyCash: () => api.get('/finance/daily-cash/today'),
  closeDailyDrawer: (data) => api.post('/finance/daily-cash/close', data),
  transferCash: (data) => api.post('/finance/transfer', data),
  
  // Salaries
  listSalaries: (month) => api.get('/finance/salaries' + (month ? `?month=${month}` : '')),
  paySalary: (data) => api.post('/finance/salary', data),
  
  // Overhead Expenses
  getOverhead: (month) => {
    let url = '/finance/distribution/overhead';
    if (month) url += `?month=${month}`;
    return api.get(url);
  },
  createOverhead: (data) => api.post('/finance/distribution/overhead', data),

  // Partners Base
  getPartners: (activeOnly = true) => api.get(`/finance/partners?active_only=${activeOnly}`),
  createPartner: (data) => api.post('/finance/partners', data),
  getPartner: (id) => api.get(`/finance/partners/${id}`),
  updatePartner: (id, data) => api.put(`/finance/partners/${id}`, data),
  deletePartner: (id) => api.delete(`/finance/partners/${id}`),
  
  // Partners Financials (6 Operations)
  injectCapital: (id, data) => api.post(`/finance/partners/${id}/capital`, data),
  reduceCapital: (id, data) => api.post(`/finance/partners/${id}/reduce-capital`, data),
  payPartnerSalary: (id, data) => api.post(`/finance/partners/${id}/salary`, data),
  personalWithdrawal: (id, data) => api.post(`/finance/partners/${id}/personal`, data),
  advanceWithdrawal: (id, data) => api.post(`/finance/partners/${id}/advance`, data),
  getPartnerStatement: (id) => api.get(`/finance/partners/${id}/statement`),

  // Distribution
  getDistributionConfig: () => api.get('/finance/distribution/config'),
  createDistributionConfig: (data) => api.post('/finance/distribution/config', data),
  calculateDistribution: (period_id) => {
    let url = '/finance/distribution/calculate';
    if (period_id) url += `?period_id=${period_id}`;
    return api.get(url);
  },
  approveDistribution: (data, period_id) => {
    let url = '/finance/distribution/approve';
    if (period_id) url += `?period_id=${period_id}`;
    return api.post(url, data);
  },
  getDistributionHistory: () => api.get('/finance/distribution/history'),
  getReserveHistory: () => api.get('/finance/distribution/reserve'),
  getReserveBalance: () => api.get('/finance/distribution/reserve/balance'),
};

// ── Invoices API ─────────────────────────────────────────
export const invoicesApi = {
  list: (status, orderId) => {
    let url = '/invoices';
    const params = [];
    if (status) params.push(`status=${status}`);
    if (orderId) params.push(`order_id=${orderId}`);
    if (params.length) url += '?' + params.join('&');
    return api.get(url);
  },
  create: (data) => api.post('/invoices', data),
  get: (id) => api.get(`/invoices/${id}`),
  addPayment: (id, data) => api.post(`/invoices/${id}/payments`, data),
};

// ── Points API ───────────────────────────────────────────
export const pointsApi = {
  // Catalog
  getCatalog: (activeOnly = true) => api.get(`/points/catalog?active_only=${activeOnly}`),
  createCatalogEntry: (data) => api.post('/points/catalog', data),
  // Logs
  getLogs: (workerId, isApproved) => {
    let url = '/points/logs';
    const params = [];
    if (workerId) params.push(`worker_id=${workerId}`);
    if (isApproved !== undefined) params.push(`is_approved=${isApproved}`);
    if (params.length) url += '?' + params.join('&');
    return api.get(url);
  },
  logTask: (data) => api.post('/points/logs', data),
  approveLog: (id) => api.post(`/points/logs/${id}/approve`),
};

// ── Fixed Assets API ─────────────────────────────────────
export const fixedAssetsApi = {
  list: (status = 'active') => api.get(`/fixed-assets?status=${status}`),
  create: (data) => api.post('/fixed-assets', data),
  get: (id) => api.get(`/fixed-assets/${id}`),
  depreciate: (id, data) => {
    let url = `/fixed-assets/${id}/depreciate?entry_date=${data.entry_date}`;
    if (data.period_id) url += `&period_id=${data.period_id}`;
    return api.post(url);
  },
};

// ── Suppliers API ────────────────────────────────────────
export const suppliersApi = {
  list: (activeOnly = true) => api.get(`/suppliers?active_only=${activeOnly}`),
  create: (data) => api.post('/suppliers', data),
  get: (id) => api.get(`/suppliers/${id}`),
  update: (id, data) => api.put(`/suppliers/${id}`, data),
  getLedger: (id) => api.get(`/suppliers/${id}/ledger`),
  getBalance: (id) => api.get(`/suppliers/${id}/balance`),
  makePayment: (id, data) => api.post(`/suppliers/${id}/payment`, data),
};

// ── Warranty API ─────────────────────────────────────────
export const warrantyApi = {
  list: (status) => api.get('/warranty' + (status ? `?status=${status}` : '')),
  create: (data) => api.post('/warranty', data),
  update: (id, data) => api.put(`/warranty/${id}`, data),
};

// ── Equipment API ────────────────────────────────────────
export const equipmentApi = {
  list: () => api.get('/equipment'),
  create: (data) => api.post('/equipment', data),
};

// ── QA API ───────────────────────────────────────────────
export const qaApi = {
  listCellTests: () => api.get('/qa/cell-tests'),
  createCellTest: (data) => api.post('/qa/cell-tests', data),
  listPackTests: () => api.get('/qa/pack-tests'),
  createPackTest: (data) => api.post('/qa/pack-tests', data),
  listScrap: () => api.get('/qa/scrap'),
  createScrap: (data) => api.post('/qa/scrap', data),
};

// ── Templates API ────────────────────────────────────────
export const templatesApi = {
  list: (activeOnly = true) => api.get(`/templates?active_only=${activeOnly}`),
  get: (id) => api.get(`/templates/${id}`),
  create: (data) => api.post('/templates', data),
  delete: (id) => api.delete(`/templates/${id}`),
};

// ── Tasks API ────────────────────────────────────────────
export const tasksApi = {
  list: (statusFilter, assignedTo) => {
    let url = '/tasks';
    const params = [];
    if (statusFilter) params.push(`status_filter=${statusFilter}`);
    if (assignedTo) params.push(`assigned_to=${assignedTo}`);
    if (params.length) url += '?' + params.join('&');
    return api.get(url);
  },
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  delete: (id) => api.delete(`/tasks/${id}`),
};

// ── Settings API ─────────────────────────────────────────
export const settingsApi = {
  getWorkers: () => api.get('/settings/workers'),
  createWorker: (data) => api.post('/settings/workers', data),
  updateWorker: (id, data) => api.put(`/settings/workers/${id}`, data),
  resetPassword: (id, newPin) => api.put(`/settings/workers/${id}/password`, { new_pin_code: newPin }),
  deleteWorker: (id) => api.delete(`/settings/workers/${id}`),
  getAppSettings: () => api.get('/settings/app'),
  updateAppSetting: (key, value) => api.put(`/settings/app/${key}`, { value }),
  getRepairPresets: () => api.get('/settings/repair-presets'),
  createRepairPreset: (data) => api.post('/settings/repair-presets', data),
  updateRepairPreset: (id, data) => api.put(`/settings/repair-presets/${id}`, data),
  deleteRepairPreset: (id) => api.delete(`/settings/repair-presets/${id}`),
};

// ── Calculator ──────────────────────────────────────────
export const calculatorApi = {
  calculate: (data) => api.post('/calculator/calculate', data),
  price: (data) => api.post('/calculator/price', data),
};
