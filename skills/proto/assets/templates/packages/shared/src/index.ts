// Types shared between the API and the web client. Keep this runtime-free.

export interface __ENTITY_PASCAL__ {
  id: number;
  name: string;
  createdAt: string; // ISO 8601
}

export interface Create__ENTITY_PASCAL__Request {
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
