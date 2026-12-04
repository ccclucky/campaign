export interface ApiErrorBody {
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  title?: string;
  detail?: string;
  code?: string;
  status?: number;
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
  const isFormData =
    typeof FormData !== "undefined" && rest.body instanceof FormData;
  const res = await fetch(input, {
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...headers,
    },
    ...rest,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = (await res.json().catch(() => null)) as ApiErrorBody | null;

  if (!res.ok) {
    if (res.status === 401 && !suppressUnauthorizedEvent) {
      notifyUnauthorized();
    }
    const code = data?.error?.code ?? data?.code ?? "REQUEST_FAILED";
    const message =
      data?.error?.message ??
      data?.detail ??
      data?.title ??
      `请求失败 (${res.status})`;
    throw new ApiClientError(res.status, code, message, data?.error?.details);
  }

  return data as T;
}
