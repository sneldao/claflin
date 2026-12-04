#!/usr/bin/env node
// Comparison frame for the weekend liquidity spike.
// Usage: node report.mjs [logfile]
//
// Discipline (ROADMAP.md §4a): a change between days can be a price move —
// never label it slippage. What this report measures per observation:
//   per-token output     — outputAmount / inputAmount
//   executable/reference — per-token output ÷ Chainlink reference price,
//                          i.e. how far the executable exit sits under the mark
//   reference age        — seconds between the observation and the feed's
//                          last update (the feed is equity-hours driven)
//   depth cost           — how per-token output degrades as size grows
//                          within one run (0.3 vs 1 vs 2.9 tokens)
// Window classification uses NYSE regular hours in UTC (14:30–21:00, Mon–Fri;
// December = EST). It does not know holidays — check before concluding.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const logfile = process.argv[2] ?? join(here, 'observations.jsonl');

function windowOf(iso) {
  const d = new Date(iso);
  const day = d.getUTCDay();
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (day >= 1 && day <= 5 && mins >= 14 * 60 + 30 && mins < 21 * 60) return 'OPEN  ';
  return 'closed';
}

const rows = readFileSync(logfile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
console.log('window  observedAtUTC          size   perTokenOut  exec/ref   refAge     block');
console.log('------  -------------------    ----   -----------  --------   -------    -----');
for (const row of rows) {
  const r = row.response;
  if (!r || !r.outputAmount) {
    console.log(`${windowOf(row.observedAtUtc)}  ${row.observedAtUtc.padEnd(26)}${row.amount.padEnd(7)}NO QUOTE — ${row.error ?? `HTTP ${row.httpStatus}`}`);
    continue;
  }
  const perToken = Number(r.outputAmount) / Number(row.amount);
  const ref = Number(r.reference?.priceUsdPerToken);
  const ratio = ref ? (perToken / ref) : NaN;
  const refAge = r.reference?.updatedAt ? Math.round(new Date(row.observedAtUtc).getTime() / 1000 - r.reference.updatedAt) : NaN;
  console.log(
    `${windowOf(row.observedAtUtc)}  ${row.observedAtUtc.padEnd(26)}${row.amount.padEnd(7)}${perToken.toFixed(4).padEnd(13)}${(ratio * 100).toFixed(2).padStart(6)}%   ${String(refAge).padStart(7)}s   ${r.blockNumber}`,
  );
}
