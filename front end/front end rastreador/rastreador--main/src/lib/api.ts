export const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000');

export async function authFetch(url: string, options: RequestInit = {}) {
  const token = localStorage.getItem('dominus_token');
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(url, { ...options, headers });
}
