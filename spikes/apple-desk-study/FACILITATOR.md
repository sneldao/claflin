# Apple desk: cohort playbook

For the facilitator only. Send participants a URL, not this guide and not the
demo video. The letter is a replay of two recorded market readings; it does
not collect responses, use a wallet or place trades.

## What this round can and cannot answer

The funnel counts `visit_started` with `landing: 'study'` on the letter and
`desk_entered` with `via: 'study'` on the handoff, split into first-time and
returning browsers. Combined with the 24-hour follow-up, that is the only
honest answer to "would they come back". Self-reported intentions measure
politeness, not return.

Before the cohort starts, pull the baseline:

```
pnpm exec tsx --env-file=.env.local scripts/funnel-report.mts --days=7
```

If the script cannot reach Upstash, fix the credentials first — the beacon is
best-effort and keeps nothing when Redis is down, so a broken report makes a
whole cohort look like "nobody did anything". (As of 2026-12-04 the host in
`.env.local` no longer resolves even though production returns 202; refresh
the local credentials before relying on any numbers.)

## The cells

One pool with one prompt cannot answer a question about different audiences.
Recruit twelve people in three cells of four:

1. **Token trader** — uses Fomo, Phantom or similar and has traded tokens.
2. **Equity investor** — holds shares or funds, has never held a token.
3. **Editorial reader** — reads letters and design writing, does not trade.

Inside each cell, two people start on the letter and two on the foyer:

- Letter arm: `https://claflin.trustfall.xyz/apple-after-hours`
- Foyer arm: `https://claflin.trustfall.xyz/`

Randomise within each cell; write down who got which arm. The two arms differ
in length as well as entry style — treat "people prefer the shorter thing" as
already known, and read the interesting part instead: what each segment does
next, and whether the letter arm produces `via: 'study'` entries at all.

## The session, in order

1. **Sixty seconds of silence.** Screen-recorded, participant thinking aloud,
   no helping. You want the timestamp of abandonment, not a transcript.
2. **One scripted task, no coaching:** "Apple trades as a token after hours.
   Show me what that means and how much a hundred dollars would get you."
   Scripted tasks reveal comprehension; open prompts reveal taste. You need
   comprehension first.
3. **Explain-back:** "Describe this to a friend in one sentence." If it will
   not transmit, it does not matter how it looks.
4. **The two questions that are the study:** "Who do you think this is for?"
   and "What is it, in one line?" Record the answers verbatim per segment.
5. **Open prompt last, not first:** "Where did you get stuck?" asked earlier
   primes fault-finding.

## Twenty-four hours later

One line to each participant: "Anything you wanted to look at again?" Then
check the funnel for returning visits in each arm. That pair — unprompted
memory plus a measured return — is the closest thing to a real answer.

## Do not

- Do not walk testers down the path you verified yourself. The value is in
  the path a stranger takes.
- Do not show the video or explain the intended improvement beforehand.
- Do not count a preference for friends, asset coverage or real execution as
  a preference for the interface. Record which one it is.
- Do not treat a prompted reopen as retention.
- Do not report an adoption percentage from twelve sessions. Report
  observations, verbatim answers and funnel counts.

## One row per person

| Cell / arm | First voluntary action or exit (time) | Found paper estimate unaided? | Explain-back verbatim | "Who is this for?" | "What is it?" | 24h: anything again? | Returned in funnel? |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

Keep participant notes separate from the repo. No wallet addresses, balances,
account names or recordings are needed beyond the first-minute screen capture,
and quote people only with permission.
