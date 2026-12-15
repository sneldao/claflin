import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COINGECKO_ATTRIBUTION,
  clearCoingeckoProofCache,
  coingeckoProofReasonSentence,
  parseAllPoolsLeg,
  parseCoinLeg,
  parsePoolsLeg,
  parseRwaChartLeg,
  readCoingeckoProof,
} from '../lib/coingecko/jesse-proof.ts';

const AAPLX = 'sol:XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp';
const MINT = 'XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp';
const POOL = 'CKwJZwm7oj3nu4653N1EpDrqXbXAYXoPFiPeEnLouF8y';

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

/** Keyed legs need a key present; the stub transport ignores its value. */
const WITH_KEY = { COINGECKO_API_KEY: 'test-key', COINGECKO_USE_PRO: undefined, COINGECKO_API_BASE_URL: undefined };
const WITHOUT_KEY = { COINGECKO_API_KEY: undefined, COINGECKO_USE_PRO: undefined, COINGECKO_API_BASE_URL: undefined };

function stubFetch(routes: Record<string, { status: number; body: unknown }>): typeof fetch {
  return (async (url: unknown) => {
    const key = String(url);
    const hit = Object.entries(routes).find(([prefix]) => key.startsWith(prefix))?.[1];
    if (!hit) {
      return { ok: false, status: 404, json: async () => ({}) } as unknown as Response;
    }
    return {
      ok: hit.status >= 200 && hit.status < 300,
      status: hit.status,
      json: async () => hit.body,
    } as unknown as Response;
  }) as unknown as typeof fetch;
}

function coinBody(mint = MINT, usd = 351.97): unknown {
  return { platforms: { solana: mint }, market_data: { current_price: { usd } } };
}

function chartBody(price = 351.12): unknown {
  return { tokenized_prices: [[1796150400000, 350.5], [1796150700000, price]] };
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

function okRoutes(): Record<string, { status: number; body: unknown }> {
  return {
    'https://api.coingecko.com/api/v3/coins/apple-xstock': { status: 200, body: coinBody() },
    'https://api.coingecko.com/api/v3/rwas/apple/market_chart': { status: 200, body: chartBody() },
    'https://api.coingecko.com/api/v3/onchain/networks/solana/tokens/': { status: 200, body: poolsBody() },
  };
}

describe('coingecko jesse proof', () => {
  it('parses the coin token leg and verifies the catalog mint', () => {
    assert.deepEqual(parseCoinLeg(coinBody(), MINT), { priceUsd: 351.97, mintVerified: true });
    assert.equal(parseCoinLeg(coinBody('0xOTHER'), MINT).mintVerified, false);
    assert.equal(parseCoinLeg(coinBody(MINT, -1), MINT).priceUsd, null);
    assert.equal(parseCoinLeg(null, MINT).priceUsd, null);
  });

  it('takes the last tokenized_prices point as the RWA aggregate', () => {
    assert.equal(parseRwaChartLeg(chartBody()), 351.12);
    assert.equal(parseRwaChartLeg({ tokenized_prices: [] }), null);
    assert.equal(parseRwaChartLeg({}), null);
  });

  it('selects the top-reserve pool for the mint', () => {
    const pool = parsePoolsLeg(poolsBody(), MINT);
    assert.equal(pool?.address, POOL);
    assert.equal(pool?.dex, 'raydium-clmm');
    assert.equal(pool?.priceUsd, 353.1463493465);
    assert.equal(pool?.txnsH24, 3511);
    assert.equal(parsePoolsLeg({ data: [] }, MINT), null);
  });

  it('lists every valid mint pool reserve-desc through parseAllPoolsLeg', () => {
    const entry = (address: string, reserve: string, dex: string, baseMint = MINT) => ({
      id: `solana_${address}`,
      type: 'pool',
      attributes: { address, base_token_price_usd: '353.1', reserve_in_usd: reserve },
      relationships: {
        base_token: { data: { id: `solana_${baseMint}`, type: 'token' } },
        dex: { data: { id: dex, type: 'dex' } },
      },
    });
    const body = {
      data: [
        entry('POOL_SMALL', '1000', 'orca'),
        entry(POOL, '311100.5', 'raydium-clmm'),
        entry('POOL_FOREIGN', '999999', 'meteora', '0xNOTTHEMINT'),
        entry('POOL_MID', '50000', 'pump-fun'),
      ],
    };
    const pools = parseAllPoolsLeg(body, MINT);
    assert.deepEqual(pools.map(p => p.address), [POOL, 'POOL_MID', 'POOL_SMALL']);
    assert.equal(parsePoolsLeg(body, MINT)?.address, POOL);
    assert.deepEqual(parseAllPoolsLeg(null, MINT), []);
  });

  it('carries the top 3 venue pools on the proof and none when unavailable', withEnv(WITH_KEY, async () => {
    clearCoingeckoProofCache();
    const entry = (address: string, reserve: string, dex: string) => ({
      id: `solana_${address}`,
      type: 'pool',
      attributes: { address, base_token_price_usd: '353.1', reserve_in_usd: reserve },
      relationships: {
        base_token: { data: { id: `solana_${MINT}`, type: 'token' } },
        dex: { data: { id: dex, type: 'dex' } },
      },
    });
    const multi = {
      data: [
        entry(POOL, '311100.5', 'raydium-clmm'),
        entry('POOL_B', '2200000', 'orca'),
        entry('POOL_C', '50000', 'meteora'),
        entry('POOL_D', '9000', 'pump-fun'),
      ],
    };
    const routes = { ...okRoutes(), 'https://api.coingecko.com/api/v3/onchain/networks/solana/tokens/': { status: 200, body: multi } };
    const proof = await readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: stubFetch(routes), now: 8_000_000 });
    assert.equal(proof.status, 'comparable');
    // Reserve-desc means the $2.2M Orca pool now leads, not the fixture's first row.
    assert.deepEqual(proof.venuePools.map(p => p.address), ['POOL_B', POOL, 'POOL_C']);
    assert.equal(proof.venuePool?.address, proof.venuePools[0].address);
    assert.equal(proof.venuePool?.dex, 'orca');

    clearCoingeckoProofCache();
    const failing = await readCoingeckoProof({
      instrumentId: AAPLX,
      fetchImpl: stubFetch({ 'https://api.coingecko.com': { status: 429, body: {} } }),
      now: 8_180_000,
    });
    assert.equal(failing.status, 'unavailable');
    assert.deepEqual(failing.venuePools, []);
  }));

  it('rejects unknown instruments without fetching', async () => {
    clearCoingeckoProofCache();
    let calls = 0;
    const counting = (async (url: unknown, init?: unknown) => {
      calls += 1;
      return stubFetch({})(url as string, init as RequestInit);
    }) as unknown as typeof fetch;
    const proof = await readCoingeckoProof({
      instrumentId: 'sol:9xQeWvG816bUx9EPjHmaT23yvVM2ZWb',
      fetchImpl: counting,
      now: 1_000_000,
    });
    assert.equal(proof.status, 'unavailable');
    assert.ok(proof.reasonCodes.includes('unknown-instrument'));
    assert.equal(proof.attribution, COINGECKO_ATTRIBUTION);
    assert.equal(calls, 0);
  });

  it('builds a comparable proof from stubbed legs', withEnv(WITH_KEY, async () => {
    clearCoingeckoProofCache();
    const proof = await readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: stubFetch(okRoutes()), now: 2_000_000 });
    assert.equal(proof.status, 'comparable');
    assert.equal(proof.tokenPrice, '351.97');
    assert.equal(proof.mintVerified, true);
    assert.equal(proof.rwaTokenizedPrice, '351.12');
    assert.equal(proof.venuePool?.address, POOL);
    assert.ok(proof.referenceDifferenceBps !== null);
    assert.equal(proof.attribution, 'Data by CoinGecko API');
  }));

  it('marks keyed legs key-required when no key is set', withEnv(WITHOUT_KEY, async () => {
    clearCoingeckoProofCache();
    const proof = await readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: stubFetch(okRoutes()), now: 2_500_000 });
    assert.equal(proof.status, 'unavailable');
    assert.ok(proof.reasonCodes.includes('key-required'));
    assert.equal(proof.tokenPrice, '351.97');
    assert.equal(proof.venuePool, null);
  }));

  it('caches within the TTL and degrades to unavailable on provider failure', withEnv(WITH_KEY, async () => {
    clearCoingeckoProofCache();
    let calls = 0;
    const base = stubFetch(okRoutes());
    const wrapped = (async (url: unknown, init?: unknown) => {
      calls += 1;
      return base(url as string, init as RequestInit);
    }) as unknown as typeof fetch;
    const first = await readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: wrapped, now: 3_000_000 });
    const second = await readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: wrapped, now: 3_000_010 });
    assert.equal(first.status, 'comparable');
    assert.equal(second.status, 'comparable');
    assert.equal(calls, 3);

    clearCoingeckoProofCache();
    const failing = await readCoingeckoProof({
      instrumentId: AAPLX,
      fetchImpl: stubFetch({ 'https://api.coingecko.com': { status: 429, body: {} } }),
      now: 4_000_000,
    });
    assert.equal(failing.status, 'unavailable');
    assert.equal(failing.referenceDifferenceBps, null);
  }));

  it('shares one fetch across concurrent readers', withEnv(WITH_KEY, async () => {
    clearCoingeckoProofCache();
    let calls = 0;
    const base = stubFetch(okRoutes());
    const counting = (async (url: unknown, init?: unknown) => {
      calls += 1;
      return base(url as string, init as RequestInit);
    }) as unknown as typeof fetch;
    const [a, b] = await Promise.all([
      readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: counting, now: 5_000_000 }),
      readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: counting, now: 5_000_000 }),
    ]);
    assert.equal(a.status, 'comparable');
    assert.equal(b.status, 'comparable');
    assert.equal(a.observedAt, b.observedAt);
    assert.equal(a.stale, false);
    assert.equal(calls, 3);
  }));

  it('serves the last good proof stale through transient failures', withEnv(WITH_KEY, async () => {
    clearCoingeckoProofCache();
    const first = await readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: stubFetch(okRoutes()), now: 6_000_000 });
    assert.equal(first.status, 'comparable');
    const throttled = await readCoingeckoProof({
      instrumentId: AAPLX,
      fetchImpl: stubFetch({ 'https://api.coingecko.com': { status: 429, body: {} } }),
      now: 6_180_000,
    });
    assert.equal(throttled.status, 'comparable');
    assert.equal(throttled.stale, true);
    assert.equal(throttled.observedAt, 6_000_000);
    assert.equal(throttled.referenceDifferenceBps, first.referenceDifferenceBps);
  }));

  it('never masks hard failures with stale data', withEnv(WITH_KEY, async () => {
    clearCoingeckoProofCache();
    await readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: stubFetch(okRoutes()), now: 7_000_000 });
    const routes = okRoutes();
    routes['https://api.coingecko.com/api/v3/coins/apple-xstock'] = { status: 404, body: {} };
    const proof = await readCoingeckoProof({ instrumentId: AAPLX, fetchImpl: stubFetch(routes), now: 7_180_000 });
    assert.equal(proof.status, 'unavailable');
    assert.equal(proof.stale, false);
    assert.ok(proof.reasonCodes.includes('coin-unavailable'));
  }));

  it('sentences every reason code', () => {
    for (const code of ['unknown-instrument', 'mint-mismatch', 'key-required', 'bogus'] as const) {
      assert.ok(coingeckoProofReasonSentence(code).length > 0);
    }
  });
});

describe('catalog ↔ CoinGecko id coverage', () => {
  it('maps every allowlisted xStock to a coinId and rwaId', async () => {
    const { SOLANA_INSTRUMENTS } = await import('../lib/solana/catalog.ts');
    const { COINGECKO_IDS } = await import('../lib/coingecko/jesse-proof.ts');
    assert.equal(SOLANA_INSTRUMENTS.length, 15);
    for (const instrument of SOLANA_INSTRUMENTS) {
      const mapping = COINGECKO_IDS[instrument.id];
      assert.ok(mapping, `${instrument.symbol} missing COINGECKO_IDS entry`);
      assert.ok(mapping.coinId.length > 0 && mapping.rwaId.length > 0, instrument.symbol);
    }
    assert.equal(Object.keys(COINGECKO_IDS).length, SOLANA_INSTRUMENTS.length, 'no orphan mappings');
  });
});
