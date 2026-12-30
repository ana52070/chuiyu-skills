import type { Skill, SkillStatus, Stats, Term } from './types';

const TOKEN_KEY = 'ai_with_me_admin_token';

export function getToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token: string): void {
  try {
    if (token.trim()) {
      localStorage.setItem(TOKEN_KEY, token.trim());
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, options: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.json !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`./api${path}`, {
    ...options,
    headers,
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
  });

  if (!res.ok) {
    let message = `请求失败（HTTP ${res.status}）`;
    try {
      const data = await res.json();
      if (data && data.detail) {
        message = Array.isArray(data.detail)
          ? data.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join('；')
          : String(data.detail);
      }
    } catch {
      // keep default
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return (await res.json()) as T;
}

export interface SkillInput {
  slug: string;
  name: string;
  category: string;
  status: SkillStatus;
  summary: string;
  description_md: string;
  source_url: string;
  install_hint: string;
  tags: string[];
}

export interface TermInput {
  slug: string;
  term: string;
  en_term: string;
  category: string;
  plain_explanation: string;
  deep_dive_md: string;
  demo_html: string;
  tags: string[];
}

export const api = {
  getStats: () => request<Stats>('/stats'),
  verifyAuth: () => request<{ ok: boolean }>('/auth/verify'),

  listSkills: (params?: { q?: string; status?: string; category?: string; tag?: string }) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<Skill[]>(`/skills${suffix}`);
  },
  createSkill: (json: SkillInput) => request<Skill>('/skills', { method: 'POST', json }),
  updateSkill: (idOrSlug: string | number, json: Partial<SkillInput>) =>
    request<Skill>(`/skills/${encodeURIComponent(String(idOrSlug))}`, { method: 'PUT', json }),
  deleteSkill: (idOrSlug: string | number) =>
    request<{ deleted: boolean }>(`/skills/${encodeURIComponent(String(idOrSlug))}`, {
      method: 'DELETE',
    }),

  listTerms: (params?: { q?: string; category?: string; tag?: string }) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<Term[]>(`/terms${suffix}`);
  },
  createTerm: (json: TermInput) => request<Term>('/terms', { method: 'POST', json }),
  updateTerm: (idOrSlug: string | number, json: Partial<TermInput>) =>
    request<Term>(`/terms/${encodeURIComponent(String(idOrSlug))}`, { method: 'PUT', json }),
  deleteTerm: (idOrSlug: string | number) =>
    request<{ deleted: boolean }>(`/terms/${encodeURIComponent(String(idOrSlug))}`, {
      method: 'DELETE',
    }),
};
