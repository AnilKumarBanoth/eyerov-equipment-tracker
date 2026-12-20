import type {
  Equipment,
  EquipmentPayload,
  EquipmentStatus,
  EquipmentSummary,
  User,
} from '../types';
import { TAB_CLIENT_ID } from './constants';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export function buildWsUrl(token?: string | null): string {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  let base: string;
  if (configured && configured.trim().length > 0) {
    base = configured.trim().replace(/\/$/, '');
  } else if (API_BASE) {
    base = `${API_BASE.replace(/^http/i, 'ws')}/ws`;
  } else {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    base = `${protocol}//${window.location.host}/ws`;
  }
  if (!token) return base;
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}token=${encodeURIComponent(token)}`;
}

export class ApiError extends Error {
  readonly status: number;
  readonly details?: Record<string, string[]>;

  constructor(message: string, status: number, details?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

const TOKEN_STORAGE_KEY = 'eyerov_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null; skipAuthRedirect?: boolean } = {}
): Promise<T> {
  const { token, skipAuthRedirect, headers: extraHeaders, ...init } = options;
  const headers: Record<string, string> = {
    'X-Client-Id': TAB_CLIENT_ID,
    ...(extraHeaders as Record<string, string> | undefined),
  };

  if (init.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const effectiveToken = token !== undefined ? token : getStoredToken();
  if (effectiveToken) {
    headers['Authorization'] = `Bearer ${effectiveToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  let data: unknown = null;
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  }

  if (!res.ok) {
    if (res.status === 401 && !skipAuthRedirect) {
      unauthorizedHandler?.();
    }
    const body = (data ?? {}) as { error?: string; details?: Record<string, string[]> };
    throw new ApiError(body.error ?? `Request failed (${res.status})`, res.status, body.details);
  }

  return data as T;
}

export const api = {
  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuthRedirect: true,
    });
  },

  async register(name: string, email: string, password: string): Promise<{ token: string; user: User }> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
      skipAuthRedirect: true,
    });
  },

  async me(token: string): Promise<{ user: User }> {
    return request('/api/auth/me', { token, skipAuthRedirect: true });
  },

  async listEquipment(params?: {
    search?: string;
    type?: string;
    status?: EquipmentStatus;
  }): Promise<{ items: Equipment[]; summary: EquipmentSummary; count: number }> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.type) query.set('type', params.type);
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    return request(`/api/equipment${qs ? `?${qs}` : ''}`);
  },

  async createEquipment(payload: EquipmentPayload): Promise<Equipment> {
    return request('/api/equipment', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateEquipment(
    id: string,
    payload: Partial<EquipmentPayload>
  ): Promise<Equipment> {
    return request(`/api/equipment/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteEquipment(id: string): Promise<{ deleted: boolean; id: string; name: string }> {
    return request(`/api/equipment/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
