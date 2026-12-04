#!/usr/bin/env node
// Weekend liquidity observation — spike 1 (ROADMAP.md §4a).
// Zero dependencies. Appends one JSONL row per size per run.
// Usage: node observe.mjs [logfile]   (default: observations.jsonl next to this script)
//
// Research question: does an exit of a specified size quote at all when the
// underlying equity market is closed, and how far does the executable output
// sit from the reference price? Rows are captured raw; interpretation happens
// in report.mjs. A failed request IS data — it is recorded, not thrown.

import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const INSTRUMENT = '8453:0xb200000000000000000000c2e324d24d7eecd1fb'; // AAPLc on Base
const BASE = 'https://claflin.trustfall.xyz/api/desk/hetty/quote';
// ~$100 / ~$344 / ~$1,000 at the Thursday baseline price of ~344 USDC.
const SIZES = ['0.3', '1', '2.9'];

const here = dirname(fileURLToPath(import.meta.url));
const logfile = process.argv[2] ?? join(here, 'observations.jsonl');

async function observeSize(size) {
  const url = `${BASE}?instrumentId=${encodeURIComponent(INSTRUMENT)}&side=sell&amount=${size}&unit=token`;
  const observedAtUtc = new Date().toISOString();
  const row = { observedAtUtc, instrument: 'AAPLc', chainId: 8453, side: 'sell', amount: size, unit: 'token' };
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    clearTimeout(timeout);
    row.httpStatus = res.status;
    const text = await res.text();
    try {
      row.response = JSON.parse(text);
    } catch {
      row.bodyText = text.slice(0, 500);
    }
  } catch (err) {
    row.error = String(err && err.message ? err.message : err);
  }
  return row;
}

const rows = [];
for (const size of SIZES) {
  rows.push(await observeSize(size));
}
for (const row of rows) {
  appendFileSync(logfile, JSON.stringify(row) + '\n');
  const r = row.response;
  const summary = r
    ? `${r.outputAmount ?? '?'} USDC @ block ${r.blockNumber ?? '?'} (ref ${r.reference?.priceUsdPerToken ?? '?'}, updated ${r.reference?.updatedAt ?? '?'})`
    : `NO QUOTE — ${row.error ?? `HTTP ${row.httpStatus}`}`;
  console.log(`${row.observedAtUtc}  sell ${row.amount} AAPLc → ${summary}`);
}
console.log(`appended ${rows.length} rows to ${logfile}`);
