import { toAtomic } from "@pactlane/core"
import type { BuyerAgent } from "@pactlane/sdk"
import { marketReportTask as task } from "@pactlane/test-utils"
import { market } from "./market"

type Buyer = Pick<BuyerAgent, "discover" | "requestQuotes">

export function buyerTools(buyer: Buyer) {
  let providers: Awaited<ReturnType<Buyer["discover"]>> | undefined
  return {
    async discover() {
      providers = await buyer.discover(task.capability)
      return { count: providers.length }
    },
    async request_quotes() {
      if (!providers?.length) throw new Error("Discover providers first")
      const quotes = await buyer.requestQuotes(task, providers)
      const best = quotes[0]
      return {
        count: quotes.length,
        best: best
          ? {
              provider: best.provider.profile.displayName,
              priceAtomic: best.quote.priceAtomic.toString(),
            }
          : null,
      }
    },
  }
}

export async function* quoteLoop(maxBudgetAtomic = toAtomic("0.40")) {
  const tools = buyerTools(await market(maxBudgetAtomic))
  const found = await tools.discover()
  yield { tool: "discover", result: found } as const
  if (!found.count) return
  yield {
    tool: "request_quotes",
    result: await tools.request_quotes(),
  } as const
}

if (import.meta.main) {
  for await (const step of quoteLoop()) console.log(JSON.stringify(step))
}
