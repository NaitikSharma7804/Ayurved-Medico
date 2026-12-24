import { PamchApiClient } from '@pamch/api-client';

export function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  return process.env.NODE_ENV === 'production' ? '/api/v1' : 'http://localhost:4000/api/v1';
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export const webApi = new PamchApiClient({
  baseUrl: getApiBaseUrl(),
  mode: 'cookie',
  getCsrfToken: () => readCookie('pamch_csrf'),
});
