import { expect, test } from "bun:test"
import { loadEnv } from "@pactlane/config"
import { agentId } from "@pactlane/test-utils"
import { createApp } from "./app"

const app = createApp(loadEnv({}))
const get = async (path: string) => {
  const res = await app.request(path)
  return {
    status: res.status,
    body: (await res.json()) as { data?: any; error?: any },
  }
}

test("lists agents filtered by capability", async () => {
  const { body } = await get("/v1/agents?capability=research")
  expect(body.data.map((l: any) => l.profile.displayName)).toEqual([
    "Research Scout",
    "Scribe",
  ])
})

test("gets an agent by encoded id", async () => {
  const { status, body } = await get(
    `/v1/agents/${encodeURIComponent(agentId(2))}`
  )
  expect(status).toBe(200)
  expect(body.data.profile.displayName).toBe("Research Scout")
})

test("lists and filters jobs", async () => {
  expect((await get("/v1/jobs")).body.data).toHaveLength(6)
  const completed = (await get("/v1/jobs?status=completed")).body.data
  expect(completed.map((j: any) => j.id)).toEqual(["job-0001"])
})

test("rejects invalid filters with the error envelope", async () => {
  const { status, body } = await get("/v1/jobs?status=bogus")
  expect(status).toBe(400)
  expect(body).toMatchObject({
    error: {
      code: "invalid_query",
      message: expect.stringContaining("status"),
      requestId: expect.any(String),
    },
  })
  expect(body.data).toBeUndefined()

  const agents = await get("/v1/agents?limit=0")
  expect(agents.status).toBe(400)
  expect(agents.body.error.code).toBe("invalid_query")
  expect(agents.body.error.message).toContain("limit")
})

test("job detail and events", async () => {
  expect((await get("/v1/jobs/job-0001")).body.data.status).toBe("completed")
  expect((await get("/v1/jobs/job-0001/events")).body.data).toHaveLength(4)
})

test("missing resources use the error envelope", async () => {
  for (const path of [
    "/v1/jobs/missing",
    "/v1/jobs/missing/events",
    "/v1/agents/missing",
  ]) {
    const { status, body } = await get(path)
    expect(status).toBe(404)
    expect(body).toMatchObject({
      error: {
        code: "not_found",
        message: "Resource not found.",
        requestId: expect.any(String),
      },
    })
  }
})
