# Submission and public-copy source — Standing Instruction

**Scope guard.** This file preserves the public explanation of the testnet mechanism
proof. It is copy, not a product claim. Do not use it to imply production readiness,
a custody decision, real venue liquidity, mainnet economics, or a sequencing decision.

## Canonical links

- Repository: <https://github.com/sneldao/claflin>
- Entry path: <https://github.com/sneldao/claflin/tree/reactive-omni-2026/spikes/reactive-standing-instruction>
- Pinned evidence: <https://github.com/sneldao/claflin/tree/2fc7036469300dbfadb4b65f18288f4aad25bf17/spikes/reactive-standing-instruction>
- DoraHacks build: <https://dorahacks.io/build/53152>
- Live proof page: <https://claflin.trustfall.xyz/standing-instruction>
- Demo video: <https://www.youtube.com/watch?v=UaMz1k1p5Ks>
- In-app evidence surface: `/standing-instruction`
- Visual assets: `public/standing-instruction/mark.png` and `public/standing-instruction/card.png`

The `reactive-omni-2026` branch is retained as the submitted snapshot and is not a
development target; the pinned commit `2fc7036469300dbfadb4b65f18288f4aad25bf17`
is the normative reference for judges and links.

## Short positioning

Not another stop-loss bot. A client-signed bounded mandate: one direction, size cap,
expiry, always-open withdrawal, and feed silence made enforceable through a Reactive
heartbeat. Testnet proof on Lasna + Base Sepolia, with negative cases and measured
economics.

## Judge checklist

1. Open the threshold origin and callback transactions; confirm Base Sepolia blocks
   66871973 → 66871978.
2. Open the stale-feed path; confirm 158 seconds of silence produced a callback.
3. Confirm every deployment is Lasna/Base Sepolia testnet; there is no Reactive
   mainnet deployment.
4. Clone the `reactive-omni-2026` branch with submodules and run `forge test`;
   expect 10/10 passing.
5. Read the honest limits before evaluating product scope.

## Evidence matrix

| Case | Result |
|---|---|
| Healthy mark | no callback |
| Threshold breach | exactly one bounded callback |
| Second breach | no-op |
| 158 seconds of feed silence | stale-path callback, `reason=2` |
| Client withdrawal | always open |
| Forged callback caller / wrong Reactive contract | reverts |
| Fresh public clone | 10/10 Foundry tests passing |

## Social post draft

> Not another stop-loss bot.
>
> A client-signed bounded mandate:
> one direction, size cap, expiry, always-open withdrawal — plus a Reactive heartbeat
> that makes feed silence itself enforceable.
>
> Testnet proof on Lasna + Base Sepolia:
> • threshold callback landed 5 origin blocks later
> • 158 seconds of silence triggered the stale path
> • healthy marks and second breaches did not fire
> • forged callbacks revert
> • fresh clone: 10/10 tests passing
>
> Evidence, measured economics, and honest limits:
> https://github.com/sneldao/claflin/tree/reactive-omni-2026/spikes/reactive-standing-instruction

## YouTube description draft

Standing Instruction is a testnet-only mechanism proof built for the Reactive Omni
Buildathon, Set It and Forget It track.

It demonstrates a client-signed bounded mandate — one direction, a maximum size, an
expiry, and always-open withdrawal — enforced mechanically by a Reactive contract on
Lasna from events on Base Sepolia. The proof includes the negative cases: a healthy
mark does not fire, a second breach does not fire, withdrawal remains open, and forged
callbacks revert. A Cron heartbeat makes feed silence observable; 158 seconds of
silence triggered the stale path in the measured run.

Canonical repository: https://github.com/sneldao/claflin
Entry path: https://github.com/sneldao/claflin/tree/reactive-omni-2026/spikes/reactive-standing-instruction
Pinned evidence: https://github.com/sneldao/claflin/tree/2fc7036469300dbfadb4b65f18288f4aad25bf17/spikes/reactive-standing-instruction

Testnet only. This does not claim production readiness, real venue liquidity, a custody
decision, mainnet economics, or a sequencing commitment.
