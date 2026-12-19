/**
 * Single HTTP entry point for all client → server API calls.
 *
 * Features must use this client instead of calling `fetch` directly,
 * so the API base URL, credential handling (Better Auth session
 * cookie), and the server's standard `{ success, message, data }`
 * envelope are handled consistently in one place.
 *
 * The server remains authoritative: this client never decides fares,
 * seat availability, payment outcomes, or permissions.
 */

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "");

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export class ApiClientError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<ApiResponse<T>> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
    },
  });

  const body = (await response.json().catch(() => null)) as ApiResponse<T> &
    Partial<Record<"message", string>> | null;

  if (!response.ok || !body?.success) {
    throw new ApiClientError(
      response.status,
      body?.message ??
        `API request failed with status ${response.status}.`,
    );
  }

  return body;
}

export const apiClient = {
  get<T>(path: string): Promise<ApiResponse<T>> {
    return request<T>(path, { method: "GET" });
  },
  post<T>(path: string, data?: unknown): Promise<ApiResponse<T>> {
    return request<T>(path, {
      method: "POST",
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  },
  put<T>(path: string, data?: unknown): Promise<ApiResponse<T>> {
    return request<T>(path, {
      method: "PUT",
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  },
  patch<T>(path: string, data?: unknown): Promise<ApiResponse<T>> {
    return request<T>(path, {
      method: "PATCH",
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  },
  delete<T>(path: string): Promise<ApiResponse<T>> {
    return request<T>(path, { method: "DELETE" });
  },
};
