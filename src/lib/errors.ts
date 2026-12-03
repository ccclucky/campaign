import { NextResponse } from "next/server";
import { ZodError } from "zod";

export interface ErrorPayload {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export class AppError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: unknown
): NextResponse<ErrorPayload> {
  const body: ErrorPayload = {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
  return NextResponse.json(body, { status });
}

export function handleRouteError(err: unknown): NextResponse<ErrorPayload> {
  if (err instanceof AppError) {
    return jsonError(err.status, err.code, err.message, err.details);
  }
  if (err instanceof ZodError) {
    return jsonError(
      422,
      "VALIDATION_ERROR",
      "请求参数校验失败",
      err.flatten()
    );
  }
  console.error("[API Error]", err);
  return jsonError(500, "INTERNAL_SERVER_ERROR", "服务器内部错误，请稍后重试");
}
