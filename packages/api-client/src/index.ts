import type { ApiErrorBody } from '@pamch/shared-types';

export interface ApiClientOptions {
  baseUrl: string;
  mode: 'cookie' | 'bearer';
  getAccessToken?: () => Promise<string | null> | string | null;
  getCsrfToken?: () => string | null;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(body: ApiErrorBody) {
    super(body.message || 'API request failed');
    this.name = 'ApiClientError';
    this.statusCode = body.statusCode;
    this.code = body.code || 'API_ERROR';
    this.details = body.details;
  }
}

export class PamchApiClient {
  private refreshPromise: Promise<boolean> | null = null;

  constructor(private readonly opts: ApiClientOptions) {}

  private isAuthPath(path: string): boolean {
    const clean = path.replace(/^\//, '');
    return (
      clean.startsWith('auth/login') ||
      clean.startsWith('auth/otp/') ||
      clean.startsWith('auth/refresh') ||
      clean.startsWith('auth/logout')
    );
  }

  /**
   * Single-flight silent refresh so concurrent 401s never race rotating refresh tokens.
   */
  private async tryRefreshSession(): Promise<boolean> {
    if (this.opts.mode !== 'cookie') return false;
    if (!this.refreshPromise) {
      const url = `${this.opts.baseUrl.replace(/\/$/, '')}/auth/refresh`;
      this.refreshPromise = fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientType: 'web' }),
      })
        .then((res) => res.ok)
        .catch(() => false)
        .finally(() => {
          this.refreshPromise = null;
        });
    }
    return this.refreshPromise;
  }

  async request<T>(path: string, init: RequestInit = {}, _retried = false): Promise<T> {
    const url = `${this.opts.baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
    const headers = new Headers(init.headers);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    if (this.opts.mode === 'bearer' && this.opts.getAccessToken) {
      const token = await this.opts.getAccessToken();
      if (token) headers.set('Authorization', `Bearer ${token}`);
    }

    if (this.opts.mode === 'cookie' && this.opts.getCsrfToken) {
      const method = (init.method || 'GET').toUpperCase();
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        const csrf = this.opts.getCsrfToken();
        if (csrf) headers.set('x-csrf-token', csrf);
      }
    }

    const res = await fetch(url, {
      ...init,
      headers,
      credentials: this.opts.mode === 'cookie' ? 'include' : 'omit',
    });

    if (res.status === 401 && !_retried && this.opts.mode === 'cookie' && !this.isAuthPath(path)) {
      const refreshed = await this.tryRefreshSession();
      if (refreshed) {
        return this.request<T>(path, init, true);
      }
    }

    if (!res.ok) {
      let errBody: ApiErrorBody = {
        statusCode: res.status,
        code: 'HTTP_ERROR',
        message: res.statusText || 'Request failed',
      };
      try {
        const parsed = (await res.json()) as Partial<ApiErrorBody>;
        errBody = {
          statusCode: parsed.statusCode ?? res.status,
          code: parsed.code ?? 'HTTP_ERROR',
          message: parsed.message ?? res.statusText,
          details: parsed.details,
          requestId: parsed.requestId,
        };
      } catch {
        // leave default
      }
      throw new ApiClientError(errBody);
    }

    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }

  get<T>(path: string) {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  patch<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  delete<T>(path: string) {
    return this.request<T>(path, { method: 'DELETE' });
  }
}
