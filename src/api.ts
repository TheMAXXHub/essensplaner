/**
 * Basis-Pfad der App. Normalerweise "/", unter Home Assistant Ingress z. B.
 * "/api/hassio_ingress/<token>/". Kommt aus dem <base>-Tag, das der Server setzt.
 */
export const BASE_PATH = new URL(document.baseURI).pathname.replace(/\/?$/, '/');
export const apiUrl = (path: string) => `${BASE_PATH}api${path}`;

const USER_KEY = 'essensplaner.userId';

export function getStoredUserId(): number | null {
  try {
    const v = localStorage.getItem(USER_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export function storeUserId(id: number | null) {
  try {
    if (id) localStorage.setItem(USER_KEY, String(id));
    else localStorage.removeItem(USER_KEY);
  } catch {
    /* privater Modus o. ä. */
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const uid = getStoredUserId();
  const res = await fetch(apiUrl(path), {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(uid ? { 'x-user-id': String(uid) } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json() : await res.text();
  if (!res.ok) {
    throw new ApiError(res.status, (isJson && (data as any)?.error) || `Fehler ${res.status}`);
  }
  return data as T;
}

export const get = <T = any>(p: string) => api<T>('GET', p);
export const post = <T = any>(p: string, b: unknown = {}) => api<T>('POST', p, b);
export const put = <T = any>(p: string, b: unknown = {}) => api<T>('PUT', p, b);
export const del = <T = any>(p: string) => api<T>('DELETE', p);
