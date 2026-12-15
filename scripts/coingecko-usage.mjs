#!/usr/bin/env node
/**
 * CoinGecko API key usage meter — run:
 *   node --env-file=.env.local scripts/coingecko-usage.mjs [--json]
 *
 * Prints the plan's monthly call-credit usage. Exit code 2 when usage is
 * >= 90% of the monthly credit (critical — wire into cron alerting);
 * exit 0 otherwise, exit 1 on hard failure. The key is never printed.
 */
const base = (process.env.COINGECKO_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
  || (process.env.COINGECKO_USE_PRO === 'true'
    ? 'https://pro-api.coingecko.com/api/v3'
    : 'https://api.coingecko.com/api/v3');
const key = (process.env.COINGECKO_API_KEY ?? '').trim();
const asJson = process.argv.includes('--json');

if (!key) {
  console.error('COINGECKO_API_KEY is not set — the usage meter cannot run.');
  process.exit(1);
}

const header = process.env.COINGECKO_USE_PRO === 'true' && !process.env.COINGECKO_API_BASE_URL
  ? 'x-cg-pro-api-key'
  : 'x-cg-demo-api-key';

const res = await fetch(`${base}/key`, {
  headers: { Accept: 'application/json', [header]: key },
  signal: AbortSignal.timeout(10_000),
});
if (!res.ok) {
  console.error(`CoinGecko /key request failed: HTTP ${res.status}`);
  process.exit(1);
}
const body = await res.json();
const credit = body.monthly_call_credit ?? null;
const total = body.current_total_monthly_calls ?? null;
const remaining = body.current_remaining_monthly_calls ?? null;
const percentUsed = credit > 0 && total !== null ? Math.round((total / credit) * 10000) / 100 : null;

const usage = {
  status: 'ok',
  plan: body.plan ?? null,
  rateLimitPerMinute: body.rate_limit_request_per_minute ?? null,
  monthlyCallCredit: credit,
  currentTotalMonthlyCalls: total,
  currentRemainingMonthlyCalls: remaining,
  percentUsed,
  warningLevel: percentUsed === null ? 'unavailable' : percentUsed >= 90 ? 'critical' : percentUsed >= 70 ? 'warn' : 'ok',
  observedAt: Date.now(),
};

if (asJson) {
  console.log(JSON.stringify(usage, null, 2));
} else {
  const pct = percentUsed === null ? 'unknown' : `${percentUsed}%`;
  console.log(`CoinGecko usage — plan ${usage.plan ?? 'unknown'} (${usage.warningLevel})`);
  console.log(`  monthly credit   ${credit ?? 'unknown'}`);
  console.log(`  calls this month ${total ?? 'unknown'} (${pct} used)`);
  console.log(`  remaining        ${remaining ?? 'unknown'}`);
  console.log(`  rate limit       ${usage.rateLimitPerMinute ?? 'unknown'}/min`);
}
process.exit(usage.warningLevel === 'critical' ? 2 : 0);
