/**
 * CoinGecko Jesse proof — token-vs-RWA evidence leg for the Long Tail rail.
 *
 * Joins three CoinGecko legs for one allowlisted xStock, all attributed
 * `Data by CoinGecko API` on the surface that shows them:
 *   - Token leg (keyless): `GET /coins/{xstock-id}` — aggregate token USD
 *     plus `platforms.solana`, which must equal the catalog mint or the
 *     proof is unavailable (`mint-mismatch`).
 *   - RWA leg (keyed, Basic+): `GET /rwas/{id}/market_chart` — the last
 *     `tokenized_prices` point, i.e. CoinGecko's tokenized-asset aggregate.
 *   - Venue leg (keyed): `GET /onchain/networks/solana/tokens/{mint}/pools`
 *     — the highest-reserve pool whose base token is the catalog mint.
 *
 * `comparable` needs all three legs plus a verified mint; anything less is
 * `unavailable` with reason codes — same honesty grammar as the Pyth and
 * venue-duplex paths. Responses cache for a minute; keyless 429s and keyed
 * failures degrade to `unavailable`, never to a synthetic number.
 *
 * Rate-limit efficiency (Analyst plan: 500 calls/min, 500k credits/month):
 *   - The three legs fetch in parallel and concurrent readers share one
 *     in-flight request per instrument (singleflight), so a burst of
 *     viewers costs the same 3 calls as one viewer.
 *   - When every failure is transient (429 / 5xx / network) and a previous
 *     comparable proof is cached, the cached proof is served flagged
 *     `stale` instead of blanking the panel. Hard failures (bad key,
 *     mint mismatch, empty 200s, other 4xx) never serve stale — they stay
 *     `unavailable` so misconfiguration is never masked by old data.
 */

import {
  COINGECKO_ATTRIBUTION,
  coingeckoKeyedHeaders,
  coingeckoOptionalHeaders,
  coinUrl,
  rwaMarketChartUrl,
  tokenPoolsUrl,
} from './client';
export { COINGECKO_ATTRIBUTION } from './client';
import { venueReferenceDifferenceBps } from '../solana/market/venue-duplex';
import { getSolanaInstrument } from '../solana/catalog';
import { isSolanaInstrumentId, type SolanaInstrumentId } from '../solana/contracts';

export const COINGECKO_PROOF_CACHE_MS = 60_000;

/** Jesse catalog id → CoinGecko ids. All three mappings verified live. */
const COINGECKO_IDS: Record<string, { coinId: string; rwaId: string }> = {
  'sol:XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp': { coinId: 'apple-xstock', rwaId: 'apple' },
  'sol:Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh': { coinId: 'nvidia-xstock', rwaId: 'nvidia' },
  'sol:XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB': { coinId: 'tesla-xstock', rwaId: 'tesla' },
};

export type CoingeckoProofStatus = 'comparable' | 'unavailable';

export type CoingeckoProofReasonCode =
  | 'unknown-instrument'
  | 'no-coingecko-mapping'
  | 'coin-unavailable'
  | 'mint-mismatch'
  | 'token-price-unavailable'
  | 'rwa-price-unavailable'
  | 'venue-pool-unavailable'
  | 'key-required'
  | 'provider-unavailable';

export interface CoingeckoVenuePool {
  address: string;
  dex: string;
  priceUsd: string;
  reserveUsd: string | null;
  volumeH24Usd: string | null;
  txnsH24: number | null;
}

export interface CoingeckoProof {
  version: 1;
  source: 'coingecko-proof';
  instrumentId: SolanaInstrumentId;
  symbol: string;
  mint: string;
  coinId: string;
  rwaId: string;
  /** ms epoch when the fetch completed. */
  observedAt: number;
  status: CoingeckoProofStatus;
  tokenPrice: string | null;
  mintVerified: boolean;
  rwaTokenizedPrice: string | null;
  venuePool: CoingeckoVenuePool | null;
  /** 10000 × (venue/rwaTokenized − 1), one decimal — Solana venue vs RWA aggregate. */
  referenceDifferenceBps: string | null;
  /** True when this is the last good cached proof served through transient provider failures. */
  stale: boolean;
  reasonCodes: CoingeckoProofReasonCode[];
  attribution: typeof COINGECKO_ATTRIBUTION;
  disclaimer: string;
}

export const COINGECKO_PROOF_DISCLAIMER =
  'CoinGecko token aggregate and RWA tokenized aggregate versus the top Solana liquidity pool — independent evidence, not a Pyth Pro reading, not an exchange print, and not executable arbitrage.';

const REASON_SENTENCES: Record<CoingeckoProofReasonCode, string> = {
  'unknown-instrument': 'That instrument is outside Jesse’s verified xStock catalog.',
  'no-coingecko-mapping': 'This instrument has no verified CoinGecko mapping yet.',
  'coin-unavailable': 'CoinGecko could not provide the xStock coin reading.',
  'mint-mismatch': 'CoinGecko’s Solana contract does not match the catalog mint — nothing is shown.',
  'token-price-unavailable': 'CoinGecko reported no token USD price.',
  'rwa-price-unavailable': 'CoinGecko reported no RWA tokenized price (Analyst key required).',
  'venue-pool-unavailable': 'CoinGecko reported no Solana pool for this mint (Analyst key required).',
  'key-required': 'The Analyst key is not set on the server, so keyed CoinGecko legs stay unavailable.',
  'provider-unavailable': 'A CoinGecko endpoint could not be reached.',
};

export function coingeckoProofReasonSentence(code: string): string {
  return REASON_SENTENCES[code as CoingeckoProofReasonCode]
    ?? 'CoinGecko evidence is unavailable right now.';
}

function formatPrice(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '';
  return n.toFixed(6).replace(/\.?0+$/, '') || String(n);
}

const DECIMAL_STRING = /^\d+(\.\d+)?$/;

/** CoinGecko quotes most numerics as strings — accept plain decimal strings. */
function asPositiveNumber(value: unknown): number | null {
  const n = typeof value === 'string' && DECIMAL_STRING.test(value.trim()) ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return null;
  return n;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  return value;
}

/** Token leg: aggregate USD + Solana mint check. Pure — unit-test freely. */
export function parseCoinLeg(body: unknown, mint: string): { priceUsd: number | null; mintVerified: boolean } {
  if (typeof body !== 'object' || body === null) return { priceUsd: null, mintVerified: false };
  const record = body as Record<string, unknown>;
  const marketData = record['market_data'];
  const platforms = record['platforms'];
  const current = typeof marketData === 'object' && marketData !== null
    ? (marketData as Record<string, unknown>)['current_price']
    : null;
  const usd = typeof current === 'object' && current !== null
    ? asPositiveNumber((current as Record<string, unknown>)['usd'])
    : null;
  const solanaMint = typeof platforms === 'object' && platforms !== null
    ? asNonEmptyString((platforms as Record<string, unknown>)['solana'])
    : null;
  return { priceUsd: usd, mintVerified: solanaMint === mint };
}

/** RWA leg: last tokenized_prices point. Pure — unit-test freely. */
export function parseRwaChartLeg(body: unknown): number | null {
  if (typeof body !== 'object' || body === null) return null;
  const points = (body as Record<string, unknown>)['tokenized_prices'];
  if (!Array.isArray(points) || points.length === 0) return null;
  const last = points[points.length - 1];
  if (!Array.isArray(last) || last.length < 2) return null;
  return asPositiveNumber(last[1]);
}

interface RawPool {
  address: string;
  dex: string;
  priceUsd: number;
  reserveUsd: number | null;
  volumeH24Usd: number | null;
  txnsH24: number | null;
  baseTokenId: string | null;
}

/** Venue leg: pools for the mint, top by reserve. Pure — unit-test freely. */
export function parsePoolsLeg(body: unknown, mint: string): RawPool | null {
  if (typeof body !== 'object' || body === null) return null;
  const data = (body as Record<string, unknown>)['data'];
  if (!Array.isArray(data)) return null;
  let best: RawPool | null = null;
  for (const entry of data) {
    if (typeof entry !== 'object' || entry === null) continue;
    const row = entry as Record<string, unknown>;
    const attrs = row['attributes'];
    if (typeof attrs !== 'object' || attrs === null) continue;
    const a = attrs as Record<string, unknown>;
    const priceUsd = asPositiveNumber(a['base_token_price_usd'] ?? a['token_price_usd']);
    const address = asNonEmptyString(a['address']);
    if (priceUsd === null || address === null) continue;
    const rels = row['relationships'];
    const relRecord = typeof rels === 'object' && rels !== null ? (rels as Record<string, unknown>) : {};
    const baseToken = relRecord['base_token'];
    const dexRel = relRecord['dex'];
    const baseTokenId = typeof baseToken === 'object' && baseToken !== null
      ? asNonEmptyString(((baseToken as Record<string, unknown>)['data'] as Record<string, unknown> | undefined)?.['id'])
      : null;
    if (baseTokenId !== null && baseTokenId !== `solana_${mint}`) continue;
    const dex = typeof dexRel === 'object' && dexRel !== null
      ? (asNonEmptyString(((dexRel as Record<string, unknown>)['data'] as Record<string, unknown> | undefined)?.['id']) ?? 'unknown-dex')
      : 'unknown-dex';
    const volume = a['volume_usd'];
    const volumeH24Usd = typeof volume === 'object' && volume !== null
      ? asPositiveNumber((volume as Record<string, unknown>)['h24'])
      : asPositiveNumber(volume);
    const txns = a['transactions'];
    let txnsH24: number | null = null;
    if (typeof txns === 'object' && txns !== null) {
      const h24 = (txns as Record<string, unknown>)['h24'];
      if (typeof h24 === 'object' && h24 !== null) {
        const buys = (h24 as Record<string, unknown>)['buys'];
        const sells = (h24 as Record<string, unknown>)['sells'];
        if (typeof buys === 'number' && typeof sells === 'number') txnsH24 = buys + sells;
      }
    }
    const reserveRaw = a['reserve_in_usd'];
    const reserveUsd = typeof reserveRaw === 'string' ? asPositiveNumber(Number(reserveRaw)) : asPositiveNumber(reserveRaw);
    const pool: RawPool = { address, dex, priceUsd, reserveUsd, volumeH24Usd, txnsH24, baseTokenId };
    if (best === null || (pool.reserveUsd ?? 0) > (best.reserveUsd ?? 0)) best = pool;
  }
  return best;
}

export function unavailableCoingeckoProof(
  instrumentId: SolanaInstrumentId | null,
  reasons: CoingeckoProofReasonCode[],
  now = Date.now(),
): CoingeckoProof {
  const instrument = instrumentId && isSolanaInstrumentId(instrumentId)
    ? (() => { try { return getSolanaInstrument(instrumentId); } catch { return null; } })()
    : null;
  const mapping = instrumentId ? COINGECKO_IDS[instrumentId] : undefined;
  return {
    version: 1,
    source: 'coingecko-proof',
    instrumentId: (instrument?.id ?? instrumentId ?? 'sol:') as SolanaInstrumentId,
    symbol: instrument?.symbol ?? '',
    mint: instrument?.mint ?? '',
    coinId: mapping?.coinId ?? '',
    rwaId: mapping?.rwaId ?? '',
    observedAt: now,
    status: 'unavailable',
    tokenPrice: null,
    mintVerified: false,
    rwaTokenizedPrice: null,
    venuePool: null,
    referenceDifferenceBps: null,
    reasonCodes: reasons,
    attribution: COINGECKO_ATTRIBUTION,
    disclaimer: COINGECKO_PROOF_DISCLAIMER,
    stale: false,
  };
}

type FetchLike = typeof fetch;

type CacheEntry = { at: number; proof: CoingeckoProof };
const cache = new Map<string, CacheEntry>();
/** In-flight builds, shared by concurrent readers of one instrument. */
const inflight = new Map<string, Promise<CoingeckoProof>>();

/** Test helper. */
export function clearCoingeckoProofCache(): void {
  cache.clear();
  inflight.clear();
}

/**
 * Transient = worth serving stale through: 429s, 5xx, network/timeout.
 * Anything else (missing key, mint mismatch handled by callers, other 4xx)
 * is a hard failure that must stay `unavailable` — and every request,
 * failed or not, counts toward the per-minute limit, so transient
 * failures are never retried immediately.
 */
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

export async function readCoingeckoProof(args: {
  instrumentId: string;
  fetchImpl?: FetchLike;
  now?: number;
}): Promise<CoingeckoProof> {
  const now = args.now ?? Date.now();
  if (!isSolanaInstrumentId(args.instrumentId)) {
    return unavailableCoingeckoProof(null, ['unknown-instrument'], now);
  }
  let instrument;
  try {
    instrument = getSolanaInstrument(args.instrumentId);
  } catch {
    return unavailableCoingeckoProof(args.instrumentId, ['unknown-instrument'], now);
  }
  const mapping = COINGECKO_IDS[instrument.id];
  if (!mapping) {
    return unavailableCoingeckoProof(instrument.id, ['no-coingecko-mapping'], now);
  }

  const cached = cache.get(instrument.id);
  if (cached && now - cached.at < COINGECKO_PROOF_CACHE_MS) return cached.proof;

  const pending = inflight.get(instrument.id);
  if (pending) return pending;

  const task = buildCoingeckoProof({ instrument, mapping, fetchImpl: args.fetchImpl ?? fetch, now });
  inflight.set(instrument.id, task);
  try {
    return await task;
  } finally {
    if (inflight.get(instrument.id) === task) inflight.delete(instrument.id);
  }
}

type Settled = { ok: true; body: unknown } | { ok: false; err: unknown };

async function settle(promise: Promise<unknown>): Promise<Settled> {
  try {
    return { ok: true, body: await promise };
  } catch (err) {
    return { ok: false, err };
  }
}

async function buildCoingeckoProof(args: {
  instrument: NonNullable<ReturnType<typeof getSolanaInstrument>>;
  mapping: { coinId: string; rwaId: string };
  fetchImpl: FetchLike;
  now: number;
}): Promise<CoingeckoProof> {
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
    if (isTransientFailure(err)) {
      sawTransient = true;
    } else {
      sawHard = true;
    }
    reasons.push(fallback);
  };

  // One call per leg, all in flight together — latency is max(legs), not sum.
  const [coinRes, rwaRes, poolRes] = await Promise.all([
    settle(fetchJson(coinUrl(mapping.coinId), false, fetchImpl)),
    settle(fetchJson(rwaMarketChartUrl(mapping.rwaId, 1), true, fetchImpl)),
    settle(fetchJson(tokenPoolsUrl(instrument.mint), true, fetchImpl)),
  ]);

  let coin: { priceUsd: number | null; mintVerified: boolean } = { priceUsd: null, mintVerified: false };
  if (coinRes.ok) {
    coin = parseCoinLeg(coinRes.body, instrument.mint);
  } else {
    noteFailure('coin-unavailable', coinRes.err);
  }
  if (coin.priceUsd === null && !reasons.includes('coin-unavailable')) {
    reasons.push('token-price-unavailable');
    sawHard = true;
  }
  if (coin.priceUsd !== null && !coin.mintVerified) {
    reasons.push('mint-mismatch');
    sawHard = true;
  }

  let rwaPrice: number | null = null;
  if (rwaRes.ok) {
    rwaPrice = parseRwaChartLeg(rwaRes.body);
  } else {
    noteFailure('provider-unavailable', rwaRes.err);
  }
  if (rwaPrice === null && !reasons.includes('key-required')) {
    reasons.push('rwa-price-unavailable');
    if (rwaRes.ok) sawHard = true;
  }

  let pool: RawPool | null = null;
  if (poolRes.ok) {
    pool = parsePoolsLeg(poolRes.body, instrument.mint);
  } else {
    noteFailure('provider-unavailable', poolRes.err);
  }
  if (pool === null && !reasons.includes('key-required')) {
    reasons.push('venue-pool-unavailable');
    if (poolRes.ok) sawHard = true;
  }

  const comparable = coin.priceUsd !== null && coin.mintVerified && rwaPrice !== null && pool !== null;
  if (!comparable && sawTransient && !sawHard) {
    const prev = cache.get(instrument.id);
    if (prev && prev.proof.status === 'comparable') {
      return { ...prev.proof, stale: true };
    }
  }
  const proof: CoingeckoProof = {
    version: 1,
    source: 'coingecko-proof',
    instrumentId: instrument.id,
    symbol: instrument.symbol,
    mint: instrument.mint,
    coinId: mapping.coinId,
    rwaId: mapping.rwaId,
    observedAt: now,
    status: comparable ? 'comparable' : 'unavailable',
    tokenPrice: coin.priceUsd !== null ? formatPrice(coin.priceUsd) : null,
    mintVerified: coin.mintVerified,
    rwaTokenizedPrice: rwaPrice !== null ? formatPrice(rwaPrice) : null,
    venuePool: pool !== null ? {
      address: pool.address,
      dex: pool.dex,
      priceUsd: formatPrice(pool.priceUsd),
      reserveUsd: pool.reserveUsd !== null ? formatPrice(pool.reserveUsd) : null,
      volumeH24Usd: pool.volumeH24Usd !== null ? formatPrice(pool.volumeH24Usd) : null,
      txnsH24: pool.txnsH24,
    } : null,
    referenceDifferenceBps: comparable
      ? venueReferenceDifferenceBps(rwaPrice as number, (pool as RawPool).priceUsd)
      : null,
    reasonCodes: [...new Set(reasons)],
    attribution: COINGECKO_ATTRIBUTION,
    disclaimer: COINGECKO_PROOF_DISCLAIMER,
    stale: false,
  };
  cache.set(instrument.id, { at: now, proof });
  return proof;
}
