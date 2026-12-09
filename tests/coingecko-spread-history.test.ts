import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  alignSpreadSeries,
  clearCoingeckoSpreadHistoryCache,
  parseCoinMarketChartSeries,
  parsePoolOhlcvSeries,
  parseRwaMarketChartSeries,
  readCoingeckoSpreadHistory,
} from '../lib/coingecko/jesse-spread-history.ts';
import { clearCoingeckoProofCache } from '../lib/coingecko/jesse-proof.ts';
import { GET as spreadHistoryGet } from '../app/api/desk/jesse/coingecko-spread-history/route.ts';
import { SOLANA_INSTRUMENTS } from '../lib/solana/catalog.ts';

const APPLE = SOLANA_INSTRUMENTS.find(instrument => instrument.symbol === 'AAPLx');
if (!APPLE) throw new Error('AAPLx missing from Solana catalog');
const AAPLX = APPLE.id;
const MINT = APPLE.mint;
const POOL = 'spread-history-test-pool';
const BASE = 'https://api.coingecko.com/api/v3';
const INTERVAL = 15 * 60_000;

function withEnv(vars: Record<string, string | undefined>, fn: () => void | Promise<void>): () => void | Promise<void> {
  return async () => {
    const saved: Record<string, string | undefined> = {};
    for (const k of Object.keys(vars)) saved[k] = process.env[k];
    try {
      for (const [k, v] of Object.entries(vars)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      await fn();
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  };
}

const WITH_KEY = { COINGECKO_API_KEY: 'test-key', COINGECKO_USE_PRO: undefined, COINGECKO_API_BASE_URL: undefined };
const WITHOUT_KEY = { COINGECKO_API_KEY: undefined, COINGECKO_USE_PRO: undefined, COINGECKO_API_BASE_URL: undefined };

function resetCaches() {
  clearCoingeckoSpreadHistoryCache();
  clearCoingeckoProofCache();
}

function stubFetch(routes: Record<string, { status: number; body: unknown }>, onCall?: () => void): typeof fetch {
  const ordered = Object.entries(routes).sort(([a], [b]) => b.length - a.length);
  return (async (url: unknown) => {
    onCall?.();
    const key = String(url);
    const hit = ordered.find(([prefix]) => key.startsWith(prefix))?.[1];
    if (!hit) return { ok: false, status: 404, json: async () => ({}) } as unknown as Response;
    return {
      ok: hit.status >= 200 && hit.status < 300,
      status: hit.status,
      json: async () => hit.body,
    } as unknown as Response;
  }) as unknown as typeof fetch;
}

function series(end: number, base: number, step = 0.03): [number, number][] {
  const rows: [number, number][] = [];
  for (let i = 110; i >= 0; i--) {
    rows.push([end - i * INTERVAL, base + (i % 7) * step]);
  }
  return rows;
}

function poolSeries(end: number, base: number): unknown {
  const rows: [number, number, number, number, number, number][] = [];
  for (let i = 110; i >= 0; i--) {
    const open = base + (i % 5) * 0.04;
    rows.push([(end - i * INTERVAL) / 1000, open, open + 0.2, open - 0.2, open + 0.1, 1000]);
  }
  return { data: { id: 'ohlcv', type: 'ohlcv_request_response', attributes: { ohlcv_list: rows.reverse() } } };
}

function coinBody(): unknown {
  return { platforms: { solana: MINT }, market_data: { current_price: { usd: 351.97 } } };
}

function poolsBody(): unknown {
  return {
    data: [{
      id: `solana_${POOL}`,
      type: 'pool',
      attributes: {
        address: POOL,
        base_token_price_usd: '353.1463493465',
        reserve_in_usd: '311100.5',
        volume_usd: { h24: 232710.25 },
        transactions: { h24: { buys: 2000, sells: 1511 } },
      },
      relationships: {
        base_token: { data: { id: `solana_${MINT}`, type: 'token' } },
        dex: { data: { id: 'raydium-clmm', type: 'dex' } },
      },
    }],
  };
}

function okRoutes(end: number): Record<string, { status: number; body: unknown }> {
  return {
    [`${BASE}/coins/apple-xstock/market_chart`]: { status: 200, body: { prices: series(end, 351.9) } },
    [`${BASE}/coins/apple-xstock`]: { status: 200, body: coinBody() },
    [`${BASE}/rwas/apple/market_chart`]: { status: 200, body: { tokenized_prices: series(end, 351.1) } },
    [`${BASE}/onchain/networks/solana/tokens/`]: { status: 200, body: poolsBody() },
    [`${BASE}/onchain/networks/solana/pools/${POOL}/ohlcv/minute`]: { status: 200, body: poolSeries(end, 352.5) },
  };
}

describe('coingecko spread history', () => {
  it('parses token, RWA, and pool history series', () => {
    assert.deepEqual(parseCoinMarketChartSeries({ prices: [[2000, 351.2], [1000, 351]] }), [
      { at: 1000, price: 351 },
      { at: 2000, price: 351.2 },
    ]);
    assert.equal(parseRwaMarketChartSeries({ tokenized_prices: [[1000, 350.8]] })[0]?.price, 350.8);
    const pool = parsePoolOhlcvSeries(poolSeries(900_000, 352));
    assert.ok(pool.length > 0);
    assert.equal(pool[0].at % INTERVAL, 0);
    assert.equal(parsePoolOhlcvSeries({}).length, 0);
  });

  it('aligns only inside tolerance and never interpolates gaps', () => {
    const now = 10 * INTERVAL;
    const rows = alignSpreadSeries({
      token: [{ at: 9 * INTERVAL, price: 100 }],
      rwa: [{ at: 9 * INTERVAL + INTERVAL / 2 + 1, price: 99 }],
      venue: [{ at: 9 * INTERVAL, price: 101 }],
      now,
      candles: 2,
    });
    const middle = rows.find(row => row.at === 9 * INTERVAL);
    assert.equal(middle?.tokenPrice, 100);
    assert.equal(middle?.rwaPrice, null);
    assert.equal(middle?.venuePrice, 101);
  });

  it('builds a comparable 24h history from stubbed legs', withEnv(WITH_KEY, async () => {
    resetCaches();
    const now = 1_800_000_000_000;
    const end = Math.floor(now / INTERVAL) * INTERVAL;
    const history = await readCoingeckoSpreadHistory({ instrumentId: AAPLX, fetchImpl: stubFetch(okRoutes(end)), now });
    assert.equal(history.status, 'comparable');
    assert.equal(history.windowHours, 24);
    assert.equal(history.intervalMinutes, 15);
    assert.equal(history.poolAddress, POOL);
    assert.ok(history.pointCount >= 90);
    assert.ok(history.completeCount >= 24);
    assert.ok(history.venueSpreadCount >= 24);
    assert.ok(history.tokenSpreadCount >= 24);
    const complete = history.points.find(point => point.venueRwaBps !== null && point.tokenRwaBps !== null);
    assert.ok(complete);
    assert.match(complete.venueRwaBps as string, /^-?\d+\.\d$/);
    assert.equal(history.stale, false);
    assert.equal(history.attribution, 'Data by CoinGecko API');
  }));

  it('caches history and shares concurrent builds', withEnv(WITH_KEY, async () => {
    resetCaches();
    const now = 1_800_000_000_000;
    const end = Math.floor(now / INTERVAL) * INTERVAL;
    let calls = 0;
    const transport = stubFetch(okRoutes(end), () => { calls += 1; });
    const [a, b] = await Promise.all([
      readCoingeckoSpreadHistory({ instrumentId: AAPLX, fetchImpl: transport, now }),
      readCoingeckoSpreadHistory({ instrumentId: AAPLX, fetchImpl: transport, now }),
    ]);
    const cached = await readCoingeckoSpreadHistory({ instrumentId: AAPLX, fetchImpl: transport, now: now + 60_000 });
    assert.equal(a.status, 'comparable');
    assert.equal(b.status, 'comparable');
    assert.equal(cached.status, 'comparable');
    assert.equal(calls, 6);
  }));

  it('marks keyed history key-required when no key is set', withEnv(WITHOUT_KEY, async () => {
    resetCaches();
    const now = 1_800_000_000_000;
    const end = Math.floor(now / INTERVAL) * INTERVAL;
    const history = await readCoingeckoSpreadHistory({ instrumentId: AAPLX, fetchImpl: stubFetch(okRoutes(end)), now });
    assert.equal(history.status, 'unavailable');
    assert.ok(history.reasonCodes.includes('key-required'));
    assert.equal(history.venueSpreadCount, 0);
    assert.equal(history.tokenSpreadCount, 0);
    assert.ok(history.sourceCounts.token > 0);
  }));

  it('serves the last good history stale through transient failures', withEnv(WITH_KEY, async () => {
    resetCaches();
    const now = 1_800_000_000_000;
    const end = Math.floor(now / INTERVAL) * INTERVAL;
    const first = await readCoingeckoSpreadHistory({ instrumentId: AAPLX, fetchImpl: stubFetch(okRoutes(end)), now });
    assert.equal(first.status, 'comparable');
    const throttled = await readCoingeckoSpreadHistory({
      instrumentId: AAPLX,
      fetchImpl: stubFetch({ [BASE]: { status: 429, body: {} } }),
      now: now + 6 * 60_000,
    });
    assert.equal(throttled.status, 'comparable');
    assert.equal(throttled.stale, true);
    assert.equal(throttled.observedAt, first.observedAt);
    assert.equal(throttled.pointCount, first.pointCount);
  }));

  it('rejects unknown instruments without fetching', async () => {
    resetCaches();
    let calls = 0;
    const transport = stubFetch({}, () => { calls += 1; });
    const history = await readCoingeckoSpreadHistory({
      instrumentId: 'sol:9xQeWvG816bUx9EPjHmaT23yvVM2ZWb',
      fetchImpl: transport,
      now: 1_800_000_000_000,
    });
    assert.equal(history.status, 'unavailable');
    assert.ok(history.reasonCodes.includes('unknown-instrument'));
    assert.equal(calls, 0);
  });

  it('route rejects a malformed instrument as 400 without fetching', async () => {
    resetCaches();
    const res = await spreadHistoryGet(new Request('http://localhost/api/desk/jesse/coingecko-spread-history?instrumentId=bad'));
    assert.equal(res.status, 400);
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    const body = await res.json() as { status: string; reasonCodes: string[] };
    assert.equal(body.status, 'unavailable');
    assert.ok(body.reasonCodes.includes('unknown-instrument'));
  });

  it('route returns a cached-evidence JSON payload for a valid instrument', withEnv(WITH_KEY, async () => {
    resetCaches();
    const originalFetch = globalThis.fetch;
    const end = Math.floor(Date.now() / INTERVAL) * INTERVAL;
    globalThis.fetch = stubFetch(okRoutes(end));
    try {
      const res = await spreadHistoryGet(new Request(`http://localhost/api/desk/jesse/coingecko-spread-history?instrumentId=${encodeURIComponent(AAPLX)}`));
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('Cache-Control'), 'public, s-maxage=300, stale-while-revalidate=900');
      const body = await res.json() as { status: string; pointCount: number; attribution: string };
      assert.equal(body.status, 'comparable');
      assert.ok(body.pointCount > 0);
      assert.equal(body.attribution, 'Data by CoinGecko API');
    } finally {
      globalThis.fetch = originalFetch;
    }
  }));
});
