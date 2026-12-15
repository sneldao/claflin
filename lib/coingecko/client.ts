/**
 * CoinGecko server client — Long Tail (Solana × CoinGecko) evidence-rail foundation.
 *
 * SERVER-ONLY. Reads `COINGECKO_API_KEY` (plus optional `COINGECKO_API_BASE_URL`
 * / `COINGECKO_USE_PRO`) from the server env. Never import from a client
 * component, never use a `NEXT_PUBLIC_` key, never commit a key — a leaked
 * key disqualifies the entry.
 *
 * No screen may show CoinGecko data without the attribution line
 * (`COINGECKO_ATTRIBUTION`) on that same surface.
 *
 * Keyless vs keyed (verified 2026-12-02 in-browser against the live API):
 *   - Keyless (200 without a key, but fast 429s — cache, never poll):
 *     `GET /rwas/list`, `GET /rwas/{id}`, `GET /coins/{xstock-id}`
 *     (the coin payload carries `platforms.solana`, which matches the Jesse
 *     catalog mints — AAPLx confirmed).
 *   - Keyed (401 without a key — fail closed until the Analyst key lands):
 *     `GET /rwas/{id}/tickers` + `/market_chart` (Basic+),
 *     `GET /onchain/networks/solana/tokens/{mint}/pools` and pool OHLCV.
 * No fetch runs at import time; every function takes its inputs as args so
 * tests stay network-free.
 */

export const COINGECKO_ATTRIBUTION = 'Data by CoinGecko API';

const DEMO_BASE_URL = 'https://api.coingecko.com/api/v3';
const PRO_BASE_URL = 'https://pro-api.coingecko.com/api/v3';

export function coingeckoBaseUrl(): string {
  const override = (process.env.COINGECKO_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (override) return override;
  return process.env.COINGECKO_USE_PRO === 'true' ? PRO_BASE_URL : DEMO_BASE_URL;
}

function apiKeyHeaderName(): string {
  return process.env.COINGECKO_USE_PRO === 'true' && !process.env.COINGECKO_API_BASE_URL
    ? 'x-cg-pro-api-key'
    : 'x-cg-demo-api-key';
}

/** Server key read — `null` when unset (free endpoints stay usable). */
export function coingeckoApiKey(): string | null {
  const key = (process.env.COINGECKO_API_KEY ?? '').trim();
  return key ? key : null;
}

/** Key-if-present headers for free endpoints (rwas list/detail, coins). */
export function coingeckoOptionalHeaders(): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const key = coingeckoApiKey();
  if (key) headers[apiKeyHeaderName()] = key;
  return headers;
}

/** Fail-closed headers for keyed endpoints — throws when no key is set. */
export function coingeckoKeyedHeaders(): Record<string, string> {
  const key = coingeckoApiKey();
  if (!key) throw new Error('COINGECKO_API_KEY not configured');
  return { Accept: 'application/json', [apiKeyHeaderName()]: key };
}

export type OhlcvTimeframe = 'minute' | 'hour' | 'day';

export function rwasListUrl(): string {
  return `${coingeckoBaseUrl()}/rwas/list`;
}

export function rwaDetailUrl(rwaId: string): string {
  return `${coingeckoBaseUrl()}/rwas/${encodeURIComponent(rwaId)}`;
}

/** Coin endpoint — carries platforms.solana + market_data for an xStock. */
export function coinUrl(coinId: string): string {
  const params = new URLSearchParams({
    localization: 'false',
    tickers: 'false',
    market_data: 'true',
    community_data: 'false',
    developer_data: 'false',
  });
  return `${coingeckoBaseUrl()}/coins/${encodeURIComponent(coinId)}?${params}`;
}

/** xStock token aggregate price history — keyless, cache aggressively. */
export function coinMarketChartUrl(coinId: string, days = 1): string {
  const params = new URLSearchParams({ vs_currency: 'usd', days: String(days) });
  return `${coingeckoBaseUrl()}/coins/${encodeURIComponent(coinId)}/market_chart?${params}`;
}

export function tokenPoolsUrl(mint: string): string {
  return `${coingeckoBaseUrl()}/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools`;
}

/** RWA venue tickers for a tokenized asset (Basic plan and above). */
export function rwaTickersUrl(rwaId: string): string {
  return `${coingeckoBaseUrl()}/rwas/${encodeURIComponent(rwaId)}/tickers`;
}

/** RWA tokenized-price history (Basic plan and above). */
export function rwaMarketChartUrl(rwaId: string, days = 1): string {
  const params = new URLSearchParams({ days: String(days) });
  return `${coingeckoBaseUrl()}/rwas/${encodeURIComponent(rwaId)}/market_chart?${params}`;
}

export function poolOhlcvUrl(
  poolAddress: string,
  timeframe: OhlcvTimeframe,
  aggregate = 1,
  limit = 30,
): string {
  const params = new URLSearchParams({
    aggregate: String(aggregate),
    limit: String(limit),
    currency: 'usd',
  });
  return `${coingeckoBaseUrl()}/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/${timeframe}?${params}`;
}

async function getJsonKeyless(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: coingeckoOptionalHeaders(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`CoinGecko request failed: ${res.status}`);
  return (await res.json()) as unknown;
}

async function getJsonKeyed(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: coingeckoKeyedHeaders(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`CoinGecko request failed: ${res.status}`);
  return (await res.json()) as unknown;
}

/** All supported RWAs (id, name, symbol) — keyless, cache aggressively. */
export function listRwas(): Promise<unknown> {
  return getJsonKeyless(rwasListUrl());
}

/** RWA metadata by id (e.g. `apple`) — keyless. */
export function getRwa(rwaId: string): Promise<unknown> {
  return getJsonKeyless(rwaDetailUrl(rwaId));
}

/** xStock coin payload incl. platforms.solana — keyless. */
export function getCoin(coinId: string): Promise<unknown> {
  return getJsonKeyless(coinUrl(coinId));
}

/** Top pools for a Solana mint — KEYED (401 without a key). */
export function getTokenPools(mint: string): Promise<unknown> {
  return getJsonKeyed(tokenPoolsUrl(mint));
}

/** Pool OHLCV candles — KEYED; staleness comes from response timestamps. */
export function getPoolOhlcv(
  poolAddress: string,
  timeframe: OhlcvTimeframe = 'minute',
  aggregate = 1,
  limit = 30,
): Promise<unknown> {
  return getJsonKeyed(poolOhlcvUrl(poolAddress, timeframe, aggregate, limit));
}

/* ———— API key usage meter (GET /key) ————
   The Analyst plan carries a monthly call-credit ceiling; the desk reads
   it rather than discovering the cap at the end of the month. */

export function apiKeyUsageUrl(): string {
  return `${coingeckoBaseUrl()}/key`;
}

export interface CoingeckoKeyUsage {
  status: 'ok' | 'unavailable';
  plan: string | null;
  rateLimitPerMinute: number | null;
  monthlyCallCredit: number | null;
  currentTotalMonthlyCalls: number | null;
  currentRemainingMonthlyCalls: number | null;
  percentUsed: number | null;
  warningLevel: 'ok' | 'warn' | 'critical' | 'unavailable';
  observedAt: number;
  reason?: string;
}

const USAGE_CACHE_MS = 60_000;
let usageCache: { at: number; usage: CoingeckoKeyUsage } | null = null;
let usageInflight: Promise<CoingeckoKeyUsage> | null = null;

/** Test helper. */
export function clearCoingeckoUsageCache(): void {
  usageCache = null;
  usageInflight = null;
}

function unavailableUsage(now: number, reason: string): CoingeckoKeyUsage {
  return {
    status: 'unavailable',
    plan: null,
    rateLimitPerMinute: null,
    monthlyCallCredit: null,
    currentTotalMonthlyCalls: null,
    currentRemainingMonthlyCalls: null,
    percentUsed: null,
    warningLevel: 'unavailable',
    observedAt: now,
    reason,
  };
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

async function fetchCoingeckoUsage(fetchImpl: typeof fetch, now: number): Promise<CoingeckoKeyUsage> {
  if (!coingeckoApiKey()) return unavailableUsage(now, 'key-required');
  let res: Response;
  try {
    res = await fetchImpl(apiKeyUsageUrl(), {
      headers: coingeckoKeyedHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return unavailableUsage(now, 'request-failed');
  }
  if (!res.ok) return unavailableUsage(now, `http-${res.status}`);
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return unavailableUsage(now, 'malformed-json');
  }
  const record = body && typeof body === 'object' ? body as Record<string, unknown> : null;
  const credit = num(record?.monthly_call_credit);
  const total = num(record?.current_total_monthly_calls);
  const remaining = num(record?.current_remaining_monthly_calls);
  if (credit === null || total === null) return unavailableUsage(now, 'malformed-json');
  const percentUsed = credit > 0 ? Math.round((total / credit) * 10000) / 100 : null;
  return {
    status: 'ok',
    plan: typeof record?.plan === 'string' ? record.plan : null,
    rateLimitPerMinute: num(record?.rate_limit_request_per_minute),
    monthlyCallCredit: credit,
    currentTotalMonthlyCalls: total,
    currentRemainingMonthlyCalls: remaining,
    percentUsed,
    warningLevel: percentUsed === null ? 'unavailable' : percentUsed >= 90 ? 'critical' : percentUsed >= 70 ? 'warn' : 'ok',
    observedAt: now,
  };
}

/**
 * Monthly call-credit usage for the server key — 60s in-memory cache plus
 * singleflight so a burst of readers still costs one upstream call.
 * Fail-closed `unavailable` on missing key, HTTP error, or malformed JSON;
 * the key itself never appears in the result.
 */
export async function readCoingeckoUsage(opts?: {
  fetchImpl?: typeof fetch;
  now?: number;
}): Promise<CoingeckoKeyUsage> {
  const now = opts?.now ?? Date.now();
  if (usageCache && now - usageCache.at < USAGE_CACHE_MS) return usageCache.usage;
  if (usageInflight) return usageInflight;
  const task = fetchCoingeckoUsage(opts?.fetchImpl ?? fetch, now);
  usageInflight = task;
  try {
    const usage = await task;
    usageCache = { at: now, usage };
    return usage;
  } finally {
    if (usageInflight === task) usageInflight = null;
  }
}
