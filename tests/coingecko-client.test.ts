import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COINGECKO_ATTRIBUTION,
  coingeckoApiKey,
  coingeckoBaseUrl,
  coingeckoKeyedHeaders,
  coingeckoOptionalHeaders,
  coinMarketChartUrl,
  coinUrl,
  poolOhlcvUrl,
  rwaDetailUrl,
  rwaMarketChartUrl,
  rwaTickersUrl,
  rwasListUrl,
  tokenPoolsUrl,
} from '../lib/coingecko/client.ts';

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
