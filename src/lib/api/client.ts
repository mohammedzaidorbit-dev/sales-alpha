import type { UserRole } from "@/types/database";

export type ApiMode = "demo" | "api";

export function getApiMode(): ApiMode {
  return process.env.NEXT_PUBLIC_API_MODE === "api" ? "api" : "demo";
}

export function isApiMode(): boolean {
  return getApiMode() === "api";
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;
  fieldErrors?: Record<string, string>;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    retryAfterSeconds?: number;
    fieldErrors?: Record<string, string>;
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.status = params.status;
    this.code = params.code;
    this.retryAfterSeconds = params.retryAfterSeconds;
    this.fieldErrors = params.fieldErrors;
  }
}

export interface SessionMePayload {
  user: {
    id: string;
    full_name: string;
    role: UserRole;
    is_active: boolean;
  };
  business: {
    id: string;
    name: string;
    currency: string;
  } | null;
  permissions: string[];
  landing_path: string;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

  if (response.ok) {
    return (await response.json()) as T;
  }

  const retryHeader = response.headers.get("retry-after");
  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = null;
  }

  const errObj =
    payload && typeof payload.error === "object" && payload.error !== null
      ? (payload.error as Record<string, unknown>)
      : payload;

  const message =
    (errObj && typeof errObj.message === "string" && errObj.message) ||
    (errObj && typeof errObj.error === "string" && errObj.error) ||
    "Request failed.";
  const code =
    (errObj && typeof errObj.code === "string" && errObj.code) ||
    `HTTP_${response.status}`;
  const retryAfterSeconds =
    (errObj && typeof errObj.retry_after_seconds === "number"
      ? errObj.retry_after_seconds
      : undefined) ??
    (retryHeader && /^\d+$/.test(retryHeader) ? Number(retryHeader) : undefined);

  const fieldErrors =
    errObj && typeof errObj.details === "object" && errObj.details !== null
      ? (errObj.details as Record<string, string>)
      : undefined;

  throw new ApiClientError({
    status: response.status,
    code,
    message,
    retryAfterSeconds,
    fieldErrors,
  });
}
