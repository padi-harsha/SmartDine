import type { StaffUser } from '@/types';
import { useAuthStore } from '@/store/useAuthStore';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function rawFetch<T>(
  path: string,
  options: RequestInit = {},
  retried = false
): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && !retried && token && !path.startsWith('/auth/')) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return rawFetch<T>(path, options, true);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      throw new ApiError(`Request failed with status ${res.status}`, res.status);
    }
    return (await res.text()) as unknown as T;
  }

  const json = (await res.json()) as {
    success: boolean;
    data?: T;
    message?: string;
    code?: string;
    details?: unknown;
  };

  if (!res.ok || !json.success) {
    throw new ApiError(
      json.message || 'Request failed',
      res.status,
      json.code || 'REQUEST_FAILED',
      json.details
    );
  }

  return json.data as T;
}

async function tryRefreshToken(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) {
      useAuthStore.getState().clearSession();
      return false;
    }
    const json = (await res.json()) as {
      success: boolean;
      data?: { accessToken: string; user: StaffUser };
    };
    if (json.success && json.data?.accessToken) {
      useAuthStore.getState().setSession(json.data.accessToken, json.data.user);
      return true;
    }
    useAuthStore.getState().clearSession();
    return false;
  } catch {
    useAuthStore.getState().clearSession();
    return false;
  }
}

export const api = {
  get: <T>(path: string) => rawFetch<T>(path),
  post: <T>(path: string, body?: unknown) =>
    rawFetch<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown) =>
    rawFetch<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string) => rawFetch<T>(path, { method: 'DELETE' }),
  baseUrl: API_BASE,
};
