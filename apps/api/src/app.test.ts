import { expect, spyOn, test } from "bun:test"
import { loadEnv } from "@pactlane/config"
import { createApp } from "./app"
import type { Repository } from "./repository"

const app = createApp(loadEnv({}))

test("health reports simulation mode without secrets", async () => {
  const res = await app.request("/v1/health")
  expect(res.status).toBe(200)
  const body = (await res.json()) as Record<string, unknown>
  expect(body).toEqual({
    status: "ok",
    version: "0.1.0",
    network: "testnet",
    mode: "simulation",
  })
})

test("unknown routes return the error envelope", async () => {
  const res = await app.request("/v1/nope")
  expect(res.status).toBe(404)
  const body = (await res.json()) as any
  expect(body).toEqual({
    error: {
      code: "not_found",
      message: "Resource not found.",
      requestId: expect.any(String),
    },
  })
  expect(body.error.requestId.length).toBeGreaterThan(0)
  expect(res.headers.get("x-request-id")).toBe(body.error.requestId)
})

test("reuses an incoming request id", async () => {
  const res = await app.request("/v1/nope", {
    headers: { "x-request-id": "req-test-1" },
  })
  expect(res.status).toBe(404)
  const body = (await res.json()) as any
  expect(body.error.requestId).toBe("req-test-1")
  expect(res.headers.get("x-request-id")).toBe("req-test-1")
})

test("unexpected failures use the error envelope", async () => {
  const repo = {
    directory: {
      async search() {
        throw new Error("boom")
      },
    },
  } as unknown as Repository
  const logged = spyOn(console, "error").mockImplementation(() => {})
  const res = await createApp(loadEnv({}), repo).request("/v1/agents")
  logged.mockRestore()
  expect(res.status).toBe(500)
  const body = (await res.json()) as any
  expect(body.error.code).toBe("internal_error")
  expect(body.error.message).toBe("Internal server error.")
  expect(body.error.requestId).toBe(res.headers.get("x-request-id"))
})

test("oversized bodies use the error envelope", async () => {
  const res = await app.request("/v1/agents", {
    method: "POST",
    body: "x".repeat(65 * 1024),
  })
  expect(res.status).toBe(413)
  const body = (await res.json()) as any
  expect(body.error.code).toBe("payload_too_large")
  expect(body.error.message).toBe("Request body is too large.")
  expect(body.error.requestId).toBe(res.headers.get("x-request-id"))
})
