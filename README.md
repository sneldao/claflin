# Claflin — your trading desk

**Claflin is the voice-first trading desk for global investors who want to trade tokenized US stocks onchain.**

The product spans multiple desks, mandates, venues, and settlement rails. Implementation status below describes this checkout: the foyer resolves a visitor instruction into concrete offerings, then opens only desks eligible for the selected product/rail/venue combination. Hetty covers Coinbase Tokenized Stocks on Base; Jesse covers Backed xStocks on Solana; Tennie covers Robinhood Stock Tokens on Robinhood Chain (paper-only); Halley prices Meteora DBC launches on Solana — a new tracker/exposure token quoted in USDC or a badged xStock, paper-first with live launch behind dual flags (devnet-verified, no mainnet mint yet). Base has an env-gated wallet-authorized execution path; Jesse has paper filing plus a dual-env-gated live settle path. `/night-desk` redirects to `/?desk=jesse&view=room`. It does not establish the status of other branches or deployments.

**A voice-first trading product expressed as a Deco-futurist brokerage house — the office above the pit.** Clients give an instruction to a house that keeps a record. Voice, research, publications and personalization support that job.

Claflin is the institution. A desk combines a broker, mandate, settlement rail, venue, and capability policy; these are curated relationships, not an open marketplace. The house does not ask visitors to prefer a chain: an instruction resolves to concrete offerings, similar exposures on different rails remain distinct, and only eligible desks can open each offering. Hetty currently covers Coinbase Tokenized Stocks on Base; Jesse covers Backed xStocks on Solana; Tennie covers Robinhood Stock Tokens on Robinhood Chain as a paper-only desk; Halley is the Meteora launch desk on Solana — a tracker-token launch estimate (DBC curve → DAMM v2 migration), seated paper-first with live launch behind dual flags (devnet-verified, no mainnet mint yet); Jay remains planned.

## Long Tail — Solana × CoinGecko (1–15 Dec 2026)

- **Track:** Trading & Financial Markets.
- **Entry shape:** pre-existing product, one clearly separate feature built inside the hackathon window.
- **Submission deadline:** 15 Dec 2026, 23:59 UTC.

**Demo video:** [Watch the 104-second YouTube demo](https://www.youtube.com/watch?v=wkskDjHx-nw) — full walkthrough of the zero-tap judge link, Pre-Trade Risk Receipt binding, three-leg CoinGecko check, multi-venue Solana pools, 24h non-interpolated spread path across AAPLx/NVDAx/TSLAx, and paper record filing.

### What was built from 1 Dec onwards

Before 1 Dec Jesse already had the voice desk, real Jupiter/xStock estimates, browser-local paper records, the dual-env-gated live-settle path, and the Dev3pack risk receipt/attestation work described below. Those pre-existing capabilities are context, not the feature being entered.

Built for Long Tail:

- Jesse's independent-check panel (`f7d16b5`, shipped 3 Dec): mint-verified xStock token vs CoinGecko RWA tokenized aggregate vs Solana venue/pool, on the same paper ticket the client reviews.
- The panel's 24h spread path (`57c5f64`, shipped 9 Dec): token-vs-RWA and venue-vs-RWA paths on fixed 15-minute anchors, with sparse pool prints left as visible gaps instead of synthetic continuity.
- `GET /api/desk/jesse/coingecko-proof?instrumentId=sol:<mint>`: a proof-oriented JSON route returning the current `comparable` or honest `unavailable` state with reason codes — never a synthetic number.
- `GET /api/desk/jesse/coingecko-spread-history?instrumentId=sol:<mint>`: the cached 24h evidence path, reporting `comparable`, `partial` or `unavailable` with explicit source counts and missing readings.
- Production hardening for judge traffic: shared edge caches, singleflight proof/history builds, last-good responses explicitly flagged `stale`, and server-only CoinGecko key handling.
- The zero-tap judge path and demo walkthrough showing instruction → paper estimate → independent evidence → paper filing.

### Judge links

- **Zero-tap judge link** — lands on a priced paper AAPLx estimate with the independent evidence on the same surface; no typing, microphone, wallet or sign-in required: [Open the zero-tap judge demo](https://claflin.trustfall.xyz/?desk=jesse&view=compact&offering=backed-xstocks%3Asol%3AXsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp&side=buy&amount=100&quote=1)
- **Normal live demo:** [open Jesse's Room](https://claflin.trustfall.xyz/?desk=jesse&view=room) — switch across all **15 verified xStocks** (`AAPLx`, `NVDAx`, `TSLAx`, `GOOGLx`, `AMZNx`, `METAx`, `MSFTx`, `COINx`, `MSTRx`, `CRCLx`, `SPYx`, `QQQx`, `GLDx`, `HOODx`, `AVGOx`), then price an instruction. A blank Room slip also offers `Try a paper quote`.
- **Current proof API example:** [Open the AAPLx CoinGecko proof JSON](https://claflin.trustfall.xyz/api/desk/jesse/coingecko-proof?instrumentId=sol%3AXsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp)
- **24h spread-history API example:** [Open the AAPLx spread-history JSON](https://claflin.trustfall.xyz/api/desk/jesse/coingecko-spread-history?instrumentId=sol%3AXsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp)
- **CoinGecko usage meter (`GET /key`):** [Open the live credit meter JSON](https://claflin.trustfall.xyz/api/desk/jesse/coingecko-usage) (or run `node --env-file=.env.local scripts/coingecko-usage.mjs`)

`?quote=1` prices the carried instruction on arrival in the compact judge view; omitting it keeps the ordinary fill-then-wait slip. Verified again on 9 Dec: the AAPLx proof returned HTTP 200 with `status:"comparable"`, `mintVerified:true`, `stale:false`; the spread history returned `status:"comparable"` across 96 15-minute anchors; and visible `Data by CoinGecko API` attribution appears in the product surface.

### Setup steps

```bash
nvm use
corepack enable
pnpm install
cp .env.example .env.local  # fill COINGECKO_API_KEY (Analyst, via https://tally.so/r/4arjxO)
# COINGECKO_USE_PRO=true for an Analyst key; never expose it as NEXT_PUBLIC_
pnpm dev
pnpm test  # includes coingecko proof/history, client, verdict, degradation and UI coverage
```

Full env template: `.env.example` (minimal; `env.example` is the same file kept for older references) + `.env.local.example` (full stack). Production: frontend `https://claflin.trustfall.xyz`, API `https://api.claflin.trustfall.xyz` with `COINGECKO_API_KEY` server-only.

### How CoinGecko API is used

Core, not decal. The independent check has two layers over the same verified instrument/pool mapping (`lib/coingecko/jesse-proof.ts`, `lib/coingecko/jesse-spread-history.ts`).

**Current three-reading proof.** Three legs are fetched in parallel per allowlisted xStock:

1. `GET /coins/{xstock-id}` — token aggregate and `platforms.solana` mint verification.
2. `GET /rwas/{id}/market_chart?days=1` — latest `tokenized_prices` reading for the RWA tokenized aggregate.
3. `GET /onchain/networks/solana/tokens/{mint}/pools` — top-reserve Solana pool whose base token is the catalog mint.

They are joined into `referenceDifferenceBps = 10000 × (venue / rwa − 1)`. CoinGecko supplies the observations; the spread interpretation sentence is Claflin's own product copy (`lib/desk/ui-copy.ts`). The proof response also carries the top Solana pools (`venuePools`, up to 3 reserve-desc) from that single pools call — the panel lists secondary venues beneath the pool depth, and the same check is bound into the pre-trade risk receipt as the `CoinGecko check` row (signed bps vs RWA, venue, pool depth and order share of pool).

**24h spread path.** The history route then keeps the venue anchored to the same top pool instead of silently switching venues:

1. `GET /coins/{xstock-id}/market_chart?vs_currency=usd&days=1` — xStock token aggregate history.
2. `GET /rwas/{id}/market_chart?days=1` — RWA tokenized aggregate history.
3. `GET /onchain/networks/solana/pools/{pool}/ohlcv/minute?aggregate=15&limit=96&currency=usd` — 15-minute pool candles.

Claflin aligns those series on fixed 15-minute anchors within half a candle. Missing readings stay null: there is no interpolation, carry-forward or synthetic zero spread. The UI separates token-vs-RWA from venue-vs-RWA, labels partial paths explicitly, and shows counts of complete readings and comparisons.

The rail never presents the result as a Pyth reading, exchange print, executable arbitrage, order recommendation or fill. Every surface showing these observations carries `Data by CoinGecko API` attribution.

Operationally, concurrent readers share one in-flight build, shared edge caches keep judge traffic from amplifying origin calls, keyless/keyed failures degrade to explicit `unavailable` states, and transient failures can serve last-good data only when marked `stale`.

### How Solana is used

Onchain data + venue estimates + optional wallet/program evidence:

- The venue leg reads real Solana liquidity pools — for AAPLx, currently the Raydium CLMM pool shown in the proof response.
- Jupiter provides the sized Solana venue estimate on the same paper ticket.
- xStock mint identity is verified against the Solana mint in CoinGecko's token data.
- The receipt-attestation path can sign one devnet transaction from the connected wallet using the Claflin receipt program (`C93HyFm8LN7dxwLNXmZj7fUZwVBwXyG3y5pMjiR99MCj`). It records evidence of review; it does not route orders, move funds or execute trades.

No mock fills are used.

### Screenshots

Values below are point-in-time live market observations; exact prices and spreads can differ between screenshots because the underlying readings move.

1. **Zero-tap paper estimate** — the judge link opens directly into a priced AAPLx paper estimate.

   ![Zero-tap Jesse paper estimate](docs/long-tail/judge-ticket-independent-check.jpg)

2. **Independent check in the ticket** — CoinGecko tokenized-RWA aggregate, mint-verified token aggregate and Solana venue/pool shown side by side, followed by the 24h token-vs-RWA and venue-vs-RWA spread path. Sparse pool candles remain visible gaps rather than zero spread; pool depth/trade count, timestamp and attribution stay on the same surface.

   ![CoinGecko independent-check panel](docs/long-tail/independent-check-panel.jpg)

3. **Proof API** — machine-checkable JSON from the same proof route: `comparable`, `mintVerified:true`, `stale:false`, venue pool metadata, reference difference and attribution/disclaimer.

   ![CoinGecko proof API JSON](docs/long-tail/coingecko-proof-json.png)

4. **Filed paper record** — explicit paper-only outcome: nothing moved, no wallet required, browser-local record retained, optional devnet receipt-attestation path separated from execution.

   ![Filed Jesse paper record](docs/long-tail/filed-paper-record.jpg)

### Seeker eligibility note

The Long Tail Seeker track requires a **native Android app that connects/signs via Mobile Wallet Adapter or Seeker Connect and is deployable to the dApp Store** — web responsive does not qualify, and one project enters one track. Claflin does not claim that track with this web build. This entry is only for Trading & Financial Markets.


For December judges: [Reactive's submitted entry](https://github.com/sneldao/claflin/tree/reactive-omni-2026/spikes/reactive-standing-instruction) is kept at `2fc7036`; `main` continues to change. The [December handoffs](ROADMAP.md#december-evidence-and-handoffs) distinguish Jesse's market observations, the testnet mandate proof and Hetty's Base activity.

## Desk views and Stocklana team handoff

[The public Room view](https://claflin.trustfall.xyz/?desk=jesse&view=room) is the live Jesse spatial layout (same controller as Compact). Fixture study: [`/night-desk?study=1`](https://claflin.trustfall.xyz/night-desk?study=1). The **integrated Jesse desk** for Stocklana demos: [`/?desk=jesse&view=room`](https://claflin.trustfall.xyz/?desk=jesse&view=room) — real Jupiter quotes, v2 local paper, Room/Compact views, PreStocks secondary duplex (issuer mark vs token), and honest Pyth comparison when entitled. See [Jesse desk](docs/DESKS.md). `/` shows the foyer on a fresh visit and restores only a remembered open desk.

**Engineers:** the Stocklana build brief is digested in [History](docs/HISTORY.md); [Desks](docs/DESKS.md) owns current Jesse capabilities and remaining Pyth/live-release limits. [Product](docs/PRODUCT.md) records Room/Compact as view choices over the same work.

## Dev3pack Solana evidence (closed 2026-12-02, did not place)

Dev3pack is over and the entry did not place; what follows is the built evidence, retained as product infrastructure. This checkout was a transparent pre-existing-project submission. Before the hackathon window, Jesse already had the voice desk, real Jupiter/xStock estimates, browser-local paper records, and the gated live-settle path. During the window Claflin added the pre-trade risk receipt (commit `299ad14`) and the owner-signed Solana receipt-attestation path below.

- **Live demo:** [`https://claflin.trustfall.xyz/?desk=jesse&view=room`](https://claflin.trustfall.xyz/?desk=jesse&view=room)
- **Solana program:** `C93HyFm8LN7dxwLNXmZj7fUZwVBwXyG3y5pMjiR99MCj` on devnet — vanilla Rust (`solana-program`), source in `programs/claflin-receipt/src/lib.rs`
- **Program data:** `55MjNFv37Wm3fKDuFt51SXHreDJyeZsNBxWnvhDCHLxW`
- **Latest deploy/upgrade signature:** [`3fvqjzcjfw2JUjXkT6uHScGoNoAjaG9AUesVxmNqh5hufMbqXTDxw7jS4kp3r4g3WHp9VCwCp2A32unTq63LRd7s`](https://solscan.io/tx/3fvqjzcjfw2JUjXkT6uHScGoNoAjaG9AUesVxmNqh5hufMbqXTDxw7jS4kp3r4g3WHp9VCwCp2A32unTq63LRd7s?cluster=devnet) (post-window upgrade adding receipt striking; the in-window deploy was [`4uXfRuxF7G62C7dt8Kpd2KNoXpfAnmEj8nw6Y8XnWt1rYyR6ogr7BYSPzEg1E1Sg4k4ULDZdeTyZXES48YHj2goJ`](https://solscan.io/tx/4uXfRuxF7G62C7dt8Kpd2KNoXpfAnmEj8nw6Y8XnWt1rYyR6ogr7BYSPzEg1E1Sg4k4ULDZdeTyZXES48YHj2goJ?cluster=devnet))
- **Smoke attestation:** transaction [`2wQCoyKExHQdqJmsxoXrKjh87EhhmtvZZFzpLHJK4ad4jEea8N9co5X1AbNECibfcrqhnBVGXU5Q62MgeHxCtSTQ`](https://solscan.io/tx/2wQCoyKExHQdqJmsxoXrKjh87EhhmtvZZFzpLHJK4ad4jEea8N9co5X1AbNECibfcrqhnBVGXU5Q62MgeHxCtSTQ?cluster=devnet), receipt account [`CEzUjxyPru1cgBguaGsVCHwQSgXqddP4ayDjCxAtuVyA`](https://solscan.io/account/CEzUjxyPru1cgBguaGsVCHwQSgXqddP4ayDjCxAtuVyA?cluster=devnet)
- **Strike smoke evidence (post-window):** filing [`2AG68Qneu2RWC2sACqVZ27LL2DGn8VZbondgh4K8oHbiwwaEARqdfBSKmMDFHnf5hZRKGnFwiwmNK2zkPPKz34m6`](https://solscan.io/tx/2AG68Qneu2RWC2sACqVZ27LL2DGn8VZbondgh4K8oHbiwwaEARqdfBSKmMDFHnf5hZRKGnFwiwmNK2zkPPKz34m6?cluster=devnet) struck by [`3m2ofCJzBsaSghpJ4ziW8SfeRXtZ7nfPWVmYqrJjaNzfGP7h7VkYrtjzeM5MKWDEGgJJPBFXe9wjsbVUPFut3VRm`](https://solscan.io/tx/3m2ofCJzBsaSghpJ4ziW8SfeRXtZ7nfPWVmYqrJjaNzfGP7h7VkYrtjzeM5MKWDEGgJJPBFXe9wjsbVUPFut3VRm?cluster=devnet) on receipt account [`4rBjp8enH5FZGt7EAEW5fHrmdybQi7wQ4ySGegS4YDSS`](https://solscan.io/account/4rBjp8enH5FZGt7EAEW5fHrmdybQi7wQ4ySGegS4YDSS?cluster=devnet); `scripts/smoke-receipt-revocation.mts` reproduces the file/strike/double-strike/re-file checks
- **Production UI evidence (post-window):** a browser wallet signed the filing [`pHqBTusDYYa1EBNX3STsNun8qUXe8F2JP9Y4jkdqfigAHQhwtU3eguyATgrpFxjTGcLhhPkVSqXxEE8MXmqKTCP`](https://solscan.io/tx/pHqBTusDYYa1EBNX3STsNun8qUXe8F2JP9Y4jkdqfigAHQhwtU3eguyATgrpFxjTGcLhhPkVSqXxEE8MXmqKTCP?cluster=devnet) and the strike [`4cgrLDodQnsEPeeSfwknaoURmarktUJFbjQozMAb5ZnfHyrvLPBitd3iKwPc87zpoo9h56TW2FbSFa9cuFRQc78x`](https://solscan.io/tx/4cgrLDodQnsEPeeSfwknaoURmarktUJFbjQozMAb5ZnfHyrvLPBitd3iKwPc87zpoo9h56TW2FbSFa9cuFRQc78x?cluster=devnet) through the live receipt view, both confirmed on receipt account [`5dm75J2MCZjLgpYT6UWwVWQ1KQ9PirPgJKv2ozZoPHCx`](https://solscan.io/account/5dm75J2MCZjLgpYT6UWwVWQ1KQ9PirPgJKv2ozZoPHCx?cluster=devnet)

The program is product-native evidence, not a decorative counter: after a client files a Jesse paper record, the receipt view can prepare a canonical hash of that reviewed receipt’s economic and evidence terms, ask the connected Solana wallet to sign one devnet transaction, verify the signed message server-side, and file a receipt PDA seeded by owner + receipt hash. The account stores the owner, hash, paper/live mode, timestamp, venue, instrument and quote id. Added after the hackathon window: the owner can strike a filed receipt, which writes a tombstone timestamp into the same account — the filing and the strike both stay visible on-chain, double-strikes are rejected, and the same receipt hash can never be re-filed (a corrected receipt hashes differently and files as its own account). The program never holds tokens, routes an order, or executes a trade; the xStock quote itself remains a Solana mainnet venue estimate.

Build the program with Solana platform tools v1.58 or newer:

```bash
cargo-build-sbf \
  --manifest-path programs/claflin-receipt/Cargo.toml \
  --sbf-out-dir target/deploy \
  --tools-version v1.58
```

The web app does not need local Solana tools. `SOLANA_DEVNET_RPC_URL` may override the default public devnet RPC for the prepare/submit routes.

Suggested sub-three-minute demo path: open Jesse Room, instruct “buy 10 USDC of NVDAx”, show the real Jupiter quote and risk receipt, file the paper record, sign the optional devnet attestation, then show the transaction/receipt account and the Rust source. Voice the same instruction through ElevenLabs if the demo starts with the receiver already live; do not spend time re-explaining setup.

## One front door

`/` is Claflin's front door. A fresh visit opens the foyer and house book; a chosen or remembered desk then puts the ticket or the line first, with the room around it. No welcome wizard, broker questionnaire, ratings, automatic microphone request, wallet bootstrapping, or chain picker precedes the work.

The current release supports **paper estimates on Base, Solana and Robinhood Chain**, an env-gated Base execution path, and Jesse's dual-env-gated Solana live path. Paper remains the default; live settlement appears only where the selected desk supports it.

1. Give the house an instruction, or choose a verified offering from the house book.
2. Compare the concrete product terms — issuer, mandate, settlement rail, venue, quote asset, and desk coverage. Similar exposures on different rails are separate offerings, never silent substitutions.
3. Open an eligible desk. The selected offering travels in `?offering=` and seeds that desk's own draft context without borrowing another desk's state.
4. Specify the supported side and amount, then review a verified, time-limited venue estimate.
5. For live settlement where the selected desk supports it, connect the appropriate wallet and explicitly authorize the rail-specific transaction. Live review and authorization remain separate from paper filing.
6. Alternatively, explicitly record a paper trade. Recording always saves a simulation, even when live execution is enabled.
7. Return to Your record for paper records and live transaction history, pin a mark to the desk, or use a record as a new draft.

The Base live path builds Aerodrome router transactions, submits them through the client's Privy wallet integration, and checks transaction receipts. Jesse's live path prepares a fresh wallet-bound Jupiter order, verifies the signed message against the proposal, submits it, and reconciles the result. Base swap hashes are saved locally after submission returns; Jesse proposal status and signatures live in the short-lived server-side proposal store (Redis, with memory fallback). Pending or unknown entries can be reconciled without resubmitting. Live history is transaction evidence, not a holdings view. A successful receipt or confirmed signature, not a quote or submitted operation alone, establishes the displayed outcome.

A selected offering may preselect the instrument, but it never preselects an amount or authorization. Paper records are simulations, not fills, submissions, wallet positions, or call receipts. They live in this browser first. Visiting Arbitrum is a closed room — an approval from one desk cannot come with you. Jesse’s, Tennie's and Halley's records stay browser-local (no account sync). When an optional account is configured and the client is signed in on Hetty, new Base records are also copied to that account (best-effort; local storage stays authoritative; deletes are local-only and can reappear from the account copy). Records are visible to anyone using that browser profile.

**Voice & Dictation:** 
- **AssemblyAI Dictation (Input / Audit Trail):** Dictation on the trading ticket uses AssemblyAI's synchronous Dictation API (`POST /api/dictation` routing to `dictation.assemblyai.com/transcribe`). Spoken instructions (e.g., *"Buy 100 USDC of NVDA"*) have disfluencies (*"ums"*, *"ahs"*) stripped at the speech model level, outputting a clean, auditable transcript that automatically structures the order ticket draft. See [docs/VOICE.md](docs/VOICE.md).
- **AssemblyAI Voice Agent API (Jesse's line):** Jesse can run on AssemblyAI's Voice Agent API instead of ElevenLabs. The browser gets a single-use token from `POST /api/desk/jesse/voice-agent/token` (the key stays server-side; sessions are capped at 10 minutes), opens `wss://agents.assemblyai.com/v1/ws`, and sends one `session.update` carrying the same prompt and client tools as the ElevenLabs agent (`lib/jesse/assemblyai-agent.ts`, handlers shared in `lib/jesse/desk-tools.ts`). **Progressive tool reveal** keeps `record_paper` unregistered until a quotation is in review, and it runs in `hold` mode; tool results are released only on `reply.done`. Enable it with `NEXT_PUBLIC_JESSE_VOICE=assemblyai`, or per visit with `?line=assemblyai`. ElevenLabs stays the default. See [docs/VOICE.md](docs/VOICE.md).
- **ElevenLabs ConvAI (Output / Broker Persona):** “Ring Hetty,” lifting the desk receiver, or pressing `H` (outside form fields) opens the selected desk's live ElevenLabs ConvAI session (`POST /api/hetty/session` for Hetty; `POST /api/desk/jesse/session` for Jesse; `POST /api/desk/tennie/session` for Tennie; `POST /api/desk/halley/session` for Halley; API keys and agent ids stay server-side). The call button, receiver, and key share one line signal; session lifecycle stays in the call panel. Tool calls are *client tools* that execute against the selected desk controller in the caller's browser — they can choose the covered instrument, set the instruction and amount, request an estimate, describe the desk, pin a watched mark, share the desk's note of the day, and record paper only on explicit confirmation. Voice cannot sign, submit or reconcile transactions. Real trades require the caller's explicit live action on the ticket and wallet authorization; voice recording remains paper-only. Hetty's provisioned agent is `ELEVENLABS_AGENT_HETTY` (see `scripts/create-hetty-agent.mjs`); Jesse's setup is documented in [Jesse desk](docs/DESKS.md); Tennie's agent is `ELEVENLABS_AGENT_TENNIE` (see `scripts/create-tennie-agent.mjs`); Halley's agent is `ELEVENLABS_AGENT_HALLEY` (see `scripts/create-halley-agent.mjs`). If a voice session is not configured, the rest of the desk is unaffected.

**Account and wallet:** `NEXT_PUBLIC_PRIVY_APP_ID` enables Privy sign-in; `NEXT_PUBLIC_PRIVY_CLIENT_ID` is optional. Sign-in never gates the tape, estimates, paper records or ringing a desk. An account supports best-effort Base paper backup and write-only transcript storage. Live Base execution additionally requires a connected wallet, input tokens, ETH for gas and explicit wallet authorization. Jesse live uses a Solana wallet under its own flags. Sign-in alone neither authorizes spending nor proves eligibility.

**Live execution boundary:** Base transaction preparation, wallet signing, submission and receipt reconciliation are implemented, gated by `NEXT_PUBLIC_LIVE_EXECUTION_ENABLED=true`. Jesse’s Solana live path is implemented behind both `NEXT_PUBLIC_JESSE_LIVE_ENABLED` and `JESSE_LIVE_ENABLED`. Each desk initially selects live mode only when its live capability is enabled; paper recording remains available. See [Live Base Execution](docs/HISTORY.md) for the previously recorded mainnet smoke-test result and setup. The read-only Coinbase Verifications check (`/api/eligibility` — Verified Account plus a non-restricted Verified Country) gates the Base live path **fail-closed**, re-checked inside the execution hook before the wallet is asked to sign; a Coinbase-scoped self-declaration is required alongside it. Funding, allowances, product access policy and outcome verification remain distinct concerns. Night presentation never grants spending authority. Paper trading never grants spending authority.

## Local development

Node 24 (pinned in `.nvmrc` and `package.json` `engines`; CI, Docker and the Hetzner deploy preflight read the same major). pnpm comes from `packageManager` via `corepack enable`.

```bash
nvm use        # or any manager that reads .nvmrc
pnpm install
pnpm dev
```

Open `/`. Wallet, ElevenLabs, Privy and Redis setup are not prerequisites for the current paper desks. The Base quote service uses Base's public RPC by default; configure `BASE_RPC_URL` for an appropriate production provider. Jesse's Jupiter quotes work keyless by default; configure `JUPITER_API_KEY` only for higher provider limits. Production hosts: frontend `https://claflin.trustfall.xyz`, API `https://api.claflin.trustfall.xyz`. Set `NEXT_PUBLIC_APP_URL` for deployment metadata. Do not expose provider credentials through public environment variables.

The old client routes—including `/desk`, `/marketplace`, `/demo`, `/profile`, `/dashboard`, `/list-your-broker`, broker profiles and the old admin pages—redirect to `/`. `/desk-study` and `/widget-probe` are development-only references, absent from client navigation and unavailable in production.

Public marketplace APIs (`/api/agents` and descendants, `/api/ratings`, `/api/sdk/register`) return **410 Gone** through the routing layer. Directory seeding, public broker submission and onboarding analytics are not setup steps or product milestones. No database rows were deleted by this cutover.

## Code organization

| Responsibility | Source |
|---|---|
| House identity and desk directory | `lib/house.ts` |
| Mandates, concrete offerings, desk coverage and estimate envelopes | `lib/desk/contracts.ts`, `lib/desk/mandates.ts`, `lib/desk/offerings.ts`, `lib/desk/registry.ts`, `lib/desk/estimates.ts` |
| Entry parsing, saved desk preference and `?offering=` validation | `lib/house-entry.ts` |
| Canonical desk identity, broker voice contracts and accepted example-call data | `lib/desktop.canon.ts`, `lib/brokers/contracts.ts`, `lib/foyer/example-call.ts`, `components/foyer/AnnotatedExampleCall.tsx` |
| Period desk notes and words of the house (one note or term of the day, never advice) | `lib/desk-notes.ts` |
| Sourced education catalog, broker examination methods, delayed-tape practice | `lib/education/`, `components/desk/EducationTopic.tsx`, `app/practice/delayed-tape/` |
| Root document, foyer and desk composition | `app/layout.tsx`, `app/page.tsx`, `components/desk/HouseFoyer.tsx`, `components/desk/HouseOfferings.tsx`, `components/desk/WorkingDesk.tsx` |
| Room view + fixture study | `/?desk=jesse&view=room`; `app/night-desk/page.tsx` (redirect / `?study=1`); `components/night-desk/` (scene + study); `components/desk/RoomPresentation.tsx`; `lib/room-view-projection.ts`; `lib/desk-presentation.ts`; `styles/desk-craft.css` |
| Intent, estimate, offering hydration and paper-record interaction | `lib/trading/useTradingDesk.ts` |
| Ticket, board, tape and record presentation | `components/desk/TradeTicket.tsx`, `components/desk/PaperLedger.tsx`, `components/desk/DeskBoard.tsx`, `components/desk/TickerTape.tsx`, `components/desk/PaperHistory.tsx` |
| House mark and desk instrument | `components/desk/HouseMark.tsx`, `components/desk/DeskInstrument.tsx`, `lib/desk-instrument.ts` |
| Explicit units and canonical catalog | `lib/trading/domain.ts`, `lib/trading/catalog.ts`, `lib/tokenized-stocks.ts` |
| Offering presentation, instruction matching and desk eligibility | `lib/desk/offerings-presentation.ts`, `components/desk/HouseOfferings.tsx` |
| Base estimate service and RPC integration | `lib/trading/quotes.ts`, `lib/trading/aerodrome.ts` |
| Desk adapter resolution, quote and marks routes | `lib/trading/adapters.ts`, `app/api/desk/[deskId]/quote/route.ts`, `app/api/desk/[deskId]/marks/route.ts` |
| Thin HTTP boundary | `lib/trading/http.ts`, `lib/api-client.ts`, `app/api/stocks/quote/route.ts`, `app/api/stocks/marks/route.ts` |
| Indicative tape marks (Chainlink on Base; Jupiter venue-duplex marks on Solana — reference, never offers) | `lib/trading/marks.ts`, `lib/trading/marks-shared.ts`, `lib/trading/useReferenceMarks.ts`, `lib/trading/adapters/jupiter-marks.ts` |
| Market clock, broker voice and the ring-on-arrival line | `lib/market-clock.ts`, `lib/use-market-clock.ts`, `lib/desk/broker-voice.ts`, `lib/desk/broker-take.ts`, `lib/trading/line-signal.ts`, `components/desk/BrokerLine.tsx` |
| House presence grammar (blotter hearables, blank slip, receiver, room clock, shared copy) | `components/desk/BlotterHearables.tsx`, `components/desk/ReceiverShell.tsx`, `components/desk/RoomMarketClock.tsx`, `lib/desk/ui-copy.ts` |
| Solana instruments, estimates, paper, receipt attestation and live evidence | `lib/solana/`, `programs/claflin-receipt/` |
| Meteora DBC launch desk (paper-first; tracker token, quote catalog, Pyth anchor, curve estimates) | `lib/meteora/`, `components/desk/HalleyDeskSurface.tsx`, `app/api/desk/halley/estimate/route.ts` |
| Shared draft/review transitions and local persistence | `lib/trading/workflow.ts`, `lib/trading/paper-records.ts` |
| Live execution journal (approvals, submitted/confirmed swaps) | `lib/trading/live-journal.ts`, `lib/trading/useLiveJournal.ts`, `lib/trading/useDeskExecution.ts` |
| Desk slips (commemorative first-paper / first-live keepsakes) | `lib/trading/desk-slips.ts`, [docs/PRODUCT.md](docs/PRODUCT.md) |
| Filed paper receipt portraits | `components/desk/ReceiptPortrait.tsx`, mounted by Hetty and Jesse tickets for filing and archive views |
| Delight: spoken-line caption, since-last-visit tray deltas, ledger export | `lib/trading/tray-deltas.ts`, `lib/trading/ledger-export.ts` (wired in `WorkingDesk.tsx`, `DeskBoard.tsx`, `TradeTicket.tsx`, `PaperLedger.tsx`) |
| Optional account, paper backup, transcript write | `components/auth/AuthProvider.tsx`, `lib/auth.ts`, `lib/trading/usePaperSync.ts`, `app/api/paper/route.ts`, `app/api/hetty/transcript/route.ts` |
| Voice dictation input (AssemblyAI) | `app/api/dictation/route.ts`, `lib/dictation/useDictation.ts`, `lib/trading/dictation-parser.ts`, `components/desk/TradeTicket.tsx`, [docs/VOICE.md](docs/VOICE.md) |
| Desk voice sessions (ElevenLabs) | `components/desk/HettyCall.tsx`, `components/desk/JesseCall.tsx`, `components/desk/TennieCall.tsx`, `lib/trading/voice-tools.ts`, `lib/robinhood/voice-tools.ts`, `lib/meteora/voice-tools.ts`, `components/desk/HalleyCall.tsx`, `lib/desk-notes.ts`, `lib/education/`, `app/api/hetty/session/route.ts`, `app/api/desk/jesse/session/route.ts`, `app/api/desk/tennie/session/route.ts`, `app/api/desk/halley/session/route.ts` |
| Eligibility check (source only; not a paper-desk surface) | `lib/eligibility.ts`, `app/api/eligibility/route.ts` |
| Shareable paper-intent links | `lib/share.ts` |

Trading uses decimal strings and integer base units. The Base service verifies chain, pool/factory, token order, decimals and output at a recent block; Solana estimates preserve mint identity, amount units and Jupiter route evidence. Estimates are never called executable orders. Reference observations have explicit freshness and uncertainty labels.

Older voice, billing, registry and webhook modules remain implementation scaffolding, not the client-facing identity system. They are not mounted by the root layout. Arbitrum billing and identity configuration are independent of Base trading. Retained settlement is not a stock execution adapter.

## Verification

- `pnpm test` — domain, quote, paper-record, route-cutover and retained infrastructure tests.
- `pnpm typecheck` — TypeScript verification.
- `pnpm exec next build --webpack` — production compilation without the repository's destructive standalone postbuild cleanup. Deployment packaging is a separate operation.
- `pnpm lint` — ESLint; currently reports warnings but no errors.
- `pnpm check:canon` and `pnpm check:broker-voice` — scan source copy against the canonical desk labels and broker contracts; an empty scan fails.
- `CI=true pnpm test:e2e` — maintained desktop and phone journeys against a previously built production bundle. Install Chromium first with `pnpm exec playwright install chromium`. Four maintained journeys pass; 14 legacy tests remain explicitly skipped, not accepted.
- `pnpm check:room-budget` — after a production build, measure both views in local headless Chromium and compare against the previous successful baseline. A passing regression check does not establish that the absolute budgets or real-device gates are met.

The [2026-10-03 validation record](docs/RELEASE_VALIDATION.md) covers the integrated feature repairs and dependency updates: 1,311 tests, typecheck, copy checks, production build and the four maintained browser journeys passed; lint reported 44 warnings and no errors. Provider stubs and local checks do not certify live voice, wallet execution, hosted CI, every recovery path, or real-device performance.

## Product rules

- The old approach is retired, not a compatibility target. There are no existing-user or collaborator constraints requiring it to remain in the product.
- Preserve useful implementation capabilities selectively; do not preserve the old discovery, onboarding or billing-led experience.
- Give the client one coherent place to work. At the house, the first semantic thing is the instruction and concrete offerings; inside a desk, it is the ticket or the line. Do not list page inventory as the product, make the first broker the house identity, or present the settlement rail as the strategy.
- Explain permissions and terms at the relevant action rather than build a prerequisite tour or a house-strategy grid.
- Keep paper mode, product identity and material terms clear. Put technical metadata in the relevant details, not the welcome headline. Say paper mode once — `MODE_HINTS` behind the ModeStamp ⓘ + `LINE_FOOT` at the line foot; no duplicate `title=` on tape/wire/ModeStamp/ledger/dictation/call-foot (91ce5d6).
- A provider configuration or historical token listing is not evidence of operational readiness.
- Sign-in alone is not trade authority. Live execution requires the explicit approve/execute wallet ceremony; a passing eligibility check is not access on its own.
- Use the existing Next.js/React/TypeScript, ethers, Zod, Tailwind and Three.js stack; do not introduce a framework migration for this cutover.

## Canonical documentation

Ten documents own every concern — see [docs/README.md](docs/README.md) for the index and the phase/stage naming rules.

- [Product](docs/PRODUCT.md): direction, principles, desk canon, eligibility & venue compliance, auth & access, desk slips, house artefacts.
- [Architecture](docs/ARCHITECTURE.md): domain boundaries, integration evidence, error resilience, retained legacy references.
- [Desks](docs/DESKS.md): Jesse (Solana) and his market evidence, Halley (Meteora launch desk); pointers for Hetty and Tennie.
- [Voice](docs/VOICE.md): dictation, desk voice sessions, AssemblyAI Voice Agent line, tool-safety boundaries.
- [UX](docs/UX.md): UX improvement plan, foyer anatomy ("the foyer is the line"), funnel metrics.
- [Operations](docs/OPERATIONS.md): deployment (Vercel + Hetzner), Redis keys, performance and the room-view motion budget.
- [Release validation](docs/RELEASE_VALIDATION.md): dated integration evidence, deferred dependency upgrades, and outstanding acceptance.
- [Live Desk Avatar plan](docs/LIVE_DESK_AVATAR_PLAN.md): the secondary Base sprint: Hetty's avatar and state-sync broadcast; contest closes 12 Dec.
- [History](docs/HISTORY.md): digest of closed contest packs (Stocklana, AssemblyAI, World's Fair, Base Quest, live-Base sprint), the critical evaluation, and removed infrastructure.
- [Roadmap](ROADMAP.md): current state and next release gates.
