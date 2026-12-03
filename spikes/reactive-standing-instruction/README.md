# Standing Instruction — a bounded mandate enforced on Reactive

**Run 2026-12-03. Testnet only. Nothing here is a product, a live capability, or a
decision about sequencing.** It is a mechanism proof for a standing instruction: an
order the client signs once, in bounded terms, that a reactive contract enforces
mechanically while the client is away.

It was built for the Reactive Omni Buildathon, *Set It and Forget It* track, as the
second of the two gating spikes recorded in [ROADMAP §4a](../../ROADMAP.md). The
roadmap is prior design context; the contracts, tests, scripts, deployments, and
measurements in this directory are the buildathon entry. The point is not another
stop-loss: it is the **bounded mandate** — one direction, a size cap, an expiry,
always-open client withdrawal — plus the answer to the part most stop-losses skip,
what happens when the feed goes quiet.

The question was whether a reactive contract can watch a condition and act on it
while the client is away — and what that costs. This run answers from a deployed
mechanism, not from documentation.

## What was actually run

Two mandates, both with the same shape: a floor price, a maximum exit size, an
expiry, a beneficiary, and a client withdrawal path that is always open.

| Role | Chain | Address |
|---|---|---|
| Origin (venue + feed events, mock) | Base Sepolia (84532) | `0xd137e4892FA148115fEcCf6d12fD7fe4a8e2CBB9` |
| Mandate token (mock ERC-20) | Base Sepolia | `0xA17d768c576f13c2072c393EED1B7238aa8d5d71` |
| Reactive contract, threshold mandate | Lasna (5318007) | `0x0b7EdB1054217959551247D62b84636154eB6282` |
| Mandate vault, threshold mandate | Base Sepolia | `0xDa883f99D8085152117f4e05F19C823c6C932152` |
| Reactive contract, staleness mandate | Lasna | `0x05C004366fc15a7D258D5d98c27cef2ea1F77c3D` |
| Mandate vault, staleness mandate | Base Sepolia | `0x35F5af85D1A6a457e280fF231c0a7535a8d84B40` |

Explorers: [Lasna](https://lasna.reactscan.net/), [Base Sepolia](https://sepolia.basescan.org/). The Claflin app carries the judge-facing evidence surface at `/standing-instruction` — static measured evidence plus read-only public testnet contract state. It is not a mandate-filing product surface.

## Results

| Case | Expected | Observed |
|---|---|---|
| Healthy mark (above floor, feed in line) | no callback | no callback, `fired=false` |
| Venue mark at the floor | one callback, bounded exit | callback 5 blocks later; 1e18 exited; `reason=0` |
| Second breach on the same mandate | nothing | `exitCount` stayed at 1 |
| One mark, then 158s of silence | heartbeat fires the stale path | `reason=2`, `observedStaleness=158`, bounded exit |
| Client revocation | withdrawal always possible | full position returned; later enforcement refused |
| Forged callback / wrong reactive contract | revert | both reverted in local tests |

The live threshold run: origin tx `0xe2bd7085…` at block 66871973, callback tx
`0x7f042f0d…` at block 66871978, block timestamps `1796296263` and `1796296264` —
**5 blocks, 1 second apart by block timestamps**.

## What this changes in the design note

1. **The non-event problem has a mechanism answer, and it is cheap to express.**
   The 2026-11-30 review called weekend feed staleness "the hardest open mechanism
   question" because Reactive subscribes to events and silence emits nothing. The
   protocol emits its own `Cron1/10/100/1000/10000` events from the legacy system
   address (`0x000…fffFfF`), so "nothing happened" can be made observable by
   subscribing to a heartbeat and comparing arrival time. Proven live: 158 seconds
   of silence triggered enforcement. The open question is no longer *whether* the
   trigger can be expressed, but *what cadence the mandate can afford*.

2. **Divergence is state, not a subscription.** Subscriptions are equality matches
   on up to four topics, with no ranges, comparisons, or `OR`. A venue-versus-feed
   divergence trigger therefore cannot be expressed at the subscription layer; it is
   computed inside `react()` from the latest value of each source. Local tests cover
   it; the live runs exercised the threshold and stale paths.

3. **Cross-chain block numbers are not comparable.** The first version stored the
   origin block number and compared it to `block.number` on Reactive. Those are
   different chains. Staleness must be measured from the log's *arrival* time on
   Reactive (`block.timestamp` inside `react()`), which is what the shipped contract
   does. This is a small bug with a large failure mode: it would have made staleness
   fire immediately or never.

4. **Every matched log bills a full `react()`, so subscription granularity is an
   economic decision.** Measured on Lasna at 100 gwei: 108,719 gas for a mark
   observation, 116,183 gas for a decision that requests a callback, 1,023,756 gas
   to deploy the reactive contract. An armed mandate with a `Cron100` heartbeat
   (~2 min) therefore burns roughly 0.0115 lREACT per tick, about 8 lREACT/day at
   that gas price — before it ever fires. `Cron1000` (~17 min) is roughly 8× cheaper.
   A busy feed costs more, because each update is a separate reactive transaction.
   **The heartbeat cadence has to be matched to the position size the mandate
   protects**, not chosen for precision.

5. **Callback cost is real but small, and funding has an operational trap.** The
   Base Sepolia callback consumed 183,887 gas and the proxy charged ~1.25e-6 ETH.
   Callback contracts must be funded through the proxy's `depositTo()`; a plain
   transfer is balance, not reserves, and settles nothing on its own. In this run
   the first callback found empty reserves and accrued debt instead of settling —
   and a contract in debt silently stops receiving callbacks. Funding through
   `depositTo()` cleared it; the scripts now use that path.

## What this does not prove

- **Custody is still the gating decision.** The vault demonstrates one shape — a
  mandate-scoped account the client deposits into, with withdrawal always open — but
  it does not decide between that and bounded pre-authorization, and it does not
  touch Privy embedded-wallet custody. The client-facing question ("what am I
  delegating?") is unchanged.
- **No real venue, no real liquidity.** The marks are mock events. Whether a
  protective exit can actually fill at 2am Saturday is spike 1, still unrun.
- **No Robinhood Chain path.** Lasna supports only Base Sepolia, Ethereum Sepolia,
  and Unichain Sepolia. Anything on chain 4663 is a mainnet commitment.
- **No Solana path.** Unchanged: Reactive has no Solana origin or destination.
- **Mainnet economics are not measured.** Lasna gas price and lREACT have no market
  relationship to REACT. The gas *units* transfer; the price does not.
- **One operator, one key, no adversarial review.** The contracts are small and
  locally tested (10/10), not audited.

## Reproduce

The Foundry dependencies are pinned as git submodules. The submitted revision is
the `reactive-omni-2026` branch; its tip commit (`2fc7036`, see
[the full submitted SHA](SUBMISSION.md#canonical-links)) is the normative
evidence reference. Judges should reproduce from a fresh clone of that branch:

```bash
git clone --branch reactive-omni-2026 --recurse-submodules https://github.com/sneldao/claflin.git
cd claflin/spikes/reactive-standing-instruction
forge test                      # 10 local tests, no network
PK=... bash script/deploy.sh    # deploy to Lasna + Base Sepolia
PK=... bash script/run-spike.sh # threshold case + latency + economics
PK=... bash script/run-stale.sh # silence case (waits ~5 min)
```

In an existing clone already checked out at the submitted revision, fetch the
pinned dependencies first:

```bash
git submodule update --init --recursive \
  spikes/reactive-standing-instruction/lib/forge-std \
  spikes/reactive-standing-instruction/lib/reactive-lib-omni
```

`deployments.json` records the addresses from this run. [SUBMISSION.md](SUBMISSION.md)
preserves the public submission copy, judge checklist, and social/YouTube drafts without
weakening the testnet-only scope.
