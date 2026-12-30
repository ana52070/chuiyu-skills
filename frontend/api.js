/**
 * Relative-path API client for AI_with_me.
 * Using './api/...' ensures the app works both at '/' and behind subpath proxies like '/ai/'.
 */

const TOKEN_STORAGE_KEY = 'ai_with_me_admin_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`./api${path}`, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    let message = `请求失败（HTTP ${res.status}）`;
    try {
      const data = await res.json();
      if (data && data.detail) {
        message = Array.isArray(data.detail)
          ? data.detail.map((d) => d.msg || JSON.stringify(d)).join('；')
          : String(data.detail);
      }
    } catch {
      // keep default message
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

export const api = {
  getStats: () => request('/stats'),
  verifyAuth: () => request('/auth/verify'),

  listSkills: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/skills${suffix}`);
  },
  getSkill: (idOrSlug) => request(`/skills/${encodeURIComponent(idOrSlug)}`),
  createSkill: (payload) => request('/skills', { method: 'POST', body: payload }),
  updateSkill: (idOrSlug, payload) =>
    request(`/skills/${encodeURIComponent(idOrSlug)}`, { method: 'PUT', body: payload }),
  deleteSkill: (idOrSlug) => request(`/skills/${encodeURIComponent(idOrSlug)}`, { method: 'DELETE' }),

  listTerms: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/terms${suffix}`);
  },
  getTerm: (idOrSlug) => request(`/terms/${encodeURIComponent(idOrSlug)}`),
  createTerm: (payload) => request('/terms', { method: 'POST', body: payload }),
  updateTerm: (idOrSlug, payload) =>
    request(`/terms/${encodeURIComponent(idOrSlug)}`, { method: 'PUT', body: payload }),
  deleteTerm: (idOrSlug) => request(`/terms/${encodeURIComponent(idOrSlug)}`, { method: 'DELETE' }),
};
