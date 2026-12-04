# Apple desk study

A standalone, asset-first alternative to the Claflin foyer for first-use testing. It is an **opt-in prototype**, not the production ticket, a new supported asset, or a live-trading path. The current foyer and Reactive submission are unchanged.

Open [`../../public/apple-desk-study.html`](../../public/apple-desk-study.html) in a browser. The file works without a server, sign-in, wallet, microphone, or network. Explicit links to the existing online desk leave the study. When served as a Next public asset the path is `/apple-desk-study.html`; this does not mean the file has been deployed. Build the single-file copy after editing its sources:

```sh
python3 spikes/apple-desk-study/build.py
```

For participant recruitment, the neutral task and observation sheet are in [FACILITATOR.md](FACILITATOR.md). Do not send that file to participants. The reasons for this experiment and the alternative explanations it cannot rule out are in [the research brief](../../docs/DISCOVERY_RESEARCH_2026-12-04.md).

## What the recordings mean

The two editions are real read-only captures from Jesse's production desk on **Friday, 4 December 2026 before the New York regular session**. The per-observation UTC times in [editions.json](editions.json) are authoritative; the quotes, mark and independent evidence are not simultaneous. Do not treat any displayed price as current.

| Question | Source | What is preserved |
|---|---|---|
| What changed between editions? | `GET /api/desk/jesse/marks` | Jupiter Price V3's `priceUsdPerToken` and `updatedAt` for the same AAPLx mint. The two marks were 347.649976 and 347.565628 USD, about 8 cents apart. This is a change in a mark, not a realized loss. |
| What would this size have received? | `GET /api/desk/jesse/quote` with the AAPLx instrument ID, `side=buy`, `unit=USDC` and the selected amount | Separate Jupiter paper estimates for 25, 100 and 250 USDC in **each** edition. No interpolation. Exact scaled output is a decimal string; the short display is rounded to three decimals. Each original quote expired 30 seconds after issue. |
| How did the venue compare with the independent reference? | `GET /api/desk/jesse/coingecko-proof` with the AAPLx instrument ID | Each capture was comparable, mint-verified and not stale **at capture**. The CoinGecko token price, RWA aggregate, Raydium pool, spread, source and timestamp belong together. This is evidence for context, not the Jupiter output calculation. |

Never advance the clock to make these quotes appear fresh. A participant who watches can see the second recorded edition on return, and then an honest end-of-sample state. Removing a watch removes only the prototype's own preference. No watch leaves the browser and no paper record is filed.
