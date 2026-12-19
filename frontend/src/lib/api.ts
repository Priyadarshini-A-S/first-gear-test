// Thin fetch wrapper for the FirstGear REST API.
// - Base URL: VITE_API_URL (default "/api", proxied to the backend by Vite in dev)
// - Adds the bearer token, parses JSON, and throws ApiError with server messages
// - Broadcasts "firstgear:unauthorized" on 401 so the app can sign the user out

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api';
const TOKEN_KEY = 'firstgear_token';
export const UNAUTHORIZED_EVENT = 'firstgear:unauthorized';

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  status: number;
  details?: FieldError[] | Array<Record<string, unknown>>;
  requestId?: string;

  constructor(status: number, message: string, details?: ApiError['details'], requestId?: string) {
    super(message);
    this.status = status;
    this.details = details;
    this.requestId = requestId;
  }

  /** Field-level validation messages keyed by field name. */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const d of (this.details as FieldError[] | undefined) || []) {
      if (d && typeof d.field === 'string' && typeof d.message === 'string' && !out[d.field]) out[d.field] = d.message;
    }
    return out;
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage unavailable (private mode); session lasts for this tab only
  }
}

export interface Paged<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

type Query = Record<string, string | number | boolean | null | undefined>;

function buildUrl(path: string, query?: Query): string {
  const qs = new URLSearchParams();
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  const q = qs.toString();
  return `${BASE_URL}${path}${q ? `?${q}` : ''}`;
}

async function request<T>(method: string, path: string, options: { body?: unknown; query?: Query; raw?: boolean } = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query), {
      method,
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the FirstGear server. Check that the backend is running and try again.');
  }

  if (options.raw && res.ok) return res as unknown as T;

  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const payload = isJson ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    const message = payload?.message || (res.status >= 500 ? 'The server ran into a problem. Please try again.' : `Request failed (${res.status}).`);
    throw new ApiError(res.status, message, payload?.details, payload?.requestId);
  }
  return payload as T;
}

interface Envelope<T> {
  success: boolean;
  data: T;
  message?: string;
  duplicate?: boolean;
}

export const api = {
  get: <T>(path: string, query?: Query) => request<Envelope<T>>('GET', path, { query }).then((r) => r.data),
  getPaged: <T>(path: string, query?: Query) => request<Paged<T> & { success: boolean }>('GET', path, { query }),
  getEnvelope: <T>(path: string, query?: Query) => request<Envelope<T>>('GET', path, { query }),
  post: <T>(path: string, body?: unknown) => request<Envelope<T>>('POST', path, { body: body ?? {} }),
  patch: <T>(path: string, body?: unknown) => request<Envelope<T>>('PATCH', path, { body: body ?? {} }),
  put: <T>(path: string, body?: unknown) => request<Envelope<T>>('PUT', path, { body: body ?? {} }),
  del: <T>(path: string) => request<Envelope<T>>('DELETE', path),

  /** Downloads a file (PDF/CSV) using the auth token and triggers a browser save. */
  async download(path: string, fallbackName: string): Promise<void> {
    const res = await request<Response>('GET', path, { raw: true });
    const blob = await res.blob();
    const disposition = res.headers.get('content-disposition') || '';
    const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] || fallbackName;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};

/** Random key used to make payment submissions idempotent (double-click safe). */
export function newIdempotencyKey(prefix = 'fg'): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${rand}`;
}

export function errorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return fallback;
}
