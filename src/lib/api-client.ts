export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(): void {
  for (const listener of unauthorizedListeners) {
    listener();
  }
}

export async function apiFetch<T>(
  input: string,
  init?: RequestInit & { suppressUnauthorizedEvent?: boolean }
): Promise<T> {
  const { suppressUnauthorizedEvent, headers, ...rest } = init ?? {};
  const res = await fetch(input, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    ...rest,
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && !suppressUnauthorizedEvent) {
      notifyUnauthorized();
    }
    const errObj = (data as ApiErrorBody | null)?.error;
    throw new ApiClientError(
      res.status,
      errObj?.code ?? "REQUEST_FAILED",
      errObj?.message ?? `请求失败 (${res.status})`,
      errObj?.details
    );
  }

  return data as T;
}
