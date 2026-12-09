/**
 * CoinGecko Jesse spread history — 24h evidence path for the independent check.
 *
 * Joins three time series on fixed 15-minute anchors:
 *   - xStock token aggregate history (`/coins/{id}/market_chart`, keyless)
 *   - RWA tokenized aggregate history (`/rwas/{id}/market_chart`, keyed)
 *   - top verified Solana pool candle opens (`/onchain/.../ohlcv/minute`, keyed)
 *
 * A point is shown only when the source has a real reading within half a
 * candle of the anchor. Missing readings stay null; they are never carried
 * forward, interpolated, or synthesized. The venue leg is anchored to the
 * same top pool selected by the current proof, so the historical path cannot
 * quietly switch venues.
 */

import {
  COINGECKO_ATTRIBUTION,
  coingeckoKeyedHeaders,
  coingeckoOptionalHeaders,
  coinMarketChartUrl,
  poolOhlcvUrl,
  rwaMarketChartUrl,
} from './client';
import { COINGECKO_IDS, readCoingeckoProof } from './jesse-proof';
import { venueReferenceDifferenceBps } from '../solana/market/venue-duplex';
import { getSolanaInstrument } from '../solana/catalog';
import { isSolanaInstrumentId, type SolanaInstrumentId } from '../solana/contracts';
import type { CoingeckoProofReasonCode } from './proof-reasons';

export const COINGECKO_SPREAD_HISTORY_CACHE_MS = 5 * 60_000;
export const SPREAD_HISTORY_WINDOW_HOURS = 24;
export const SPREAD_HISTORY_INTERVAL_MINUTES = 15;
export const SPREAD_HISTORY_CANDLES = 96;
export const SPREAD_HISTORY_TOLERANCE_MS = (SPREAD_HISTORY_INTERVAL_MINUTES * 60_000) / 2;
const COMPARABLE_COMPLETE_POINTS = 24;

export type CoingeckoSpreadHistoryStatus = 'comparable' | 'partial' | 'unavailable';

export interface CoingeckoSpreadPoint {
  /** ms epoch for the fixed 15-minute anchor. */
  at: number;
  tokenPrice: string | null;
  rwaPrice: string | null;
  venuePrice: string | null;
  /** 10000 × (token/rwa − 1), one decimal. */
  tokenRwaBps: string | null;
  /** 10000 × (venue/rwa − 1), one decimal. */
  venueRwaBps: string | null;
}

export interface CoingeckoSpreadHistory {
  version: 1;
  source: 'coingecko-spread-history';
  instrumentId: SolanaInstrumentId;
  symbol: string;
  mint: string;
  coinId: string;
  rwaId: string;
  poolAddress: string | null;
  /** ms epoch when the history build completed. */
  observedAt: number;
  windowHours: typeof SPREAD_HISTORY_WINDOW_HOURS;
  intervalMinutes: typeof SPREAD_HISTORY_INTERVAL_MINUTES;
  status: CoingeckoSpreadHistoryStatus;
  points: CoingeckoSpreadPoint[];
  /** Anchors with at least one source reading. */
  pointCount: number;
  /** Anchors where token, RWA, and venue all matched inside tolerance. */
  completeCount: number;
  tokenSpreadCount: number;
  venueSpreadCount: number;
  sourceCounts: { token: number; rwa: number; venue: number };
  /** True when this is the last good cached history served through transient provider failures. */
  stale: boolean;
  reasonCodes: CoingeckoProofReasonCode[];
  attribution: typeof COINGECKO_ATTRIBUTION;
  disclaimer: string;
}

export const COINGECKO_SPREAD_HISTORY_DISCLAIMER =
  'CoinGecko token aggregate, RWA tokenized aggregate, and Solana pool candle history aligned on 15-minute anchors — independent evidence over time, not a Pyth Pro reading, not an exchange print, and not executable arbitrage.';

export interface PriceSeriesPoint {
  at: number;
  price: number;
}

export interface AlignedSpreadSample {
  at: number;
  tokenPrice: number | null;
  rwaPrice: number | null;
  venuePrice: number | null;
}

function formatPrice(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '';
  return n.toFixed(6).replace(/\.?0+$/, '') || String(n);
}

function positiveNumber(value: unknown): number | null {
  const n = typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
}

function normalizeSeries(points: PriceSeriesPoint[]): PriceSeriesPoint[] {
  const byTime = new Map<number, number>();
  for (const point of points) {
    if (Number.isFinite(point.at) && point.at > 0 && Number.isFinite(point.price) && point.price > 0) {
      byTime.set(point.at, point.price);
    }
  }
  return [...byTime.entries()]
    .map(([at, price]) => ({ at, price }))
    .sort((a, b) => a.at - b.at);
}

function parseTimestampedPrices(entries: unknown): PriceSeriesPoint[] {
  if (!Array.isArray(entries)) return [];
  const points: PriceSeriesPoint[] = [];
  for (const entry of entries) {
    if (!Array.isArray(entry) || entry.length < 2) continue;
    const at = positiveNumber(entry[0]);
    const price = positiveNumber(entry[1]);
    if (at !== null && price !== null) points.push({ at, price });
  }
  return normalizeSeries(points);
}

/** xStock token aggregate history (`prices`). Pure — unit-test freely. */
export function parseCoinMarketChartSeries(body: unknown): PriceSeriesPoint[] {
  if (typeof body !== 'object' || body === null) return [];
  return parseTimestampedPrices((body as Record<string, unknown>)['prices']);
}

/** RWA tokenized aggregate history (`tokenized_prices`). Pure — unit-test freely. */
export function parseRwaMarketChartSeries(body: unknown): PriceSeriesPoint[] {
  if (typeof body !== 'object' || body === null) return [];
  return parseTimestampedPrices((body as Record<string, unknown>)['tokenized_prices']);
}

/**
 * Solana pool candle history. CoinGecko OHLCV rows are
 * `[seconds, open, high, low, close, volume]`; the open is the earliest print
 * inside the candle, making it the least stale representative for the candle's
 * start boundary. Sparse candles stay sparse — missing prints are evidence.
 */
export function parsePoolOhlcvSeries(body: unknown): PriceSeriesPoint[] {
  if (typeof body !== 'object' || body === null) return [];
  const data = (body as Record<string, unknown>)['data'];
  if (typeof data !== 'object' || data === null) return [];
  const attrs = (data as Record<string, unknown>)['attributes'];
  if (typeof attrs !== 'object' || attrs === null) return [];
  const rows = (attrs as Record<string, unknown>)['ohlcv_list'];
  if (!Array.isArray(rows)) return [];
  const points: PriceSeriesPoint[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const seconds = positiveNumber(row[0]);
    const open = positiveNumber(row[1]);
    if (seconds !== null && open !== null) points.push({ at: seconds * 1000, price: open });
  }
  return normalizeSeries(points);
}

function nearestPrice(series: PriceSeriesPoint[], at: number, toleranceMs: number): number | null {
  if (series.length === 0) return null;
  let lo = 0;
  let hi = series.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid].at < at) lo = mid + 1;
    else hi = mid;
  }
  let best: PriceSeriesPoint | null = null;
  for (const index of [lo - 1, lo]) {
    const candidate = series[index];
    if (!candidate) continue;
    if (best === null || Math.abs(candidate.at - at) < Math.abs(best.at - at)) best = candidate;
  }
  return best !== null && Math.abs(best.at - at) <= toleranceMs ? best.price : null;
}

/**
 * Align series on fixed candle-boundary anchors. No interpolation: a missing
 * or out-of-tolerance source remains null at that anchor.
 */
export function alignSpreadSeries(args: {
  token: PriceSeriesPoint[];
  rwa: PriceSeriesPoint[];
  venue: PriceSeriesPoint[];
  now: number;
  candles?: number;
  intervalMinutes?: number;
  toleranceMs?: number;
}): AlignedSpreadSample[] {
  const intervalMs = (args.intervalMinutes ?? SPREAD_HISTORY_INTERVAL_MINUTES) * 60_000;
  const candles = args.candles ?? SPREAD_HISTORY_CANDLES;
  const toleranceMs = args.toleranceMs ?? intervalMs / 2;
  const end = Math.floor(args.now / intervalMs) * intervalMs;
  const start = end - (candles - 1) * intervalMs;
  const token = normalizeSeries(args.token);
  const rwa = normalizeSeries(args.rwa);
  const venue = normalizeSeries(args.venue);
  const rows: AlignedSpreadSample[] = [];
  for (let at = start; at <= end; at += intervalMs) {
    const sample = {
      at,
      tokenPrice: nearestPrice(token, at, toleranceMs),
      rwaPrice: nearestPrice(rwa, at, toleranceMs),
      venuePrice: nearestPrice(venue, at, toleranceMs),
    };
    if (sample.tokenPrice !== null || sample.rwaPrice !== null || sample.venuePrice !== null) rows.push(sample);
  }
  return rows;
}

function instrumentMeta(instrumentId: SolanaInstrumentId | null) {
  if (!instrumentId || !isSolanaInstrumentId(instrumentId)) return null;
  try {
    return getSolanaInstrument(instrumentId);
  } catch {
    return null;
  }
}

export function unavailableCoingeckoSpreadHistory(
  instrumentId: SolanaInstrumentId | null,
  reasons: CoingeckoProofReasonCode[],
  now = Date.now(),
): CoingeckoSpreadHistory {
  const instrument = instrumentMeta(instrumentId);
  const mapping = instrumentId ? COINGECKO_IDS[instrumentId] : undefined;
  return {
    version: 1,
    source: 'coingecko-spread-history',
    instrumentId: (instrument?.id ?? instrumentId ?? 'sol:') as SolanaInstrumentId,
    symbol: instrument?.symbol ?? '',
    mint: instrument?.mint ?? '',
    coinId: mapping?.coinId ?? '',
    rwaId: mapping?.rwaId ?? '',
    poolAddress: null,
    observedAt: now,
    windowHours: SPREAD_HISTORY_WINDOW_HOURS,
    intervalMinutes: SPREAD_HISTORY_INTERVAL_MINUTES,
    status: 'unavailable',
    points: [],
    pointCount: 0,
    completeCount: 0,
    tokenSpreadCount: 0,
    venueSpreadCount: 0,
    sourceCounts: { token: 0, rwa: 0, venue: 0 },
    stale: false,
    reasonCodes: reasons,
    attribution: COINGECKO_ATTRIBUTION,
    disclaimer: COINGECKO_SPREAD_HISTORY_DISCLAIMER,
  };
}

type FetchLike = typeof fetch;

type CacheEntry = { at: number; history: CoingeckoSpreadHistory };
const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<CoingeckoSpreadHistory>>();

/** Test helper. */
export function clearCoingeckoSpreadHistoryCache(): void {
  cache.clear();
  inflight.clear();
}

function isTransientFailure(err: unknown): boolean {
  if (err instanceof Error && err.message === 'COINGECKO_API_KEY not configured') return false;
  const status = (err as Error & { status?: number }).status;
  if (status === undefined) return true;
  return status === 429 || status >= 500;
}

async function fetchJson(url: string, keyed: boolean, fetchImpl: FetchLike): Promise<unknown> {
  const res = await fetchImpl(url, {
    headers: keyed ? coingeckoKeyedHeaders() : coingeckoOptionalHeaders(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const err = new Error(`CoinGecko request failed: ${res.status}`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return (await res.json()) as unknown;
}

type Settled = { ok: true; body: unknown } | { ok: false; err: unknown };

async function settle(promise: Promise<unknown>): Promise<Settled> {
  try {
    return { ok: true, body: await promise };
  } catch (err) {
    return { ok: false, err };
  }
}

export async function readCoingeckoSpreadHistory(args: {
  instrumentId: string;
  fetchImpl?: FetchLike;
  now?: number;
}): Promise<CoingeckoSpreadHistory> {
  const now = args.now ?? Date.now();
  if (!isSolanaInstrumentId(args.instrumentId)) {
    return unavailableCoingeckoSpreadHistory(null, ['unknown-instrument'], now);
  }
  let instrument;
  try {
    instrument = getSolanaInstrument(args.instrumentId);
  } catch {
    return unavailableCoingeckoSpreadHistory(args.instrumentId, ['unknown-instrument'], now);
  }
  const mapping = COINGECKO_IDS[instrument.id];
  if (!mapping) {
    return unavailableCoingeckoSpreadHistory(instrument.id, ['no-coingecko-mapping'], now);
  }

  const cached = cache.get(instrument.id);
  if (cached && now - cached.at < COINGECKO_SPREAD_HISTORY_CACHE_MS) return cached.history;

  const pending = inflight.get(instrument.id);
  if (pending) return pending;

  const task = buildCoingeckoSpreadHistory({ instrument, mapping, fetchImpl: args.fetchImpl ?? fetch, now });
  inflight.set(instrument.id, task);
  try {
    return await task;
  } finally {
    if (inflight.get(instrument.id) === task) inflight.delete(instrument.id);
  }
}

async function buildCoingeckoSpreadHistory(args: {
  instrument: NonNullable<ReturnType<typeof getSolanaInstrument>>;
  mapping: { coinId: string; rwaId: string };
  fetchImpl: FetchLike;
  now: number;
}): Promise<CoingeckoSpreadHistory> {
  const { instrument, mapping, fetchImpl, now } = args;
  const reasons: CoingeckoProofReasonCode[] = [];
  let sawTransient = false;
  let sawHard = false;
  const noteFailure = (fallback: CoingeckoProofReasonCode, err: unknown) => {
    if (err instanceof Error && err.message === 'COINGECKO_API_KEY not configured') {
      reasons.push('key-required');
      sawHard = true;
      return;
    }
    if (isTransientFailure(err)) sawTransient = true;
    else sawHard = true;
    reasons.push(fallback);
  };

  // Reuse the current proof's verified pool choice. This keeps the history on
  // the same venue leg and usually costs no extra pool-discovery call because
  // the proof itself is already edge/origin cached.
  const proof = await readCoingeckoProof({ instrumentId: instrument.id, fetchImpl, now });
  const poolAddress = proof.venuePool?.address ?? null;

  const poolHistoryPromise = poolAddress === null
    ? null
    : settle(fetchJson(poolOhlcvUrl(poolAddress, 'minute', SPREAD_HISTORY_INTERVAL_MINUTES, SPREAD_HISTORY_CANDLES), true, fetchImpl));

  const [coinRes, rwaRes, poolRes] = await Promise.all([
    settle(fetchJson(coinMarketChartUrl(mapping.coinId, 1), false, fetchImpl)),
    settle(fetchJson(rwaMarketChartUrl(mapping.rwaId, 1), true, fetchImpl)),
    poolHistoryPromise ?? Promise.resolve(null),
  ]);

  let tokenSeries: PriceSeriesPoint[] = [];
  if (coinRes.ok) {
    tokenSeries = parseCoinMarketChartSeries(coinRes.body);
    if (tokenSeries.length === 0) {
      reasons.push('coin-history-unavailable');
      sawHard = true;
    }
  } else {
    noteFailure('coin-history-unavailable', coinRes.err);
  }

  let rwaSeries: PriceSeriesPoint[] = [];
  if (rwaRes.ok) {
    rwaSeries = parseRwaMarketChartSeries(rwaRes.body);
    if (rwaSeries.length === 0) {
      reasons.push('rwa-history-unavailable');
      sawHard = true;
    }
  } else {
    noteFailure('rwa-history-unavailable', rwaRes.err);
  }

  let venueSeries: PriceSeriesPoint[] = [];
  if (poolAddress === null) {
    reasons.push('venue-history-unavailable');
    sawHard = true;
  } else if (poolRes && poolRes.ok) {
    venueSeries = parsePoolOhlcvSeries(poolRes.body);
    if (venueSeries.length === 0) {
      reasons.push('venue-history-unavailable');
      sawHard = true;
    }
  } else if (poolRes && !poolRes.ok) {
    noteFailure('venue-history-unavailable', poolRes.err);
  }

  const aligned = alignSpreadSeries({ token: tokenSeries, rwa: rwaSeries, venue: venueSeries, now });
  const points: CoingeckoSpreadPoint[] = aligned.map(sample => ({
    at: sample.at,
    tokenPrice: sample.tokenPrice !== null ? formatPrice(sample.tokenPrice) : null,
    rwaPrice: sample.rwaPrice !== null ? formatPrice(sample.rwaPrice) : null,
    venuePrice: sample.venuePrice !== null ? formatPrice(sample.venuePrice) : null,
    tokenRwaBps: sample.tokenPrice !== null && sample.rwaPrice !== null
      ? venueReferenceDifferenceBps(sample.rwaPrice, sample.tokenPrice)
      : null,
    venueRwaBps: sample.venuePrice !== null && sample.rwaPrice !== null
      ? venueReferenceDifferenceBps(sample.rwaPrice, sample.venuePrice)
      : null,
  }));
  const completeCount = points.filter(point => point.tokenPrice !== null && point.rwaPrice !== null && point.venuePrice !== null).length;
  const tokenSpreadCount = points.filter(point => point.tokenRwaBps !== null).length;
  const venueSpreadCount = points.filter(point => point.venueRwaBps !== null).length;
  const status: CoingeckoSpreadHistoryStatus = completeCount >= COMPARABLE_COMPLETE_POINTS
    ? 'comparable'
    : tokenSpreadCount > 0 || venueSpreadCount > 0
      ? 'partial'
      : 'unavailable';
  if (status === 'unavailable' && tokenSeries.length > 0 && rwaSeries.length > 0 && venueSeries.length > 0) {
    reasons.push('insufficient-history');
    sawHard = true;
  }

  if (status === 'unavailable' && sawTransient && !sawHard) {
    const prev = cache.get(instrument.id);
    if (prev && prev.history.status === 'comparable') {
      return { ...prev.history, stale: true };
    }
  }

  const history: CoingeckoSpreadHistory = {
    version: 1,
    source: 'coingecko-spread-history',
    instrumentId: instrument.id,
    symbol: instrument.symbol,
    mint: instrument.mint,
    coinId: mapping.coinId,
    rwaId: mapping.rwaId,
    poolAddress,
    observedAt: now,
    windowHours: SPREAD_HISTORY_WINDOW_HOURS,
    intervalMinutes: SPREAD_HISTORY_INTERVAL_MINUTES,
    status,
    points,
    pointCount: points.length,
    completeCount,
    tokenSpreadCount,
    venueSpreadCount,
    sourceCounts: { token: tokenSeries.length, rwa: rwaSeries.length, venue: venueSeries.length },
    stale: false,
    reasonCodes: [...new Set(reasons)],
    attribution: COINGECKO_ATTRIBUTION,
    disclaimer: COINGECKO_SPREAD_HISTORY_DISCLAIMER,
  };
  cache.set(instrument.id, { at: now, history });
  return history;
}
