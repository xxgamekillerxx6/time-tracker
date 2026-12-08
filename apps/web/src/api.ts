import type { ApiErrorBody } from '@tt/shared';
import { ZodError } from 'zod';

/** A non-2xx answer from the API, carrying its { error, message, issues } body. */
export class ApiError extends Error {
  status: number;
  body: ApiErrorBody;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    // Only claim JSON when there IS a body: Fastify rejects an empty body sent as JSON.
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
  const data: unknown = await res
    .json()
    .catch(() => ({ error: 'network', message: res.statusText }));
  if (!res.ok) throw new ApiError(res.status, data as ApiErrorBody);
  return data as T;
}

// The session cookie is sent automatically: same origin, so no credentials option is needed.
export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  put: (path: string, body?: unknown) => request<void>('PUT', path, body),
  del: (path: string) => request<void>('DELETE', path),
};

/** One readable sentence for any error: API errors, validation errors, network failures. */
export function errorMessage(error: unknown): string {
  // Validation fails the same way on both sides, because both use the schemas from @tt/shared.
  const issues =
    error instanceof ZodError
      ? error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      : error instanceof ApiError
        ? error.body.issues
        : undefined;
  if (issues?.length) return issues.map((i) => `${i.path}: ${i.message}`).join(', ');
  return error instanceof Error ? error.message : String(error);
}
