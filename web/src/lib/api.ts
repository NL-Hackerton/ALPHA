// Browser-side access to the route handlers. Every failure carries the single
// display line the server put in { error: { reason } }.

export class ApiError extends Error {
  constructor(
    public readonly reason: string,
    public readonly status: number,
    // Machine-readable cause when the server names one, e.g. "not_found".
    public readonly code: string | null = null,
  ) {
    super(reason);
  }
}

async function parse<T>(response: Response): Promise<T> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON bodies only occur when the server itself is unreachable.
  }
  if (!response.ok) {
    const error = (body as { error?: { reason?: string; code?: string } } | null)?.error;
    throw new ApiError(error?.reason ?? "네트워크 응답 없음", response.status, error?.code ?? null);
  }
  return body as T;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError("네트워크 응답 없음", 0);
  }
  return parse<T>(response);
}

export function getJson<T>(url: string): Promise<T> {
  return request<T>(url, { cache: "no-store" });
}

export function postJson<T>(url: string, body: unknown): Promise<T> {
  return request<T>(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function poolUrl(poolId: string, rest = ""): string {
  return `/api/pools/${encodeURIComponent(poolId)}${rest}`;
}
