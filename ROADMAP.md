# Claflin Roadmap

**Updated: 2026-12-06.** December is one campaign — the house that labels the price — not three competing entries. Long Tail's evidence rail shipped to production on 3 Dec; the submission target is the week of 8 Dec, not the 15 Dec deadline. Stocks Maxxing is committed, not exploratory: the coin launches at the marathon, and the two unblockers (coin flywheel choice, LiveKit Ship upgrade) are this week's decisions. The weekend liquidity observation runs 5–6 Dec — the only weekend window before the Stocks Maxxing close, and build-in-public content in its own right. The Reactive entry is submitted and under review, frozen at `2fc7036` with zero proof-relevant drift since. Dev3pack is closed; its risk receipt and attestation remain product infrastructure. Halley's slip
UX Phases 1–5 are landed and verified ([docs/DESKS.md §12](docs/DESKS.md)); 1,742 tests, typecheck and hosted CI clean as of 6 Dec. The next campaign is already in motion: the Arbitrum Mentorship × Robinhood Chain application was submitted 6 Dec, and its readiness program owns Q1 sequencing below. Feature repairs and validated small dependency updates are integrated on main; release limits are recorded in [docs/RELEASE_VALIDATION.md](docs/RELEASE_VALIDATION.md). World's Fair strategy remains one house across three ecosystem tracks (Solana + Base + Robinhood Chain); Tennie is the third desk via verified read-only inputs; Meteora/Halley remains a spike-gated Earn sidetrack add-on. The World's Fair plan is digested in [docs/HISTORY.md](docs/HISTORY.md). The old directory/onboarding product is retired. Claflin is a curated, trade-first brokerage house with one coherent client desk. There are no existing-user or collaborator requirements to preserve the former experience. Desk-slip provenance (belonging without fake equity) is sequenced in §6 and [docs/PRODUCT.md](docs/PRODUCT.md).

[Product Direction](docs/PRODUCT.md) owns jobs, principles, and information hierarchy. [Architecture](docs/ARCHITECTURE.md) owns contracts and integration evidence. [Auth and access](docs/PRODUCT.md) owns identity tiers. This roadmap owns sequencing, known gaps, house-desk order, and release gates.

## December evidence and handoffs

Start with three client questions, not three versions of the same demo:

| Question | What to show | What stays out of the claim |
|---|---|---|
| What price am I looking at? | **Long Tail:** [Jesse's desk](https://claflin.trustfall.xyz/?desk=jesse). The new CoinGecko panel compares an xStock, a tokenized-asset aggregate and a Solana pool. The ticket and Jupiter quote predate the entry. | A pool mark or total reserve is not a sized sell quote, a fill or an input to the deployed Reactive contracts. |
| What can act while I am away? | **Reactive:** [Build 53152](https://dorahacks.io/build/53152) and its [submission record](spikes/reactive-standing-instruction/SUBMISSION.md). Keep `reactive-omni-2026` at `2fc7036`; develop on `main`. The commit pins the code, not the public RPC state. | Lasna and Base Sepolia, mock venue only. No Solana enforcement, custody decision or production promise. |
| What did a client actually do? | **Stocks Maxxing:** [Hetty's plan](docs/LIVE_DESK_AVATAR_PLAN.md). Show a Base estimate and its risk receipt in the room. For traction, separately verify eligible, user-initiated Base transactions in the contest window. | A paper record is not a trade. Neither an observer, a social impression, a research quote nor a testnet callback counts as Base mainnet traction. |

The shared research question is whether an exit of a *specified size* would even quote when the underlying market is closed. Use the weekday observation and weekend procedure in [§4a](#weekday-quote-baseline). Don't wire a market-data API to a signing path to make the demos look connected.

## Current product

- `/` is Claflin's front door. On a fresh visit it opens the foyer and house book; `/desk` is an alias, not a second product. Former marketplace, demo, profile, dashboard, broker-profile, listing and admin pages redirect to `/`.
- No onboarding wizard, broker questionnaire, directory, ratings, streaks or free-call funnel is mounted. The paper desk does not require a wallet, an account, or a microphone.
- The house book resolves a natural-language instruction into verified offerings. Comparable exposures stay separate when issuer, terms, instrument, rail, venue or desk coverage differ; only open desks with actual coverage are shown. `?offering=` carries the selection and is removed when it does not cover the selected desk.
- The seated first pass put the ticket and the line on one writing surface and removed the competing hero, empty continuity sections, and future-desks grid. A first-run lead (`The desk hears you.`) states the promise only while the ticket is untouched — with tappable hearable example lines — and retires on the first instrument; it is not a returning hero. A quiet footer return (`Back to your ticket`, smooth scroll with reduced-motion respect) keeps the colophon from stranding the work. Line/ticket promise copy is explicit: Hetty fills the ticket and reads it back, mic stays off until the caller talks, and nothing is filed without review (`Talk it through with Hetty`, idle `data-cue` with a reduced-motion-safe glow). The ticket title and a dictation rail speak in the same voice grammar. Paper/live mode is said once — `MODE_HINTS` behind the ModeStamp ⓘ, `LINE_FOOT` at the line foot, brass rule + lamp + thud with one-time captions — with no duplicate `title=` on the tape, wire, ModeStamp, ledger, dictation bar, ticket closing states or call foot (91ce5d6); the blank slip no longer re-sells the ring (foyer owns the pitch). The physical room, Claflin display identity, and receiver still-then-WebGL swap are in place. Remaining work is completion, recovery, and comprehension — not more rooms.
- The job is instruction → offering → eligible desk → estimate → review → local paper record, optionally driven by the line, plus explicit live settlement where the selected desk supports it. The ticket, voice tools, and receiver share one foreground document; browsing a filed record is read-only. After filing, the compact ledger sits in the working area; the archive opens from there. Surfaces exist to serve that job: ticket, tape, board (when something exists), shareable `?intent=` drafts. They are not a landing inventory.
- A live tape (`/api/stocks/marks`) shows indicative Chainlink reference marks for the quote-supported instruments — never offers — with explicit stale/unavailable labels. Tape marks load the instrument into the ticket. The receiver is a working hand on the line (with the call button and `H` key via `claflin:line-signal`); handset pickup is reserved for an actual voice connection, not a pending quote. First paint is a still from the model; WebGL replaces it after a matching frame. While the line is live the room leans in (warmer lamp, paused tape).
- A live ElevenLabs voice session (“Ring Hetty” / lift the receiver / `H`) drives the same draft through client tools executing in the caller's browser: `choose_instrument`, `set_instruction`, `set_amount`, `request_estimate`, `describe_desk`, `record_paper`, `cancel_instruction`, `watch_mark`, `share_desk_note`. Session URLs are minted server-side (`/api/hetty/session`); the agent id and API key never reach the client. Hetty cannot sign, submit or reconcile — she drafts, quotes and records paper only, and speaks the desk's live/paper mode on every empty-ticket opening. The desk note is spoken verbatim from the house record — once per call, attributed, never advice, never an improvised quote. She belongs on a nameplate, not as the principal heading.
- Hetty's read-only Aerodrome estimates use `MixedRouteQuoterV3`, the verified factory selector and canonical USDC pool identities. Buy amounts are USDC spend; sell amounts are token quantity. Amount math uses strings and integers.
- The workflow supports review, edits, expiry, refresh, cancellation and explicit recording of simulated outcomes in browser-local storage. Optional Sign in (Privy, env-gated) copies paper records to the account and writes call transcripts server-side. Sync is best-effort: local storage stays authoritative; deletes are not propagated; transcripts have no client read surface; ringing Hetty does not send the account token. This is not live access.
- Hetty's wallet signing, two-step approval/execution and live receipt reconciliation exist behind `NEXT_PUBLIC_LIVE_EXECUTION_ENABLED` (see `docs/HISTORY.md`); with the flag off the desk stays paper-only. A durable live journal (`claflin.live.v1.*`) persists approval and swap hashes as soon as submission returns, reconciles pending/unknown rows after reload without resubmitting, and shows them beside paper in Your record — historical transactions, not holdings. A read-only Coinbase Verifications check exists in source (`lib/eligibility.ts`, `/api/eligibility`) for a later authority tier. It is not shown on the paper desk.
- Public broker discovery/listing and ratings APIs return 410 through the routing layer. Former provider/settlement modules remain source infrastructure, not the product's identity or navigation model. No database deletion was performed.
- `/desk-study` and `/widget-probe` are development references only and return not-found in production.
- `/night-desk` redirects to live Jesse Room view (`/?desk=jesse&view=room`). Fixture study: `/night-desk?study=1`. `/` opens the house book on a fresh visit; Jesse opens through an eligible offering or the direct `?desk=jesse` deep link ([docs/DESKS.md](docs/DESKS.md)).
- House sequence (Tennie / Halley / Arbitrum) lives in §5. It is strategy, not first-page IA. Tennie’s Robinhood Chain desk is open — paper-only by design, with an ElevenLabs line like the other desks; Halley’s Meteora launch desk on Solana is seated paper-first (tracker-token launch estimates and filed records by default; live launch implemented behind dual flags, devnet-verified, no mainnet mint yet; slip UX per the [desk canon](docs/PRODUCT.md) and the Halley desk doc (§12)); Arbitrum stays a closed room: no quote, no paper file, no live order, and no transplanted approval. Jesse’s Solana desk is open; live settlement remains separately gated. A four-card chain grid must not return.
- Paper success is a filed paper record, not a live outcome. Live journal document types are approval, submitted swap, and confirmed swap; statuses remain `submitted`, `pending`, `filled`, `failed`, `unknown`.
- Hetty and Jesse mount receipt portraits for filed paper records and archive views. The foyer has one worked-example section and aligned register stops; its renderer supports an accepted transcript, paper slip and optional real audio, but no recording is accepted yet.
- The foyer's empty right fields now carry period furniture instead of dead ink — a ghost ledger ground, a quotation column fed by the wire's own marks (no new fetches, per-row UTC stamps), the day's house sheet beside the example call, clerk's marginalia, a posted-rules plate and a printer's colophon — responsive (ghost ground and quote column are desktop-only; the rest reflow or simplify on mobile) and all either real data or plainly ornamental ([docs/PRODUCT.md](docs/PRODUCT.md)). None of it changes the paper/live compliance surface.
- The house board shows venue evidence with observation time and volume where available. Tennie uses provider observation timestamps rather than fetch time; Base stock gaps require fresh evidence and a known corporate-action multiplier read at the same block as the feed.

## Current opportunity: Stocks Maxxing (open, closes 12 Dec 2026)

The live contest is Base's **Stocks Maxxing Season** (5 Nov – 12 Dec 2026;
Base's 5 Nov announcement said 5 Dec, the Official Rules and Quest page say
12 Dec). $100k+: $50k Base tracks, $48k partner prizes, $6k community-voted
build-in-public. Judging is **50% verified onchain traction / 25% product /
25% build-in-public**. Tracks: Meme and Community Economies (Stonks Exchange,
o1, Feel.cash, Hydropump), Agentic Stock Finance (Bankr, BaseStonk),
Programmable Stock Markets.

The sprint is [Live Desk Avatar](docs/LIVE_DESK_AVATAR_PLAN.md): Hetty gets a
body and a live room, a Feel.cash coin paired against a tokenized stock, and a
launch-day marathon. Two constraints govern sequencing: **traction is half the
score and must be onchain**, and **the streaming-token model decays without a
holder flywheel** (Pump.fun livestream data: ~20% of such coins down >90% from
peak, 34% down 70–90%). The plan's Phase D answers both — file the paper record
onchain, and choose the coin's flywheel before launch.

**Decision 2026-12-04: committed, as a marathon launch event.** The earlier framing — secondary, resumed only with calendar to spare — undervalued three things. First, the 50% traction weighting cuts both ways: most entrants will score near-zero on half the rubric, so modest *real* traction is competitive rather than hopeless. Second, the contest exists to incentivise exactly the activity it measures: a launch event whose participants choose to transact is the game, not a circumvention of it. Third, the artifacts multiply across December rather than compete. What the cautious framing got right, and what stands unchanged: paper records are not trades, house wallets are not users, operator tests and views are not traction, the streaming-token decay data is a flywheel-design constraint rather than a reason to stay out, and the coin's risks are stated on the tin — honesty is the differentiator no pump-and-dump competitor can copy.

Status 2026-12-04: Phase B engineering is merged, the two-browser hearing test **passed 2026-11-28** and the production flip is done (`NEXT_PUBLIC_HETTY_BROADCAST=true` live; see the hearing-test log in the plan). The critical path is Phases 0 (Feel.cash coin launch — unblocked: Phase A avatar + hearing test both done), C (marathon + build-in-public) and D (onchain traction), re-sequenced around one insight: **the coin launches at the marathon, not before it** — the event is the distribution, and the format compresses community-building into a single moment precisely because eight days is short for growing one and long for everything else. The two unblockers are this week's decisions: the LiveKit **Ship ($50) upgrade** (Build hard-caps at 5,000 participant-min; the marathon needs ~7,920) and the coin-flywheel choice. The 5–6 Dec weekend is the rehearsal-and-evidence window: the §4a liquidity observation, build-in-public momentum, and — if both unblockers land in time — a no-coin format rehearsal that spends nothing but attention.

## Active opportunity: Long Tail — Solana × CoinGecko (1–15 Dec 2026)

**Active pursuit 2026-12-02 — Solana focus; entered-not-yet-submitted.** Facts verified from the Superteam Earn
listing and builder-kit reporting on that date. Build window **1–15 Dec**,
submissions close 15 Dec 23:59 UTC, results 22 Dec. Entry rules: a working
product that **uses Solana**; **CoinGecko data core** to the product, not a
decal; pre-existing projects admitted only with **a clearly new feature started
in-window** (pre-existing code disclosed — a discipline this repo already keeps,
see README §Dev3pack Solana evidence); `Data by Coingecko API` attribution on
every screen showing the data; a leaked API key is disqualifying (the house
already keeps all provider keys server-side). Prize honesty, same standard as
the Dev3pack note: **$25k USDC cash** across all four tracks — $3k / $2k /
$1.25k to the top three per track; places four and five are API plans only. The
advertised $100k+ is mostly one-year CoinGecko API subscriptions (Lite/Analyst),
which are not cash. Tracks: trading & financial markets; AI agents; consumer
apps; analytics/data/media. Registration is free and carries complimentary
Analyst plan access through 31 Dec — claiming it is evaluation, not a commitment
to enter.

**Status 2026-12-04 — feature shipped, submission next, target early.** The Jesse evidence rail is live in production (3 Dec roll-out): the independent-check panel compares the mint-verified xStock, CoinGecko's tokenized RWA aggregate and the Solana pool, with `Data by CoinGecko API` attribution visible on the ticket. The narrated walkthrough (v3, 60 seconds) is cut and reviewed. What remains is mechanics, not product: publish the video, write the entry, file on Superteam Earn. Before filing, confirm what the submission form requires (writeup length, video visibility, links). Target the week of 8 Dec — an early submission is done and public, and doubles as the credibility anchor and build-in-public evidence for the rest of the December campaign.

**Why this one is not a sponsor-decal contest.** The house has a standing
evidence gap this data genuinely closes. Jesse's numerical compare depends on a
Pyth Pro trial entitlement and a Lazer daemon writing snapshots — without them
the panel stays honest-unavailable, and the venue duplex is documented as free
evidence, "not Pyth Pro quality or an exchange print" ([docs/DESKS.md](docs/DESKS.md)
§Known limits). CoinGecko's coverage — tokenized stocks, real-time and
historical prices, and GeckoTerminal DEX pool/trade/OHLCV data across Solana
venues including Meteora — is exactly the reference layer that gap names. The
test the house applied at Dev3pack was that the in-window feature must
strengthen the core desk rather than wear the sponsor's logo; the risk receipt
passed it because it was never Dev3pack-only. A CoinGecko evidence rail passes
the same test: it is house infrastructure whether or not the contest is entered,
and the contest happens to require precisely it. That is the alignment case.

**The collision, resolved as one campaign (2026-12-04).** The December opportunities are not three entries competing for hours but one offensive — the house that labels the price — whose artifacts multiply: the Jesse walkthrough and its social posts are the Long Tail submission core, the Stocks Maxxing build-in-public stream and proof of the letter concept at once; the weekend liquidity measurement is evidence depth for Long Tail, content for build-in-public and the honesty story; the adoption cohort is measurement, seed community and first real users in one; the marathon is product, traction engine and the experience testers describe to friends. Sequence: weekend liquidity observation 5–6 Dec; the Stocks Maxxing unblockers (flywheel, LiveKit) decided the same days; Long Tail submission mechanics in the week of 8 Dec — early, not at the deadline; the marathon and coin launch inside the 8–12 Dec window; 12–15 Dec is margin. Finished early everywhere, scrambling nowhere. The rail itself was small precisely because the seams already existed: the comparison route already returned honest `unavailable`, evidence rows already flowed into the risk receipt, and the marks adapter already multiplexed sources — and it shipped on 3 Dec, inside this frame.

**Candidate scope, in order of preference:**

1. **Jesse evidence rail (primary).** `f7d16b5` added the independent-check panel to the existing ticket. Compare the mint-verified xStock token, CoinGecko's **tokenized** RWA aggregate (not a share price from an exchange), and the Solana pool. Do not credit the pre-existing receipt or gap strip with this new data unless it is actually wired there. Track: trading & financial markets.
2. **Halley long-tail surveillance (thematically pure, larger).** The
   hackathon is named for the long tail of tokens, and Halley is the long-tail
   desk: GeckoTerminal reads of real Meteora DBC launches — curve progress,
   graduation rates, post-graduation pool state — would make the desk observe
   real launches rather than only project hypothetical ones. Rejected as the
   entry scope for this window: it is a new surface, not a rail, and conflicts
   with the completion-over-more-rooms canon at sprint scale. Recorded so it is
   picked up deliberately, not rediscovered.
3. **Cross-link regardless of entry.** The §4a liquidity spike — measuring
   executable depth on real venues across weekend/weekday hours — is a
   measurement GeckoTerminal pool data directly serves. That spike is
   decision-independent and cheap; whether or not Long Tail is entered, the
   free Analyst window (through 31 Dec) is the right time to run it.

**Rail efficiency — landed 2026-12-02, follow-ups roadmapped.** The Analyst key buys 500 calls/min but only 500k credits/month, so the rail is tuned for call count: the three legs fetch in parallel, concurrent readers share one in-flight build, transient 429s/5xx serve the last good proof flagged stale rather than blanking the panel, and the route carries a shared 60s edge cache — roughly one origin proof per instrument per minute regardless of viewers. Still on the roadmap: pinning the mint check (it never changes; re-verify daily), per-leg TTLs (venue pools move in seconds, the RWA tokenized aggregate barely moves on weekends), a scheduled warmer fixing spend at a flat ceiling no matter the traffic, and a daily usage-meter read so overage ($0.0005/call past 500k) is seen before it is billed.

**8 Dec ship decision: not green on 3 Dec.** On the allowlisted AAPLx, the same-origin proof URL and the direct Hetzner API URL both returned HTTP 404 HTML, not even an `unavailable` JSON proof. That is a deployment gate, not evidence of a bad API key. See the [two-host check](docs/OPERATIONS.md#jesse-independent-check-release). Before recording the entry, verify one `comparable` response and its visible attribution on Jesse's ticket, verify the server-only key boundary, then record a short walkthrough with the in-window change and pre-existing desk clearly distinguished. If those checks fail by 8 Dec, do not submit the demo as working. No new desk or live-trading release is needed.

## Program application: Arbitrum Mentorship × Robinhood Chain (submitted 6 Dec 2026)

**Facts, verified from the official program page.** Cohort 2 of the Arbitrum Mentorship Program in collaboration with Robinhood Chain: 12 weeks, fully remote, **5 Jan – 25 Mar 2027**, up to 15 teams, ~4 h/week programmed time against an expectation of full-time building, no equity or token allocation for participation, investor preparation plus a remote Demo Day with 50+ investors, and a **$100k total prize pool shared among top teams** (discretionary; prizes may carry KYC, milestones and investment rights per the legal disclaimer). Applications close 6 Dec with rolling review. Cohort 1 reportedly drew 900+ applications for 10 Demo Day slots — treat acceptance as unlikely and the readiness work below as worth doing regardless, because it is the same work the product needs.

**What the application said — honest record.** Claflin positioned as a voice-first, non-custodial trading desk for tokenized US stocks across fragmented issuers, chains and venues; Tennie (Robinhood Chain) as the spearhead: the sourced 24-instrument catalog, issuer/Chainlink/venue mark comparison, and paper quotes from real order-book liquidity, with live execution intentionally gated. Category RWA; stage very early; mainnet expected within 6 months; **committed to launching on Arbitrum** (not "already building" — live execution is not launched); one founder; region Europe; **part-time 20+ hrs/week declared** — the conservative truth, since program marketing expects full-time; no prior funding; TVL `<200k` with the explanation that a non-custodial prototype has no meaningful TVL. Nothing in the application claimed production securities trading, users, revenue, or regulatory permission.

**Readiness thesis.** The build surface is already wide and the verification floor is strong (1,742 tests green, hosted CI green, both payload budgets met in headless — see [RELEASE_VALIDATION](docs/RELEASE_VALIDATION.md)). The risk entering the program is not "can you build" but whether twelve weeks produce a narrow, compliant, measurable company proof. Five gaps, in priority order:

1. **Compliance is the first workstream, not a pre-launch checkbox.** Verified 2026-12-06 against the [issuer's restricted-jurisdictions page](https://docs.robinhood.com/rhj/restricted-jurisdictions/): Robinhood Stock Tokens may not be offered, sold or delivered in the U.S., **Canada, the United Kingdom or Switzerland**, nor to Prohibited Investors (Cuba, Belarus, Iran, North Korea, Russia, Syria, Ukraine, South Sudan, Sudan, Myanmar, Venezuela). **Operator consequence:** the house is UK-anchored, so the operator cannot be the desk's own first customer and UK users are not a valid test cohort — design partners must be recruited in eligible jurisdictions. First deliverable is a jurisdiction/access memo (target geography, geo vs self-declaration posture, blocked-user copy, record-keeping, broker-status counsel question) *before* any execution code, sharpening [PRODUCT §eligibility](docs/PRODUCT.md) rule 4.
2. **The evidence tape is not the executable venue.** Tennie's Lighter integration is the right *evidence* tape — keyless reads, real order-book depth — but Lighter order placement is a venue-account relationship (accounts, collateral, API keys, nonces), the wrong shape for the house's own-wallet atomic-signing custody model. The executable-venue candidates are the atomic shapes: **Rialto's Quote API** (ready-to-send atomic transactions on 4663 and Arbitrum One; requires a partner API key) and **Uniswap** (documented dominant AMM on the chain); RFQ aggregators exist but 0x already refuses the whole instrument class. Sequence: read-only Rialto quote adapter → venue-comparison evidence (Rialto vs Lighter vs Chainlink reference) → execution behind dual flags only after the compliance gate. Lighter stays the tape; nothing about live execution is assumed from successful reads.
3. **Narrow the catalog to a liquid first market.** Venue volume sampled 2026-12-06 is concentrated in SPY, SLV, NVDA, QQQ, META, CRCL; several of the 24 catalog symbols showed negligible or no venue volume. The catalog is also static since its 2026-10-01 triple verification. Work: explicit liquidity tiers (Tier 1 = 4–6 liquid names for testing and demo reliability), plus automated catalog validation — issuer catalog ∩ Chainlink feed ∩ venue book, contract-address drift detection, corporate-action multiplier fixtures — run on a schedule, not by hand.
4. **Become an evidence machine.** The funnel instrumentation (`/api/funnel`) exists; the missing piece is the operating ritual. Weekly: one funnel report (instruction → offering resolution → quote → filed paper, typed vs spoken, voice failure rate), one provider-health report (RPC latency, feed freshness, rhj/Lighter availability, quote latency, catalog drift), one user-testing note, one decision recorded in this roadmap. Mentors can only help a team that arrives with numbers.
5. **Production ops before live execution.** Production RPC provider (Alchemy or equivalent per Robinhood's builder docs) rather than the public endpoint, an internal health surface over the provider set, error monitoring, and uptime checks. Also owed from December: the real iPhone/Android pass, an accepted real voice recording/transcript/slip, and the skipped legacy browser cases — demo certainty is a program deliverable, not polish.

**Input to the open §4a ordering question — not a decision.** The program sequence below assumes discretionary execution first: controlled client-signed acquisition inside a compliance boundary is what the twelve weeks can plausibly prove, and the standing instruction appears only as a forward-looking mechanism differentiator. This is recorded as evidence for the deliberation in §4a (it favors Path A on the critical-path and learning dimensions); the custody-and-ordering decision itself remains open and untouched by this section.

**Twelve-week sequence (aligned to 5 Jan – 25 Mar):**

| Weeks | Deliverables |
|---|---|
| **1–2** | Compliance/access memo with target geography; counsel question scoped; Rialto partner access requested; production RPC provisioned; Tier-1 instrument set selected; catalog re-verified and validation automated |
| **3–4** | Read-only Rialto adapter; venue-comparison evidence report; Tennie eligibility UX surface (non-live); repeatable three-minute demo; weekly metrics ritual running |
| **5–6** | Execution adapter behind dual flags — simulation, exact-term review, submission tracking, reconciliation, failure states; controlled rehearsal only if legally/operationally approved, otherwise documented test-environment proof |
| **7–8** | 5–10 eligible design-partner sessions (outside restricted jurisdictions); instruction-resolution, quote-completion, comprehension and return metrics; real-device mobile certification |
| **9–10** | Hardening: failure/recovery acceptance, monitoring/alerting, security review, incident and disable controls |
| **11–12** | Investor evidence pack: funnel movement over the cohort, quote-quality evidence, user testimony, the compliance/execution decision record; Demo Day preparation; standing-instruction mechanism presented as roadmap, not product |

**Four mentorship asks, in order:** (1) executable-venue access — Rialto partner onboarding or the correct secondary-market path for wallet-signed Stock Token trades; (2) Robinhood developer-relationship guidance on the undocumented `rhj/` endpoints the catalog depends on; (3) compliance counsel or a regulatory mentor fluent in tokenised securities; (4) introductions to eligible design partners outside restricted jurisdictions.

**Standing constraints.** Acceptance is competitive and uncertain; nothing here is owed to the program — every item is product work the house needs anyway, so a rejection changes nothing about the sequence. The declared part-time commitment is a real planning fact: the weekly ritual above is sized to fit inside it, and the Demo Day bar should be calibrated accordingly rather than silently assumed away.

## Closed: Stocklana (September 2026)

Stocklana remains the Jesse/Solana milestone, confirmed submission deadline **September 25, 2026 at 16:00 ET / 20:00 UTC / 21:00 BST**. The four-engineer build brief is digested in [History](docs/HISTORY.md). The integrated desk now has real xStock/Jupiter paper, dual-env-gated Jupiter live settle, ConvAI and Room/Compact presentation. Do not collapse the house into a desk-first or chain-first selector: the foyer remains offering-led, and `/?desk=jesse&view=room` is the Stocklana judge deep link (`/?desk=jesse` remains valid). House presence grammar (ring first, blank slip until intent, one line foot) is shared across foyer, Hetty, and Jesse — see the Stocklana digest in [History](docs/HISTORY.md). Bounty scope is settled (2026-09-17): main track primary, Pyth secondary, PreStocks sanctioned as an additional secondary on Jesse's desk; Clawpump, Tessera, and Meteora-DBC-as-primary are declined — rationale and constraints live in the build plan's contest-focus section.

**World's Fair entry (2026-10-01, plan).** Stocklana is closed (submissions 25 Sept, judging through 2 Oct). The **Colosseum Crypto World's Fair** (submissions due **12 Oct 2026**, 11:59pm PT) is organized as **ecosystem tracks** — Solana/Tempo/Hyperliquid/Zcash at $100K and Ethereum L1/Base/Arbitrum/Robinhood Chain at $25K, additive to general awards ($30K grand + 20×$15K) and Accelerator interviews ($250K pre-seed). One submission per team picks up to three tracks; only work from 14 Sept – 12 Oct is judged, and pre-existing code must be disclosed. **Plan: the house enters tagged Solana + Base + Robinhood Chain.** Jesse (Solana) and Hetty (Base) already integrate; **Tennie becomes the near-term third desk**, opening marks-first on Robinhood Chain's keyless `/rhj` asset/price APIs plus onchain Chainlink feeds, with a venue estimate (Uniswap/Rialto candidates) spike-gated. The Meteora **DBC** bounty (~$20K) is a separate Superteam Earn sidetrack: **Halley** ([docs/DESKS.md](docs/DESKS.md)) cleared its spike gate and is built paper-first — LINE 4, tracker-token launch estimates (pair-first, USDC fallback, Pyth-anchored), filed paper records, ConvAI voice line; live launch implemented behind dual flags, devnet-verified 2026-10-10, no mainnet mint yet. Full track analysis, Tennie slices, and the day sequence: [docs/HISTORY.md](docs/HISTORY.md). Hard lines held: honest-unavailable over fabricated quotes; the house is a *venue* for existing/thin mints, never an *issuer*.

Experience decision: Night and direct presentations are available from first use, with the same work/capabilities. The room gains continuity through explicit paper records and watches—not exams, XP, account balance, trade count, or paid-call activity. See [Product Direction](docs/PRODUCT.md).

Sequence: shared contracts → real quote/paper-file/return → duplex evidence and voice correction in both presentations → integrated failure/first/return acceptance → independently gated live proposal/signature/reconciliation → submission. Engineer 1 owns core contracts; 2 market evidence/presenter; 3 conversation/shared attention; 4 scene integration/direct view/wallet UI/release. Each supplies evidence; the lead reviews the integrated result before promotion.

The earlier Base Builder Quest remains separate historical context, with [its demo script](docs/HISTORY.md). Do not treat that quest's assumptions or deadline as Stocklana requirements.

## 1. Finish the first useful client journey

**Implemented foundation:** canonical offering-led root entry; concrete Base and Solana offerings; exact-input estimates; explicit review and local paper records; live voice over the same desk draft; tape and desk board where coverage supports them. Seated desk: ticket and line share one writing surface; physical room around it; Claflin as display identity; selected broker as a nameplate; receiver still on first paint and lift/hang-up on the shared line signal. First-run lead states the promise once (with hearable taps) and retires; footer carries a quiet return to the ticket; primary/call actions share one brass treatment with an idle cue that respects reduced motion; header Sign in reads as the optional record-keeping promise (`Sign in to keep your record`). House copy and room tone are weather, not the product.

Remaining acceptance work:

- Keep the consolidated interface. Do not add more rooms, decorative objects, or surface areas until completion and recovery hold.
- Treat paper as the house language: blotter = draft, slip = returned estimate, receipt = filed evidence, ledger = retrievable history, tray = explicit watches. A dossier must not pretend to be a legal certificate.
- Keep finished work out of the tray. Do not label a recorded instruction “in progress,” and do not count drafts or records as pinned.
- Finish the foreground-document contract: implicit voice references follow the visible document; a missing archive record is an unavailable recovery, not a success heading; the compact ledger stays a recent preview.
- After filing, a short viewport must still show where the record went without a decorative scroll trick. Desktop: ledger beside the receipt. Mobile: compact ledger above the receipt.
- Review first visit, return visit, unavailable quote, expired review, failed filing, and missing records against the hierarchy in [Product Direction](docs/PRODUCT.md). Ask what happened, where it lives tomorrow, whether funds moved, and how to change it.
- Verify keyboard, mobile, zoom, and reduced-motion on that same journey. Source tests do not substitute.
- Keep essential state stable; background updates must not replace the instrument, amount or terms under review.
- Measure user comprehension and intent-to-reviewed-estimate friction. Do not measure success by paid minutes, onboarding completion, sign-ins or trading frequency.

**Exit evidence:** a client can explain the product, amount, paper status, estimate and recorded result, and find that result on a return visit. Live trading is not that evidence. Automated checks supplement rather than substitute for product acceptance.

## 1a. The foyer is the line

**Approved 2026-09-24.** Rebuild `/` as a working dealer turret: a push-to-talk house line over the existing dictation path, desk lamps lit by offering match, a market-aware headline, a dense board with honest gaps, an annotated slip, and a labelled example call. Anatomy and gates: [docs/UX.md](docs/UX.md).

| Phase | Deliverable | When |
|---|---|---|
| 0 | Copy truth: session countdown and headline, plain subhead, "AI broker" lines, gap labelled against the stock reference, "estimate" wording, footer | Shipped |
| 1 | Turret: hold-to-talk house line, lamps by offering match, named choice, mic-denied fallback | Shipped |
| 2 | Board table with provenance and honest gap column; expandable rows showing contract or mint, what the token is, and who it is for | Shipped |
| 3 | Annotated slip and labelled example call from an accepted real recording | Renderer and honest pending state implemented; still needs an accepted real recording |
| 4 | Desks, straight answers, footer, mobile handset | Shipped: "Meet the brokers" (AI broker, lens, attributed line, namesake dates); seven straight answers (`lib/desk/foyer-answers.ts`); footer links and risk line; a docked hold-to-talk handset on phones once the talk bar scrolls away |
| 5 | After-hours pulse (real counters only) and funnel metrics | Funnel source shipped (`/api/funnel`, docs/UX.md, 90-day retention); needs production baselines. Pulse still waits |

**Exit evidence:** a first-time visitor speaks or types an instruction within 30 seconds, reaches a matching desk without choosing a chain, and can say what the token is, which rail it settles on, and that nothing moved.

## 2. Connect Hetty to the shared instruction

**Delivered (paper scope).** “Ring Hetty” starts a live ElevenLabs ConvAI voice session: `POST /api/hetty/session` mints a short-lived signed URL server-side (API key and `ELEVENLABS_AGENT_HETTY` never reach the client; 10 sessions/minute per instance), and the desk registers nine client tools which execute in the caller's browser against the same `useTradingDesk` draft. Hetty reads back real estimate output, requires explicit confirmation before recording, and cannot sign or submit anything. `share_desk_note` lets her speak the desk's note of the day — exactly the line shown on the desk, with its attribution, once per call, on any foreground including a read-only record; the browser enforces the once-per-call rule even if she calls again. Voice and manual input manipulate one instruction; edits still invalidate review; provider failures surface honest errors rather than fabricated quotes.

Remaining within this milestone:

- Microphone consent is requested by the browser at ring time; dropped calls and mic denial surface honest errors. The desk never auto-launches a call.
- Post-call transcripts POST to `/api/hetty/transcript` when a Privy bearer token is present (30-day TTL). There is no GET and no desk UI for them. Anonymous calls store nothing. The retained webhook pipeline remains dormant. Ringing does not attach the account token, so a signed-in call is still minted anonymously.
- Recording, account binding and a live-execution tool surface remain gated work, not voice-reachable.

## 3. Establish account access and transaction preparation

The capability-tier model and the current scaffold are in [docs/PRODUCT.md](docs/PRODUCT.md). Voice remains a channel over the shared draft, never an authentication boundary. Sign-in is optional and must not become a front door.

Decided, not released:

- **Identity:** Privy (email/social, optional wallet link). Implemented as an env-gated provider and bearer-token verification, not httpOnly cookies.
- **Eligibility policy:** Coinbase Verifications on Base (live “Verified Account” + non-US/territory “Verified Country”). Read-only check in `lib/eligibility.ts`. Not a paper-desk surface.

Still open before any live ticket:

- Client funding model and the applicable product-access review for Coinbase Tokenized Stocks.
- Verify the execution router against the actual factory and selected pools. The historical router constant is not execution acceptance evidence.
- Bind a proposal to product, account, chain, side, exact amounts, fee/slippage bounds and validity. Separate token allowances from swap authorization.
- Check account-specific token policy/pauses, balances and required permissions. Observe corporate-action/update multiplier changes consistently.
- If the account tier is kept: bind `/api/hetty/session` to the signed-in caller, honor paper deletes on the server, and give transcripts a read surface — or keep describing the tier as optional backup with no client-visible history.
- Add deterministic and appropriate test-environment fixtures for rejection, wrong chain, stale data, expiry, changed terms and failed simulation.

**Exit evidence:** an exact, independently reviewable transaction proposal with no silent account switch, bridging or reused authority. No funds move during preparation. A passing eligibility check is not a proposal.

## 4. Release controlled live trading

- Complete product/access/compliance and security review for the selected products, users, venues and limits (policy: [docs/PRODUCT.md](docs/PRODUCT.md) — restricted-security instruments carry their eligibility at the product layer, and no live flag ships without an honest eligibility surface).
- Validate user authorization, submission, duplicate prevention and reconciliation in an explicitly approved live setup.
- Distinguish live outcomes from paper files. A paper record is filed, never filled. Live statuses already exist as types (`submitted`, `pending`, `filled`, `failed`, `unknown`); add venue reconciliation, reverted/rejected/expired as needed, and never reuse the paper receipt as a generic success model.
- Establish monitoring, incident/disable controls and client recovery paths. Call-payment receipts remain separate from trade receipts.

**Exit evidence:** authorized transactions reconcile to venue/chain evidence and actual balances. Paper or testnet success alone does not establish live readiness.

## 4a. Standing instructions — design direction recorded (not scheduled)

**Written 2026-11-30.** A standing instruction — a client-signed, explicitly bounded instruction enforced mechanically onchain while the client is away — is recorded as design direction: product meaning in [docs/PRODUCT.md](docs/PRODUCT.md) §standing-instructions, mechanism review (Reactive Network) in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) §standing-instruction-enforcement. It answers a structural hole the house canon already names: tokenized stocks trade around the clock, the client does not, and every consequential step of the current loop requires the client present.

Sequencing constraints that hold regardless:

- **It completes L2, never replaces L1.** It is the enforcement arm of the staged bounded-delegation authority tier — eligibility surfaces, per-desk release gates, and the voice-never-signs rule apply unchanged.
- **The gating design question is custody**, not the reactive contract: enforcement can only act on assets the mechanism can reach. Mandate-scoped contract account versus bounded pre-authorization is unresolved and must be answered before any build, with the client-facing consequence ("what am I delegating?") in plain language.
- **The trigger question is harder than it looks.** Reactive contracts subscribe to events, and weekend feed staleness is a non-event; the mechanism review in ARCHITECTURE names this as the hardest open problem. That mechanism also has **no Solana path** (EVM origins/destinations only) — Jesse/Halley standing coverage is unscoped.

**The ordering itself is a genuinely open question — amended 2026-11-30 after competitive review.** The initial recording asserted it strictly follows §4 (enforcement is execution; no protective exit on a position the desk cannot yet take). The competitive landscape review ([docs/PRODUCT.md](docs/PRODUCT.md) §standing-instructions) surfaced a serious counter-argument: a bounded protective mandate — one mechanical direction (out), size-capped, client-specified, expiry-limited — may be the *safest first form* of live execution rather than a sequel to it. Compare the blast radii: discretionary spot execution means arbitrary client-directed trades in restricted securities; the mandate is narrower in every dimension — regulatory surface, client comprehension, failure modes. If enforcement-first is correct, the standing instruction is not §4's successor but its wedge, and §4's discretionary-trading release gates would be evaluated *through* the mandate shape rather than before it. **Decision not yet made.** What is decided: either way, the custody question and the §4 release-gate discipline (product/access/compliance review, security verification, reconciliation evidence) apply in full — the question is which shape of live execution they are first applied to, not whether they apply.

**2026-12-03: spike 2 ran on testnet and was submitted.** Lasna's `Cron100` heartbeat made 158s of silence actionable; a floor breach produced a Base Sepolia callback five blocks later. The threshold callback used 183,887 gas; keeping a mandate armed at the observed gas price was roughly 8 lREACT/day. See the [mechanism measurements](spikes/reactive-standing-instruction/README.md) and [architecture review](docs/ARCHITECTURE.md#standing-instruction-enforcement). Entry does not decide custody, mainnet economics or release sequencing. Lasna has no Robinhood Chain path.

### Weekday quote baseline

On **Thu 3 Dec 2026, 18:54:57 UTC**, Hetty's [paper sell estimate](https://claflin.trustfall.xyz/api/desk/hetty/quote?instrumentId=8453%3A0xb200000000000000000000c2e324d24d7eecd1fb&side=sell&amount=1&unit=token) returned **344.174066 USDC for 1 AAPLc**, Aerodrome on Base mainnet at [block 65668609](https://basescan.org/block/65668609). The link requests a *new* estimate; the block identifies this observation. The Chainlink reference was 346.28956793 USD/token, updated at 18:12:22 UTC; feed session was `unknown`, pause status `unchecked`. These are not simultaneous prices. Nothing was reserved, signed or traded.

**Next paired observation — the window is 5–6 Dec 2026, the only weekend before the Stocks Maxxing close:** repeat that same GET with the same token quantity, network and pool during the weekend; record UTC, block, input, output, pool, and reference update time/status (or the refusal). Add a second size within the planned $100–1,000 range in both windows before comparing size effects. A change between days can also be a price move: do not label it slippage. Keep Jesse's AAPLx observation in a separate Solana row with its own mint, venue and attribution. Two Apple-linked tokens are not interchangeable assets. This starts spike 1; neither weekend depth nor the ability to fill is established.

### Decision analysis annex — the 2026-11-30 deliberation, preserved as deliberation

This annex records how the open ordering question was reasoned about. It is **not direction**: when the decision is made, this annex is replaced by the decision and its evidence.

**What the paths actually are.** Path A (discretionary-first): synchronous trading is the first live capability, standing instructions follow. Path B splits in two, and the variants score differently — **B1 acquire-then-protect** (the client buys through the house into a mandate-scoped arrangement, protection on top) *contains* discretionary execution and is not an alternative to it; **B2 protect-only** (the client imports a position acquired elsewhere; the house's only execution capability is the protective exit) is the only form that genuinely avoids building discretionary trading, at the cost of surrendering the acquisition relationship.

**The correction to the blast-radius argument.** The initial case for enforcement-first — one mechanical direction, size-capped, expiring, therefore safer — is true *per transaction* and false *per architecture*. Discretionary execution carries no custody risk at all (own-wallet atomic swaps); enforcement requires assets the mechanism can reach, meaning client positions sit in a contract — continuous smart-contract risk on client funds that exists *while nothing is happening*. Enforcement also adds failure modes discretionary lacks: the trigger firing wrongly, *not* firing (the non-event problem), firing into thin weekend liquidity, plus the automation layer's liveness as a dependency, plus a genuinely novel comprehension burden ("what exactly did I delegate"). A stop-loss feels safer to the user; it is not obviously safer in the system. Any honest enforcement-first case must carry that weight.

**The five deciding dimensions, scored.** (1) *Technical critical path — favors A, decisively:* discretionary execution is already built and env-gated on two desks; enforcement-first is a strict superset that also requires solving two research problems (custody design, non-event triggers), and the discretionary fundamentals (quoting, reconciliation, eligibility) are prerequisites either way. (2) *Regulatory surface — closer to a wash than first claimed:* a standing protective instruction is a stop order, an order type not a lesser category; both paths hit the same eligibility gates and the same broker-status counsel question. (3) *Comprehension, brand, positioning — favors B, strongly:* the first live act being protective is character-aligned (downside-first is literally Hetty's lens), the standing order is the differentiated product per the competitive review, and stop-losses are a concept clients already own. (4) *What each teaches — favors A:* the unglamorous fundamentals are cheaper to learn in the simpler system. (5) *The untested empirical premise:* everything assumes a protective exit can actually execute in out-of-hours conditions; nobody has measured this, and if weekend liquidity cannot absorb a small exit within sane slippage, the honest product shape changes entirely (perhaps pause-and-alert rather than exit-and-fill).

**The third path considered — rescoped §4 as "protected ownership."** Neither pure-A (ships a commodity into Kraken's zero-friction incumbent) nor pure-B1 (a superset pretending to be a shortcut) nor pure-B2 (clean but surrenders the relationship): instead, the first live release is one narrow bundle — one instrument, small position caps, synchronous client-signed acquisition explicitly as the setup for protection, the standing instruction as the product's reason to exist, custody confronted once in narrowest form with withdrawal always available. This was the recommendation put forward in deliberation; it is recorded here as a recommendation, not a decision.

**Gating evidence — two spikes, decision-independent, cheap, time-sensitive.** Whatever is decided, these two measurements precede any build and should be run in days, not weeks. Neither requires capital or production contracts: **(1) the liquidity spike** — measure actual executable depth on the real venues (Aerodrome stock-token pools; Uniswap on Robinhood Chain) across weekend versus weekday hours at realistic sizes ($100–1,000), answering: within what slippage bound can a protective exit fill at 2am Saturday; **(2) the trigger spike** — deploy the simplest possible reactive contract on Base Sepolia and answer empirically what events exist to subscribe to, whether a venue-versus-feed divergence trigger can be expressed, and what callback latency/cost look like. Spike 1 can reshape the product before sequencing matters; spike 2 is exactly what a Reactive buildathon entry would force, which is the strongest argument for entering regardless of prizes.

**Instinct questions put to the owner, unanswered as of this writing.** (1) Is the house willing to hold client positions in a contract at all, in any form — given the own-wallet default is current canon, a "no" here ends enforcement-first in every form. (2) Is protect-only (B2) interesting as a wedge despite surrendering acquisition. (3) Does the protected-ownership bundle match what the first live client's story should be — because the decision is ultimately not which capability exists first abstractly, but what the first live client *did*.

## 5. Add supporting depth and specialist desks

Research, reviewed market letters, saved interests and explainable adaptation support trade discovery and understanding. They are not required reading before a direct instruction. Avoid a CMS, infinite news feed or autonomous thematic basket project ahead of reliable trading.

**Sourced education (Phases 4–6 slice).** A versioned catalog in `lib/education/` covers the tape, certificate, bucket shop, and travelling instruction at decision points (`DeskTerm`, dossier, quote details), with `explain_concept` sharing the same copy with Hetty. Optional house history (participation) lives in the directory, not as an intro. `/practice/delayed-tape` is a labelled simulation reached from the tape topic only. Closed desks expose educational examination methods without quote or file access.

## 6. Desk slips — belonging without fake equity

Desire hook for early callers who respect the desk but need a reason to *want in*. Full plan: [docs/PRODUCT.md](docs/PRODUCT.md).

**Formula:** be among the first to take a Base equity instruction by voice—and keep the slip that proves you were there. Coinbase tokenized stocks remain the fractional claim; the slip is provenance only.

A keepsake records participation; it never unlocks the Night Desk or financial permissions. Stocklana requires ordinary retrievable paper records and explicit watches, not scarce seats, NFT minting or collectible mechanics. Do not build later keepsake phases as a dependency of Jesse's integration.

| Stage | Deliverable |
|---|---|
| **1 (now)** | Local commemorative slips on first paper file and first live Base fill; optional spoken dedication; ledger surface; never framed as the stock |
| **2** | Onchain Base mint (soulbound preferred for firsts) with the same disclaimer in metadata |
| **3** | Optional audible dedication clip; vendor-agnostic slip metadata |
| **4** | Limited historical participation seats — scarcity + story, no marketplace/streaks |

(Desk-slip delivery uses **Stages 1–4**; the lettered **Phases A–C** in [docs/LIVE_DESK_AVATAR_PLAN.md](docs/LIVE_DESK_AVATAR_PLAN.md) belong to the separate broadcast sprint.)

**Not backlog under this heading:** audible NFT “parcels” of tokenised stocks, slip trading games, or any collectible that sounds like ownership of the underlying.

**Rail-neutral desk and offering seams (on main).** Shared desk vocabulary lives in `lib/desk/contracts.ts`; mandates live in `lib/desk/mandates.ts`; concrete product offerings live in `lib/desk/offerings.ts`; desk runtimes and coverage live in `lib/desk/registry.ts`; estimate context/envelopes live in `lib/desk/estimates.ts`. `lib/house.ts` remains directory and presentation metadata, not the source of execution truth. What landed:

- `DeskRuntime` supports multiple `DeskCoverage` entries: each coverage declares its mandate, rails, venues, capabilities and adapters. Planned desks keep named coverage intent but no borrowed venue or adapter.
- `InstrumentOffering` binds product, instrument, mandate, issuer, rail, venue, quote asset, units and eligible desks. Similar exposures on Base and Solana remain separate offerings.
- `quoteAdapterFor(deskId, input)` resolves a concrete instrument/offering through runtime coverage. Unknown, inactive, cross-desk or ambiguous requests fail closed rather than inferring from `chainId` or network.
- Desk-aware routes `GET /api/desk/[deskId]/quote|marks` keep per-desk budgets and caches; legacy `/api/stocks/*` delegate to Hetty's adapters. The ticket and tape thread `deskId` through `requestQuote` and `useReferenceMarks`.
- `?offering=` carries a catalog offering into an eligible desk; invalid desk/offering pairs are removed instead of hydrating the wrong instrument. Fresh estimates carry explicit desk/mandate/offering/instrument context while retaining rail-specific evidence and legacy parser compatibility; `DeskEstimateEnvelope` can wrap the full rail/venue binding when needed.

Deliberately unchanged: `TradeIntent` units (`USDC`/`token`), the voice tool names, and the paper receipt shapes. Broader paper-record and execution ports are defined in shared contracts; rail-specific records and transaction payloads remain separate.

| Desk | Sequence and gate |
|---|---|
| Hetty / Base | First. Coinbase Tokenized Stocks, verified products, explicit access and execution policy. Adapter-backed (Aerodrome + Chainlink) on the desk-aware routes. |
| Jesse Livermore / Solana | Second desk — paper desk open (default; set `NEXT_PUBLIC_JESSE_PAPER_ENABLED=false` to close). xStock catalog + Jupiter Metis quotes + v2 paper + controller + UI + ElevenLabs ConvAI line. Room/Compact presentations. Free venue duplex (Backed/Jupiter vs venue USD) + PreStocks secondary duplex (evidence-only). Jupiter marks adapter derives desk marks from the same venue-duplex read, feeding the desk tape, foyer wire, broker take and ticket gap strip. Pyth comparison API honest-unavailable until Pro entitlement + unit basis. Live Jupiter settle behind `NEXT_PUBLIC_JESSE_LIVE_ENABLED` + `JESSE_LIVE_ENABLED` (both default off). `/night-desk` → Room view; fixtures at `?study=1`. See [docs/DESKS.md](docs/DESKS.md) and [build plan](docs/HISTORY.md). |
| Tennie Claflin / Robinhood Chain | Third, and now **seated**: paper-only desk with an ElevenLabs line. EVM L2 (Arbitrum Orbit, chain ID 4663). 24-symbol catalog verified live (rhj catalog ∩ Chainlink feed ∩ Lighter book); marks from onchain Chainlink + issuer `/rhj` REST; USDG estimates walk the Lighter orderbook (`api.rh.lighter.xyz`, keyless); the three-way tape is filed into each paper record. Slice evidence: [docs/HISTORY.md](docs/HISTORY.md) §4a–4b. Still needs, for anything beyond paper: eligibility policy per [docs/PRODUCT.md](docs/PRODUCT.md) §5, an executable-venue relationship (Rialto/Uniswap atomic shapes preferred over Lighter's account model — see the mentorship program section), production RPC. No live flag exists by design. The desk is the program spearhead: readiness sequencing in the Arbitrum Mentorship section above. |
| Edmond Halley / Solana (Meteora) | Fourth, and now **seated**: paper-first launch desk with an ElevenLabs line. A launch drafts a new tracker/exposure token (never stock ownership) quoted in USDC or a badged xStock (AAPLx/NVDAx/TSLAx — mainnet badge PDAs verified), optionally anchored to the equity's Pyth mark or the pair ratio; `POST /api/desk/halley/estimate` projects the DBC curve and DAMM v2 graduation target; records file browser-local under `claflin.paper.v2.halley.*`. Devnet spike proven end-to-end (create → trade → migrate). **Slip UX Phases 1–5 landed 2026-10-13** — platform-owned folds, pencil/ink provenance, launch size presets, Fine-tune depth, conversation-following, mobile pill, semantic/voice zoom, view transitions; documented in [§12](docs/DESKS.md). Live launch implemented behind `HALLEY_LIVE_ENABLED`/`NEXT_PUBLIC_HALLEY_LIVE_ENABLED` (default off), devnet-verified 2026-10-10 with two-tx ceremony plus participant swap/claim surface (§7); no mainnet mint yet. Still needs, for anything beyond paper: mainnet DAMM migration config verification, the wallet-sign ceremony, and issuer/eligibility review. |
| Jay Cooke / Arbitrum | Fifth. Named for the financier who built the distribution rails that let ordinary investors reach government bonds — fitting for an infrastructure-first network. Mostly config-level EVM reuse once the registry holds a second EVM entry; mandate, execution adapter and access model remain to be defined; existing billing infrastructure does not move it forward in the sequence. |

Handoffs may carry permitted context, never silent transaction authority or funds. Visiting a planned desk from the house directory is already a closed room: no ticket, no quote, no recording, and no transplanted approval. Further route options require independent product/provider verification and transparent terms. One rejected 0x NVDAc request and an Odos infrastructure error do not establish a universal aggregator prohibition.

## Post-submit threads — deferred past the World's Fair freeze

Carried open from the 2026-10-12 submission build (`977f7f1`). Neither gates the entry; both are scoped and documented so they are picked up deliberately, not rediscovered.

- **Compact payload diet — resolved in headless measurement 2026-12-06 (was 412KB gz measured 2026-12-05 vs the 350KB goal).** `check:room-budget` was rebaselined that day with justification in `.room-budget/metrics.json` (Nov-17 baseline predated 18 days of feature weight; the Phase 1–3 UI/UX diff measured lighter than the tree it changed), and `scripts/room-budget-lib.mjs` now carries absolute goals (compact 350KB, room 750KB) that warn without failing — the relative gate stays the tripwire. **2026-12-06: compact measures 307,678 gz bytes, under goal** (likely helped by the deferred Solana signing codec; no per-commit attribution). What remains of this thread is only the honest form of the gate: confirm on a mid-tier phone CPU, not just SwiftShader — folded into the readiness program's real-device pass.

- **`tapeGlow` sibling-ordering (still mode).** `.tapeGlow` renders before `.fallbackRoom` in `components/night-desk/NightDeskScene.tsx` with no `z-index`, so in still/fallback mode the fresh-reading warm wash paints behind the room's opaque background — the same defect fixed on `.printLine` (`z-index: 3`, commit `fc2204b`). Partially mitigated: `data-tape='fresh'` still warms `.fallbackRoom`/`.fallbackLamp` directly, so the fallback room is not silent — only the transient radial wash is lost. The fix is a scoped `z-index` (or DOM reorder) plus dual-mode visual verification; a blanket `z-index` risks washing the live WebGL scene, which is why it was flagged rather than touched under deadline.
- **`?mark=` cross-desk handoff.** The deep-link vocabulary (`desk`, `offering`, `view`, `intent`, `side`, `amount`, `record`) carries side/amount and a same-desk instrument only. No param carries an observed mark across desks. The concrete case: Jesse or Tennie tape → Halley — "launch a tracker on this mark" prefilling the anchor field (`?desk=halley&mark=AAPL`; consider matching Halley's existing `?anchor=` API vocabulary). Open design points: param shape (`mark` vs extending `intent`), the tape-row emitter affordance, anchor-eligible symbol validation (ineligible marks must degrade to a plain entry, not a dead field), and a carried-note provenance line that retires on draft drift, matching `lib/desk/carried-note.ts`. Entry plumbing is tested and load-bearing for every deep link — build with the same care as `?intent=`, not as a quick add.
- **Anchored launches barely move — fractional anchoring.** In the projection a launch's price travels by exactly raised ÷ (opening price × supply). An anchor opens each token at a full share price ($227 for NVIDIA), so 150 USDC against 1M tokens is a move under 0.01%, and a visibly rising curve needs tens of millions raised. That is the honest economics, not a rendering bug — the launch card now says so in a plain line rather than inflating a paper default. The structural option is a token-to-share ratio (one tracker = 1/1000 of a share), which lowers the opening price and market cap so a realistic raise shapes the curve. It changes what the anchor means, the review disclosure, the live mint terms and the voice copy, so it is a product decision, not a preset tweak.

## Not backlog

Do not revive open broker registration, marketplace rankings, personality quizzes, calling streaks, per-minute discovery, the old onboarding wizard or migration work for nonexistent legacy users. Do not put eligibility, wallet-link or “live access” chrome on the paper desk. Preserve useful code selectively, not the old product structure.

## Verification and evidence

**2026-12-06 mentorship-readiness snapshot:** 1,742 tests across 393 suites green locally, typecheck clean, hosted CI green on HEAD `3285cd0` (the long-standing hosted-CI gate now passes on current code), both payload budgets met in headless measurement (compact 307,678 gz bytes vs the 350KB goal; room 626,496 vs 750KB — SwiftShader, not real-device certification). Full dated record: [`docs/RELEASE_VALIDATION.md`](docs/RELEASE_VALIDATION.md). Still outstanding: real-device acceptance, an accepted real voice recording/transcript/slip, skipped legacy browser cases, broader recovery/comprehension checks, live provider certification. This is not a live-trading release.

**2026-10-13 Halley slip UX (Phases 1–5):** 1,479 tests across 341 suites, typecheck and copy checks clean, `halley-folds.spec.ts` added. Dated record: [`docs/RELEASE_VALIDATION.md`](docs/RELEASE_VALIDATION.md). **2026-10-03 integration:** 1,311 tests, typecheck, copy scans and production compilation passed, plus four maintained production browser journeys including desktop and phone paper filing/return. Lint has 44 warnings and no errors; 14 legacy browser cases remain skipped. CI now runs typecheck and copy gates, and the Room measurement command collects real headless metrics instead of placeholders. Room frame/paint targets and both payload budgets remain unmet; Android/iOS hardware acceptance, broader recovery/comprehension testing, hosted CI and live provider certification remain outstanding. See [the validation record](docs/RELEASE_VALIDATION.md) and [Room budget](docs/OPERATIONS.md). This is not a live-trading release.

**Historical evidence:** The preceding paper slice passed unit/type/build checks and mocked browser lifecycle checks, with a separate read-only mainnet estimate. Viewport checks of the seated composition exist; they do not certify user comprehension of filing, return, or recovery. Neither set of checks claims a validated live voice or trading release. Live execution remains §4. The Night Desk prototype at decace0 separately passed 13 focused logic tests, 22 cloud desktop assertions and a production build; mobile and real provider integrations were not certified. Keep prototype and integrated-release evidence separate.
