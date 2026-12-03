export const API_URL = import.meta.env.VITE_API_URL || 'https://workout-app-y66k.onrender.com';

const TOKEN_STORAGE_KEY = 'fit_auth_token';
const USER_STORAGE_KEY = 'fit_auth_user';

export interface StoredAuthUser {
  email: string;
  role: string;
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): StoredAuthUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuthUser>;
    if (typeof parsed?.email === 'string' && parsed.email) {
      return {
        email: parsed.email,
        role: typeof parsed.role === 'string' ? parsed.role : 'user',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, email: string, role: string): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ email, role: role || 'user' }));
  } catch {
    // ignore storage quota errors
  }
}

export function clearAuthSession(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const token = getAuthToken();

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
  });

  if (response.status === 401 && token) {
    clearAuthSession();
    window.dispatchEvent(new Event('auth:unauthorized'));
  }

  return response;
}

export function isSafeHttpUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
