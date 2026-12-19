import type { ApiError, Create__ENTITY_PASCAL__Request, HealthResponse, __ENTITY_PASCAL__ } from '@__APP_NAME__/shared';

// Thin typed client. Same-origin in dev (Vite proxy) and in Docker (nginx proxy).
// The JSON content-type goes only on requests with a body: Fastify rejects a bodyless
// request that claims JSON, and 204 responses have nothing to parse.
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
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
  health: () => call<HealthResponse>('/health'),
  list__ENTITY_PASCAL_PLURAL__: () => call<__ENTITY_PASCAL__[]>('/api/v1/__ENTITY__'),
  create__ENTITY_PASCAL__: (body: Create__ENTITY_PASCAL__Request) =>
    call<__ENTITY_PASCAL__>('/api/v1/__ENTITY__', { method: 'POST', body: JSON.stringify(body) }),
  delete__ENTITY_PASCAL__: (id: number) => call<void>(`/api/v1/__ENTITY__/${id}`, { method: 'DELETE' }),
};
