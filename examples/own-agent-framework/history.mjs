import { Hexagon } from "hexagon-agent-sdk"
import { quoteLoop } from "./src/main.ts"

const [mode, id] = process.argv.slice(2)
if (!id || !["record", "read"].includes(mode)) {
  throw new Error("Usage: history.mjs record <job-id> | read <run-id>")
}

const client = await Hexagon.local()
const executor = "pactlane-quote-demo"

if (mode === "record") {
  const job = await client.track(executor, id)
  console.log(job.id)
  await job.claim()
  for await (const { tool, result } of quoteLoop()) {
    await job.emit(tool, "buyer." + tool, result)
  }
  await job.finish()
} else {
  const run = await client.externalRun(id)
  if (run.executor !== executor) throw new Error("Expected a quote run")
  const { events } = await client.externalEvents(id)
  console.log(run.state)
  for (const { type, data } of events) {
    if (type.startsWith("buyer.")) console.log(type, JSON.stringify(data))
  }
}
