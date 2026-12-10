import { Hono } from "hono"
import type { Context } from "hono"
import { z } from "zod"
import { JOB_STATUSES } from "@pactlane/core"
import { fail, type ApiEnv } from "./errors"
import type { Repository } from "./repository"

const limit = z.coerce.number().int().min(1).max(100).optional()

const agentQuery = z.object({
  capability: z.string().max(48).optional(),
  q: z.string().max(80).optional(),
  verified: z.enum(["true", "false"]).optional(),
  limit,
})

const jobQuery = z.object({
  status: z.enum(JOB_STATUSES).optional(),
  agent: z.string().max(200).optional(),
  limit,
})

function rejectQuery(c: Context<ApiEnv>, error: z.ZodError) {
  const details = error.issues
    .map((issue) => `${issue.path.join(".") || "query"}: ${issue.message}`)
    .join("; ")
  return fail(c, 400, "invalid_query", `Invalid query: ${details}`)
}

export function agentRoutes(repo: Repository) {
  return new Hono<ApiEnv>()
    .get("/", async (c) => {
      const parsed = agentQuery.safeParse(c.req.query())
      if (!parsed.success) return rejectQuery(c, parsed.error)
      const { capability, q, verified, limit } = parsed.data
      const data = await repo.directory.search({
        capability,
        text: q,
        verifiedOnly: verified === "true",
        limit,
      })
      return c.json({ data })
    })
    .get("/:id", async (c) => {
      const listing = await repo.directory.get(c.req.param("id"))
      return listing
        ? c.json({ data: listing })
        : fail(c, 404, "not_found", "Resource not found.")
    })
    .get("/:id/jobs", async (c) =>
      c.json({ data: await repo.listJobs({ agentId: c.req.param("id") }) })
    )
}

export function jobRoutes(repo: Repository) {
  return new Hono<ApiEnv>()
    .get("/", async (c) => {
      const parsed = jobQuery.safeParse(c.req.query())
      if (!parsed.success) return rejectQuery(c, parsed.error)
      const { status, agent, limit } = parsed.data
      return c.json({
        data: await repo.listJobs({ status, agentId: agent, limit }),
      })
    })
    .get("/:id", async (c) => {
      const job = await repo.getJob(c.req.param("id"))
      return job
        ? c.json({ data: job })
        : fail(c, 404, "not_found", "Resource not found.")
    })
    .get("/:id/events", async (c) => {
      const job = await repo.getJob(c.req.param("id"))
      return job
        ? c.json({ data: job.events })
        : fail(c, 404, "not_found", "Resource not found.")
    })
}
