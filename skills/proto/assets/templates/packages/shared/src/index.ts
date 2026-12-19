// Types shared between the API and the web client. Keep this runtime-free.

export interface Item {
  id: number;
  name: string;
  createdAt: string; // ISO 8601
}

export interface CreateItemRequest {
  name: string;
}

export interface HealthResponse {
  status: 'ok';
  uptimeSeconds: number;
}

export interface ReadyResponse {
  status: 'ok' | 'degraded';
  checks: { database: 'ok' | 'error' };
}

export interface ApiError {
  error: { code: string; message: string };
}
