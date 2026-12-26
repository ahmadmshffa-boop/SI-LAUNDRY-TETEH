const TOKEN_KEY = 'teteh_os_token';
const USER_KEY = 'teteh_os_user';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') ||
  (import.meta.env.DEV ? '/api/v1' : 'http://localhost:5000/api/v1');

export class ApiError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR', errors = [], meta = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.meta = meta;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export const tokenStorage = {
  getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  },
  setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
  },
  getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setUser(user) {
    try {
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch {
      // ignore storage errors
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      // ignore storage errors
    }
  }
};

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      qs.append(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

async function parseErrorResponse(res) {
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  const message =
    payload?.message ||
    (res.status === 401
      ? 'Sesi Anda telah berakhir. Silakan login kembali.'
      : res.status === 403
      ? 'Anda tidak memiliki izin untuk mengakses fitur ini.'
      : `Permintaan gagal dengan status ${res.status}`);

  const code = payload?.meta?.code || (res.status === 401 ? 'UNAUTHORIZED' : 'API_ERROR');
  const errors = Array.isArray(payload?.meta?.errors) ? payload.meta.errors : [];

  return new ApiError(message, {
    status: res.status,
    code,
    errors,
    meta: payload?.meta || null
  });
}

async function request(path, { method = 'GET', body, params, auth = true, headers = {} } = {}) {
  const url = `${API_BASE_URL}${path}${buildQuery(params)}`;
  const reqHeaders = { ...headers };

  if (body !== undefined && !(body instanceof FormData)) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = tokenStorage.getToken();
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server API. Pastikan backend Express berjalan dan konfigurasi API URL sesuai.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  }

  if (!res.ok) {
    const err = await parseErrorResponse(res);
    if (
      auth &&
      (res.status === 401 || err.code === 'ACCOUNT_INACTIVE') &&
      typeof unauthorizedHandler === 'function'
    ) {
      unauthorizedHandler(err);
    }
    throw err;
  }

  const json = await res.json();
  return json;
}

export const healthApi = {
  check() {
    return request('/health', { auth: false });
  }
};

export const authApi = {
  login({ identifier, password }) {
    return request('/auth/login', {
      method: 'POST',
      auth: false,
      body: { identifier, password }
    });
  },
  me() {
    return request('/auth/me');
  },
  logout() {
    return request('/auth/logout', { method: 'POST' });
  },
  requestPasswordReset({ email }) {
    return request('/auth/forgot-password', {
      method: 'POST',
      auth: false,
      body: { email }
    });
  },
  verifyResetToken({ email, token }) {
    return request('/auth/verify-reset-token', {
      method: 'POST',
      auth: false,
      body: { email, token }
    });
  },
  resetPassword({ email, token, password, confirmPassword }) {
    return request('/auth/reset-password', {
      method: 'POST',
      auth: false,
      body: { email, token, password, confirmPassword }
    });
  }
};

export const accountApi = {
  list(params = {}) {
    return request('/admin/accounts', { params });
  },
  create(payload) {
    return request('/admin/accounts', { method: 'POST', body: payload });
  },
  detail(id) {
    return request(`/admin/accounts/${id}`);
  },
  update(id, payload) {
    return request(`/admin/accounts/${id}`, { method: 'PUT', body: payload });
  },
  updateStatus(id, status) {
    return request(`/admin/accounts/${id}/status`, {
      method: 'PATCH',
      body: { status }
    });
  },
  resetPassword(id, payload) {
    return request(`/admin/accounts/${id}/reset-password`, {
      method: 'PATCH',
      body: payload
    });
  }
};

export const dashboardApi = {
  summary() {
    return request('/dashboard/summary');
  }
};

export const customerApi = {
  list(params = {}) {
    return request('/customers', { params });
  },
  detail(id) {
    return request(`/customers/${id}`);
  },
  create(payload) {
    return request('/customers', { method: 'POST', body: payload });
  },
  update(id, payload) {
    return request(`/customers/${id}`, { method: 'PUT', body: payload });
  },
  remove(id) {
    return request(`/customers/${id}`, { method: 'DELETE' });
  }
};

export const serviceApi = {
  list(params = {}) {
    return request('/services', { params });
  },
  create(payload) {
    return request('/services', { method: 'POST', body: payload });
  },
  update(id, payload) {
    return request(`/services/${id}`, { method: 'PUT', body: payload });
  },
  updateStatus(id, active) {
    return request(`/services/${id}/status`, {
      method: 'PATCH',
      body: { active }
    });
  },
  remove(id) {
    return request(`/services/${id}`, { method: 'DELETE' });
  }
};

export const transactionApi = {
  list(params = {}) {
    return request('/transactions', { params });
  },
  detail(id) {
    return request(`/transactions/${id}`);
  },
  create(payload) {
    return request('/transactions', { method: 'POST', body: payload });
  },
  updateStatus(id, { status, note }) {
    return request(`/transactions/${id}/status`, {
      method: 'PATCH',
      body: { status, note }
    });
  },
  updatePayment(id, { paymentStatus, paymentMethod }) {
    return request(`/transactions/${id}/payment`, {
      method: 'PATCH',
      body: { paymentStatus, paymentMethod }
    });
  }
};

export const trackingApi = {
  lookup(code) {
    return request(`/tracking/${encodeURIComponent(code.trim())}`, { auth: false });
  }
};

export const reportApi = {
  getTransactions(params = {}) {
    return request('/reports/transactions', { params });
  },
  async exportCsv(params = {}, filename = 'laporan-laundry.csv') {
    const url = `${API_BASE_URL}/reports/transactions/export${buildQuery(params)}`;
    const token = tokenStorage.getToken();
    let res;
    try {
      res = await fetch(url, {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
    } catch {
      throw new ApiError(
        'Tidak dapat terhubung ke server API. Pastikan backend Express berjalan dan konfigurasi API URL sesuai.',
        { status: 0, code: 'NETWORK_ERROR' }
      );
    }

    if (!res.ok) {
      const err = await parseErrorResponse(res);
      if (
        (res.status === 401 || err.code === 'ACCOUNT_INACTIVE') &&
        typeof unauthorizedHandler === 'function'
      ) {
        unauthorizedHandler(err);
      }
      throw err;
    }

    const blob = await res.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(downloadUrl);
  }
};

export const settingsApi = {
  getStore() {
    return request('/settings/store');
  },
  updateStore(payload) {
    return request('/settings/store', { method: 'PUT', body: payload });
  }
};

export const notificationApi = {
  sendWhatsapp(payload) {
    return request('/notifications/whatsapp', { method: 'POST', body: payload });
  }
};
