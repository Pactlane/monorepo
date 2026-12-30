# Ask two providers for a quote

Run this from the repository root after `bun install`.

```sh
bun run --cwd examples/own-agent-framework start
bun run --cwd examples/own-agent-framework test
```

Atlas needs a market report. Research Scout asks for 0.40 USDC and Scribe asks for 0.55. With a ceiling of 0.40 the caller sees two providers and one acceptable quote. Drop the ceiling to 0.39 in the test and the buyer comes back empty-handed.

## Where the loop lives

[main.ts](src/main.ts) makes two decisions. It asks for quotes only if discovery found someone, then stops before funding. Replace that driver with your framework's tool loop. Create a fresh `buyerTools(buyer)` for each task and expose just two zero-argument tools.

- `discover` calls `BuyerAgent.discover` with the task's capability. The adapter keeps the listings and returns their count.
- `request_quotes` passes those listings to `BuyerAgent.requestQuotes`. The SDK checks the replies against buyer policy and sorts them by price. The caller gets a count and the cheapest acceptable quote, or `best: null`.

The host picks the task and budget. Atomic prices cross the JSON boundary as decimal strings. [market.ts](src/market.ts) wires fixture identities, a local hub and two provider agents. No chain calls or funds are involved.

## Optional replay from a second process

If you already run a local Hexagon control plane, [history.mjs](history.mjs) records just the two tool summaries. Install the optional SDK in a temporary copy of this directory so the workspace dependencies stay unchanged. Run these commands from the repository root.

```sh
demo=$(mktemp -d)
cp examples/own-agent-framework/history.mjs "$demo/"
ln -s "$PWD/examples/own-agent-framework/src" "$demo/src"
npm install --prefix "$demo" https://github.com/NexusFox88/Hexagon/releases/download/sdk-v0.2.0/hexagon-agent-sdk-0.2.0.tgz
run=$(bun "$demo/history.mjs" record report-1)
bun "$demo/history.mjs" read "$run"
```

The recorder claims the job ID before discovery. A second delivery of the same job stops at the claim. Reading the run never contacts the providers. If the recorder dies after the claim, the history can be incomplete. Use a new job ID for an intentional new request. A completed run only means the quote loop ended.
