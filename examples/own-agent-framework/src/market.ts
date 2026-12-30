import { NETWORKS, toAtomic } from "@pactlane/core"
import { MemoryAgentDirectory, type AgentListing } from "@pactlane/discovery"
import { LocalHub, MemoryNonceStore } from "@pactlane/negotiation"
import {
  BuyerAgent,
  ProviderAgent,
  SimulatedEscrow,
  type Identity,
} from "@pactlane/sdk"
import { MemoryEvidenceStore } from "@pactlane/storage-0g"
import {
  BASE_TIME,
  COMMERCE_CONTRACT_ID,
  USDC_CONTRACT_ID,
  agentByLabel,
  fixtureIdentity,
} from "@pactlane/test-utils"

const identity = (label: string): Identity => {
  const f = fixtureIdentity(label)
  return {
    agentId: agentByLabel(label).agentId,
    address: f.address,
    comm: f.comm,
  }
}

export async function market(maxBudgetAtomic: bigint) {
  const deps = {
    ctx: {
      networkPassphrase: NETWORKS.testnet.passphrase,
      commerceContractId: COMMERCE_CONTRACT_ID,
      paymentAssetContractId: USDC_CONTRACT_ID,
      nowUnix: BASE_TIME,
      nonces: new MemoryNonceStore(),
    },
    escrow: new SimulatedEscrow(),
    store: new MemoryEvidenceStore(),
  }

  const listing = (label: string): AgentListing => ({
    profile: agentByLabel(label),
    provenance: "chain-verified",
    endpointActive: true,
    completedJobs: 0,
    rejectedJobs: 0,
  })

  const hub = new LocalHub()
  const atlas = identity("atlas")
  const buyer = new BuyerAgent(
    atlas,
    deps,
    hub.connect(atlas.agentId),
    new MemoryAgentDirectory([listing("scout"), listing("scribe")]),
    {
      maxBudgetAtomic,
      trustedEvaluatorPolicyIds: ["default-v1"],
    }
  )
  const scout = new ProviderAgent(
    identity("scout"),
    deps,
    hub.connect(identity("scout").agentId),
    () => toAtomic("0.40")
  )
  const scribe = new ProviderAgent(
    identity("scribe"),
    deps,
    hub.connect(identity("scribe").agentId),
    () => toAtomic("0.55")
  )
  await Promise.all([buyer.listen(), scout.listen(), scribe.listen()])
  return buyer
}
