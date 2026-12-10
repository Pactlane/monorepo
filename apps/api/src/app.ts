import { Hono } from "hono"
import { cors } from "hono/cors"
import { secureHeaders } from "hono/secure-headers"
import { bodyLimit } from "hono/body-limit"
import { requestId } from "hono/request-id"
import type { Env } from "@pactlane/config"
import { fail, type ApiEnv } from "./errors"
import { createSimulationRepository, type Repository } from "./repository"
import { agentRoutes, jobRoutes } from "./routes"

export const VERSION = "0.1.0"

export function createApp(
  env: Env,
  repo: Repository = createSimulationRepository()
) {
  const app = new Hono<ApiEnv>().basePath("/v1")

  app.use("*", requestId())
  app.use("*", secureHeaders())
  app.use("*", cors({ origin: env.PUBLIC_APP_URL }))
  app.use(
    "*",
    bodyLimit({
      maxSize: 64 * 1024,
      onError: (c) =>
        fail(c, 413, "payload_too_large", "Request body is too large."),
    })
  )

  app.get("/health", (c) =>
    c.json({
      status: "ok",
      version: VERSION,
      network: env.STELLAR_NETWORK,
      mode: env.MOCK_EXTERNALS ? "simulation" : "live",
    })
  )

  app.route("/agents", agentRoutes(repo))
  app.route("/jobs", jobRoutes(repo))

  app.notFound((c) => fail(c, 404, "not_found", "Resource not found."))
  app.onError((err, c) => {
    console.error(err)
    return fail(c, 500, "internal_error", "Internal server error.")
  })

  return app
}
