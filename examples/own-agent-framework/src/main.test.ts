import { expect, test } from "bun:test"
import { toAtomic } from "@pactlane/core"
import { buyerTools, quoteLoop } from "./main"
import { market } from "./market"

test("only the quote within budget reaches the caller", async () => {
  const steps = await Array.fromAsync(quoteLoop())
  expect(steps).toEqual([
    { tool: "discover", result: { count: 2 } },
    {
      tool: "request_quotes",
      result: {
        count: 1,
        best: {
          provider: "Research Scout",
          priceAtomic: toAtomic("0.40").toString(),
        },
      },
    },
  ])
})

test("both quotes can be over budget", async () => {
  const steps = await Array.fromAsync(quoteLoop(toAtomic("0.39")))
  expect(steps.at(-1)?.result).toEqual({ count: 0, best: null })
})

test("a caller cannot supply its own provider list", async () => {
  const tools = buyerTools(await market(toAtomic("0.40")))
  await expect(tools.request_quotes()).rejects.toThrow(
    "Discover providers first"
  )
})
