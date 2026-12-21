const TOKEN_KEY = 'homefin_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  const res = await fetch(path, { ...options, headers });
  if (res.status === 401 && !path.includes('/auth/login')) {
    clearToken();
    window.dispatchEvent(new Event('homefin-unauthorized'));
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Server xatoligi yuz berdi' }));
    throw new Error(err.error || 'Xatolik yuz berdi');
  }
  return res.json();
}
