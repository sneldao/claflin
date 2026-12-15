import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COINGECKO_ATTRIBUTION,
  apiKeyUsageUrl,
  clearCoingeckoUsageCache,
  coingeckoApiKey,
  coingeckoBaseUrl,
  coingeckoKeyedHeaders,
  coingeckoOptionalHeaders,
  coinMarketChartUrl,
  coinUrl,
  poolOhlcvUrl,
  readCoingeckoUsage,
  rwaDetailUrl,
  rwaMarketChartUrl,
  rwaTickersUrl,
  rwasListUrl,
  tokenPoolsUrl,
} from '../lib/coingecko/client.ts';

function withEnvAsync(vars: Record<string, string | undefined>, fn: () => Promise<void>): Promise<void> {
  const saved: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) saved[k] = process.env[k];
  return (async () => {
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
  })();
}

function withEnv(vars: Record<string, string | undefined>, fn: () => void): void {
  const saved: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) saved[k] = process.env[k];
  try {
    for (const [k, v] of Object.entries(vars)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

describe('coingecko client foundation', () => {
  it('carries the exact required attribution line', () => {
    assert.equal(COINGECKO_ATTRIBUTION, 'Data by CoinGecko API');
  });

  it('defaults to the Demo host, Pro on flag, override wins', () => {
    withEnv({ COINGECKO_API_BASE_URL: undefined, COINGECKO_USE_PRO: undefined }, () => {
      assert.equal(coingeckoBaseUrl(), 'https://api.coingecko.com/api/v3');
    });
    withEnv({ COINGECKO_API_BASE_URL: undefined, COINGECKO_USE_PRO: 'true' }, () => {
      assert.equal(coingeckoBaseUrl(), 'https://pro-api.coingecko.com/api/v3');
    });
    withEnv({ COINGECKO_API_BASE_URL: 'https://example.test/v3///', COINGECKO_USE_PRO: 'true' }, () => {
      assert.equal(coingeckoBaseUrl(), 'https://example.test/v3');
    });
  });

  it('reads the server key optionally — null when unset, trimmed when set', () => {
    withEnv({ COINGECKO_API_KEY: undefined }, () => {
      assert.equal(coingeckoApiKey(), null);
    });
    withEnv({ COINGECKO_API_KEY: '  analyst-key  ' }, () => {
      assert.equal(coingeckoApiKey(), 'analyst-key');
    });
  });

  it('sends the key on free endpoints only when set', () => {
    withEnv({ COINGECKO_API_KEY: undefined, COINGECKO_USE_PRO: undefined }, () => {
      assert.deepEqual(coingeckoOptionalHeaders(), { Accept: 'application/json' });
    });
    withEnv({ COINGECKO_API_KEY: 'analyst-key', COINGECKO_USE_PRO: 'true' }, () => {
      assert.equal(coingeckoOptionalHeaders()['x-cg-pro-api-key'], 'analyst-key');
    });
  });

  it('fails closed only for keyed endpoints', () => {
    withEnv({ COINGECKO_API_KEY: undefined, COINGECKO_USE_PRO: undefined }, () => {
      assert.throws(() => coingeckoKeyedHeaders(), /COINGECKO_API_KEY not configured/);
    });
    withEnv({ COINGECKO_API_KEY: 'analyst-key', COINGECKO_USE_PRO: undefined }, () => {
      assert.equal(coingeckoKeyedHeaders()['x-cg-demo-api-key'], 'analyst-key');
    });
  });

  it('builds RWA + coin + onchain URLs with encoded path segments', () => {
    withEnv({ COINGECKO_API_BASE_URL: undefined, COINGECKO_USE_PRO: undefined }, () => {
      assert.equal(rwasListUrl(), 'https://api.coingecko.com/api/v3/rwas/list');
      assert.equal(rwaDetailUrl('apple'), 'https://api.coingecko.com/api/v3/rwas/apple');
      assert.equal(rwaTickersUrl('apple'), 'https://api.coingecko.com/api/v3/rwas/apple/tickers');
      assert.equal(rwaMarketChartUrl('apple', 1), 'https://api.coingecko.com/api/v3/rwas/apple/market_chart?days=1');
      assert.ok(coinUrl('apple-xstock').startsWith('https://api.coingecko.com/api/v3/coins/apple-xstock?'));
      assert.equal(coinMarketChartUrl('apple-xstock', 1), 'https://api.coingecko.com/api/v3/coins/apple-xstock/market_chart?vs_currency=usd&days=1');
      assert.ok(tokenPoolsUrl('XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp').includes('/onchain/networks/solana/tokens/XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp/pools'));
      const ohlcv = poolOhlcvUrl('POOL123', 'minute', 15, 100);
      assert.ok(ohlcv.includes('/onchain/networks/solana/pools/POOL123/ohlcv/minute?'));
      assert.ok(ohlcv.includes('aggregate=15') && ohlcv.includes('limit=100'));
    });
  });
});

function fakeUsageResponse(body: unknown, status = 200): typeof fetch {
  return (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
}

const usageBody = { plan: 'Other', rate_limit_request_per_minute: 500, monthly_call_credit: 500000, current_total_monthly_calls: 214, current_remaining_monthly_calls: 499786 };

describe('coingecko key usage meter', () => {
  it('builds the /key url from the configured base', () => {
    withEnv({ COINGECKO_API_BASE_URL: undefined, COINGECKO_USE_PRO: 'true' }, () => {
      assert.equal(apiKeyUsageUrl(), 'https://pro-api.coingecko.com/api/v3/key');
    });
    withEnv({ COINGECKO_API_BASE_URL: 'https://example.test/v3', COINGECKO_USE_PRO: 'true' }, () => {
      assert.equal(apiKeyUsageUrl(), 'https://example.test/v3/key');
    });
  });

  it('reads a healthy usage report', async () => {
    clearCoingeckoUsageCache();
    await withEnvAsync({ COINGECKO_API_KEY: 'k' }, async () => {
      const usage = await readCoingeckoUsage({ fetchImpl: fakeUsageResponse(usageBody), now: 1_000 });
      assert.equal(usage.status, 'ok');
      assert.equal(usage.plan, 'Other');
      assert.equal(usage.rateLimitPerMinute, 500);
      assert.equal(usage.monthlyCallCredit, 500000);
      assert.equal(usage.currentTotalMonthlyCalls, 214);
      assert.equal(usage.currentRemainingMonthlyCalls, 499786);
      assert.equal(usage.percentUsed, 0.04);
      assert.equal(usage.warningLevel, 'ok');
      assert.equal(usage.observedAt, 1_000);
    });
  });

  it('warns at 70% and goes critical at 90%', async () => {
    clearCoingeckoUsageCache();
    await withEnvAsync({ COINGECKO_API_KEY: 'k' }, async () => {
      const warn = await readCoingeckoUsage({ fetchImpl: fakeUsageResponse({ ...usageBody, current_total_monthly_calls: 350_000 }), now: 1_000 });
      assert.equal(warn.warningLevel, 'warn');
      assert.equal(warn.percentUsed, 70);
      const critical = await readCoingeckoUsage({ fetchImpl: fakeUsageResponse({ ...usageBody, current_total_monthly_calls: 450_000 }), now: 61_001 });
      assert.equal(critical.warningLevel, 'critical');
    });
  });

  it('fails closed without a key, on HTTP errors, and on malformed JSON', async () => {
    clearCoingeckoUsageCache();
    await withEnvAsync({ COINGECKO_API_KEY: undefined }, async () => {
      const usage = await readCoingeckoUsage({ fetchImpl: fakeUsageResponse(usageBody), now: 1_000 });
      assert.equal(usage.status, 'unavailable');
      assert.equal(usage.reason, 'key-required');
    });
    await withEnvAsync({ COINGECKO_API_KEY: 'k' }, async () => {
      const http = await readCoingeckoUsage({ fetchImpl: fakeUsageResponse({}, 401), now: 61_001 });
      assert.equal(http.status, 'unavailable');
      assert.equal(http.reason, 'http-401');
      const bad = await readCoingeckoUsage({ fetchImpl: (async () => new Response('nope', { status: 200 })) as typeof fetch, now: 121_002 });
      assert.equal(bad.status, 'unavailable');
      assert.equal(bad.reason, 'malformed-json');
      const partial = await readCoingeckoUsage({ fetchImpl: fakeUsageResponse({ plan: 'Other' }), now: 181_003 });
      assert.equal(partial.status, 'unavailable');
    });
  });

  it('caches results for 60s and never embeds the key', async () => {
    clearCoingeckoUsageCache();
    await withEnvAsync({ COINGECKO_API_KEY: 'secret-key' }, async () => {
      let calls = 0;
      const spy = (async () => { calls++; return new Response(JSON.stringify(usageBody), { status: 200 }); }) as typeof fetch;
      const first = await readCoingeckoUsage({ fetchImpl: spy, now: 1_000 });
      const cached = await readCoingeckoUsage({ fetchImpl: spy, now: 30_000 });
      assert.equal(calls, 1, 'second read inside the window is served from cache');
      assert.equal(cached, first);
      const stale = await readCoingeckoUsage({ fetchImpl: spy, now: 61_001 });
      assert.equal(calls, 2, 'past the window the meter refetches');
      assert.ok(JSON.stringify(stale).includes('secret-key') === false, 'key never appears in the result');
    });
    clearCoingeckoUsageCache();
  });
});
