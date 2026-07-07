'use client';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:3000/v1';
const TOKEN_KEY = 'mama_admin_token';
const ROLE_KEY = 'mama_admin_role';

export interface Envelope<T> {
  request_id: string;
  success: boolean;
  data: T | null;
  error: { code: string; message: string; details?: unknown } | null;
  server_time: string;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}
export function getRole(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ROLE_KEY);
}
export function setSession(token: string, role: string) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ROLE_KEY, role);
}
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
}

export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const json = (await res.json()) as Envelope<T>;
  if (!res.ok || !json.success) {
    const err = json.error;
    if (res.status === 401) clearSession();
    throw new ApiError(err?.code ?? 'ERROR', err?.message ?? 'Request failed', res.status);
  }
  return json.data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
};

// Simple role gating mirrors backend ROLE_RANK.
const RANK: Record<string, number> = {
  support: 1,
  data_analyst: 2,
  growth_admin: 3,
  ops_admin: 4,
  super_admin: 5,
};
export function hasRole(min: string): boolean {
  const role = getRole();
  return !!role && (RANK[role] ?? 0) >= (RANK[min] ?? 99);
}
