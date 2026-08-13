const API_BASE = import.meta.env.VITE_API_URL ?? '';

export type User = {
  id: number;
  email: string;
  full_name: string | null;
  created_at: string;
};

export type Category = {
  id: number;
  name: string;
  color: string;
  is_income: boolean;
  is_predefined: boolean;
};

export type Transaction = {
  id: number;
  date: string;
  description: string;
  amount: number;
  transaction_type: 'expense' | 'income';
  category_id: number | null;
  merchant: string | null;
  notes: string | null;
  source: string;
  auto_categorized: boolean;
  created_at: string;
  category: Category | null;
};

export type DashboardSummary = {
  total_income: number;
  total_expense: number;
  net: number;
  transaction_count: number;
  spend_by_category: {
    category_id: number | null;
    category_name: string;
    color: string;
    total: number;
    count: number;
  }[];
  income_vs_expense: { month: string; income: number; expense: number }[];
};

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isForm = options.body instanceof FormData;
  const headers = new Headers(options.headers);
  if (!isForm && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  // Let the browser set multipart boundary for FormData uploads
  if (isForm) {
    headers.delete('Content-Type');
  }
  const auth = authHeaders();
  Object.entries(auth).forEach(([k, v]) => headers.set(k, v));

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/signup')) {
      window.location.href = '/login';
    }
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    let detail = 'Request failed';
    try {
      const data = await res.json();
      detail = data.detail ?? detail;
      if (Array.isArray(detail)) {
        detail = detail.map((d: { msg?: string }) => d.msg ?? JSON.stringify(d)).join(', ');
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  signup: (email: string, password: string, full_name?: string) =>
    request<{ access_token: string; user: User }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, full_name }),
    }),

  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: () => request<User>('/api/auth/me'),

  categories: {
    list: () => request<Category[]>('/api/categories'),
    create: (data: { name: string; color?: string; is_income?: boolean }) =>
      request<Category>('/api/categories', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: Partial<{ name: string; color: string; is_income: boolean }>) =>
      request<Category>(`/api/categories/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id: number) => request<void>(`/api/categories/${id}`, { method: 'DELETE' }),
  },

  transactions: {
    list: (params?: {
      page?: number;
      page_size?: number;
      category_id?: number;
      transaction_type?: string;
      search?: string;
    }) => {
      const q = new URLSearchParams();
      if (params?.page) q.set('page', String(params.page));
      if (params?.page_size) q.set('page_size', String(params.page_size));
      if (params?.category_id) q.set('category_id', String(params.category_id));
      if (params?.transaction_type) q.set('transaction_type', params.transaction_type);
      if (params?.search) q.set('search', params.search);
      const qs = q.toString();
      return request<{
        items: Transaction[];
        total: number;
        page: number;
        page_size: number;
      }>(`/api/transactions${qs ? `?${qs}` : ''}`);
    },
    create: (data: Record<string, unknown>) =>
      request<Transaction>('/api/transactions', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: Record<string, unknown>) =>
      request<Transaction>(`/api/transactions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    remove: (id: number) => request<void>(`/api/transactions/${id}`, { method: 'DELETE' }),
  },

  importCsv: (file: File, autoCategorize = true) => {
    const form = new FormData();
    form.append('file', file);
    return request<{
      imported: number;
      skipped: number;
      auto_categorized: number;
      errors: string[];
    }>(`/api/import/csv?auto_categorize=${autoCategorize}`, { method: 'POST', body: form });
  },

  dashboard: (months = 6) =>
    request<DashboardSummary>(`/api/dashboard/summary?months=${months}`),

  ml: {
    predict: (description: string, merchant?: string) =>
      request<{
        category_id: number | null;
        category_name: string | null;
        confidence: number;
        method: string;
      }>('/api/ml/predict', {
        method: 'POST',
        body: JSON.stringify({ description, merchant }),
      }),
    train: () =>
      request<{ status: string; samples: number; accuracy: number | null; message: string }>(
        '/api/ml/train',
        { method: 'POST' },
      ),
    autoCategorizeUncategorized: () =>
      request<{ updated: number; remaining: number }>('/api/ml/auto-categorize-uncategorized', {
        method: 'POST',
      }),
  },
};

export function formatMoney(n: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
