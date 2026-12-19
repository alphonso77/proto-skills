import type {
  ApiError,
  Create__ENTITY_PASCAL__Request,
  __ENTITY_PASCAL__,
} from '@__APP_NAME__/shared';

// Native apps have no dev proxy, so the API base URL is absolute. `make mobile` sets
// EXPO_PUBLIC_API_URL to the Mac's LAN address; apps/mobile/.env can override it.
export const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  if (!BASE_URL) throw new Error('EXPO_PUBLIC_API_URL is not set (run `make mobile`)');
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      // Skips ngrok's free-tier browser interstitial; harmless on a LAN address.
      'ngrok-skip-browser-warning': '1',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null;
    throw new Error(body?.error.message ?? `${res.status} ${res.statusText}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  list__ENTITY_PASCAL_PLURAL__: () => call<__ENTITY_PASCAL__[]>('/api/v1/__ENTITY__'),
  create__ENTITY_PASCAL__: (body: Create__ENTITY_PASCAL__Request) =>
    call<__ENTITY_PASCAL__>('/api/v1/__ENTITY__', { method: 'POST', body: JSON.stringify(body) }),
  delete__ENTITY_PASCAL__: (id: number) =>
    call<void>(`/api/v1/__ENTITY__/${id}`, { method: 'DELETE' }),
};
