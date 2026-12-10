import type { Context } from "hono"
import type { RequestIdVariables } from "hono/request-id"
import type { ContentfulStatusCode } from "hono/utils/http-status"

/** Hono environment shared by every API route. */
export type ApiEnv = { Variables: RequestIdVariables }

export const API_ERROR_CODES = [
  "invalid_query",
  "not_found",
  "payload_too_large",
  "internal_error",
] as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[number]

export interface ApiErrorEnvelope {
  error: {
    code: ApiErrorCode
    message: string
    requestId: string
  }
}

/**
 * Writes the stable error envelope `{ error: { code, message, requestId } }`.
 * The request id is set by the `requestId()` middleware in `app.ts`.
 */
export function fail(
  c: Context<ApiEnv>,
  status: ContentfulStatusCode,
  code: ApiErrorCode,
  message: string
) {
  const body: ApiErrorEnvelope = {
    error: { code, message, requestId: c.get("requestId") },
  }
  return c.json(body, status)
}
