# Weekend liquidity observation — spike 1

Implements the paired observation protocol in ROADMAP.md §4a. Research
question: **does an exit of a specified size quote at all when the underlying
equity market is closed — and how far does the executable output sit from the
reference price?**

## What runs

`observe.mjs` (zero-dep node) requests Hetty's paper sell estimate for AAPLc
on Aerodrome/Base mainnet at three sizes — 0.3, 1 and 2.9 tokens (≈$100 /
$344 / $1,000 at the Thursday baseline) — and appends each raw response as one
JSONL row. A failed or refused request is recorded as data, never thrown.

`report.mjs` prints the comparison frame: per-token output, executable vs
reference ratio, reference-feed age, block. Depth cost is read off within a
run (0.3 vs 1 vs 2.9); window effects are read across runs. **A change between
windows can be a price move — never label it slippage** (§4a). The window
classifier uses NYSE regular hours in UTC and does not know holidays.

## Baseline and first observation

| Window | UTC | Size | Output USDC | Per-token | Reference | Block |
|---|---|---|---|---|---|---|
| OPEN (Thu) | 2026-12-03 18:54:57 | 1 | 344.174066 | 344.17 | 346.28956793 @ 18:12:22 | 65668609 |
| closed (Fri post-close) | 2026-12-04 21:38:30 | 0.3 | 103.618881 | 345.40 | 346.13313969, age ~2.8h | 66149675 |
| closed (Fri post-close) | 2026-12-04 21:38:30 | 1 | 344.588645 | 344.59 | same | 66149677 |
| closed (Fri post-close) | 2026-12-04 21:38:31 | 2.9 | 995.649083 | 343.33 | same | 66149678 |

First reading, 38 minutes after the NYSE close: all three sizes quote. Nothing
refused. Depth cost across the size range is ~2 USDC per token from 0.3 to 2.9.
One observation proves nothing — the weekend series is the evidence.

## Schedule

Unattended collection runs on the Hetzner host by cron every 6 hours
(00/06/12/18 UTC) from Fri 4 Dec through Mon 7 Dec, giving uniform coverage of
the closed-market weekend plus the Monday reopen transition: 12:00 UTC Monday
is pre-open, 18:00 UTC Monday is in-hours. The Monday in-hours runs also supply
the weekday second-size pairing the §4a procedure requires (the Friday in-hours
window closed before the size matrix existed — a recorded methodological gap,
not a hidden one).

Manual run anywhere: `node spikes/weekend-liquidity/observe.mjs` then
`node spikes/weekend-liquidity/report.mjs`. Logs pull back from the server
with `scp claflin@<host>:/opt/claflin/weekend-liquidity/observations.jsonl .`

## Boundaries

- These are read-only paper estimates against a public endpoint. Nothing is
  signed, reserved or traded; no capital is required or exposed.
- Jesse's AAPLx is a separate Solana asset with its own mint, venue and
  attribution (§4a). It is deliberately not mixed into these rows; a Solana
  counterpart observation is manual Jupiter-terminal work, out of scope for
  the unattended series.
- The observations measure what the quoter simulates (pool state at a block),
  not what a fill would certainly be. That distinction is the spike's own
  caveat and belongs in any retelling.
