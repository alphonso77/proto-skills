import type { ApiError, CreateItemRequest, HealthResponse, Item } from '@__APP_NAME__/shared';

// Thin typed client. Same-origin in dev (Vite proxy) and in Docker (nginx proxy).
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null;
    throw new Error(body?.error.message ?? `${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => call<HealthResponse>('/health'),
  listItems: () => call<Item[]>('/api/v1/items'),
  createItem: (body: CreateItemRequest) =>
    call<Item>('/api/v1/items', { method: 'POST', body: JSON.stringify(body) }),
};
