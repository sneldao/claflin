import './jsdom-setup';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CoingeckoSpreadHistoryEvidence } from '../components/solana/CoingeckoSpreadHistoryEvidence';
import type { CoingeckoSpreadHistory, CoingeckoSpreadPoint } from '../lib/coingecko/jesse-spread-history';
import { resetContainer, getRootElement } from './jsdom-setup';
import { SOLANA_INSTRUMENTS } from '../lib/solana/catalog.ts';

const APPLE = SOLANA_INSTRUMENTS.find(instrument => instrument.symbol === 'AAPLx');
if (!APPLE) throw new Error('AAPLx missing from Solana catalog');
const INSTRUMENT = APPLE.id;
const INTERVAL = 15 * 60_000;

function point(index: number, overrides: Partial<CoingeckoSpreadPoint>): CoingeckoSpreadPoint {
  return {
    at: 1_800_000_000_000 + index * INTERVAL,
    tokenPrice: null,
    rwaPrice: null,
    venuePrice: null,
    tokenRwaBps: null,
    venueRwaBps: null,
    ...overrides,
  };
}

function history(points: CoingeckoSpreadPoint[], overrides: Partial<CoingeckoSpreadHistory> = {}): CoingeckoSpreadHistory {
  return {
    version: 1,
    source: 'coingecko-spread-history',
    instrumentId: INSTRUMENT,
    symbol: 'AAPLx',
    mint: INSTRUMENT.slice(4),
    coinId: 'apple-xstock',
    rwaId: 'apple',
    poolAddress: 'POOL',
    observedAt: 1_800_000_000_000,
    windowHours: 24,
    intervalMinutes: 15,
    status: 'partial',
    points,
    pointCount: points.length,
    completeCount: 0,
    tokenSpreadCount: 0,
    venueSpreadCount: 0,
    sourceCounts: { token: 0, rwa: 0, venue: 0 },
    stale: false,
    reasonCodes: [],
    attribution: 'Data by CoinGecko API',
    disclaimer: 'test disclaimer',
    ...overrides,
  };
}

describe('coingecko spread history evidence UI', () => {
  let root: Root | null = null;
  let originalFetch: typeof fetch | undefined;

  beforeEach(() => {
    resetContainer();
    originalFetch = globalThis.fetch;
  });

  afterEach(async () => {
    if (root) { await act(async () => root!.unmount()); root = null; }
    if (originalFetch) globalThis.fetch = originalFetch;
  });

  async function flush() {
    await act(async () => {});
    await new Promise(resolve => setTimeout(resolve, 10));
  }

  it('renders the path, signed ranges, sparse-print honesty, and isolated evidence dots', async () => {
    const points = [
      point(0, { tokenPrice: '100', rwaPrice: '100', venuePrice: '101', tokenRwaBps: '0.0', venueRwaBps: '100.0' }),
      point(1, { tokenPrice: '100', rwaPrice: '100', tokenRwaBps: '0.0' }),
      point(2, { tokenPrice: '100', rwaPrice: '100', venuePrice: '99', tokenRwaBps: '0.0', venueRwaBps: '-100.0' }),
    ];
    const body = history(points, {
      observedAt: points[2].at,
      completeCount: 2,
      tokenSpreadCount: 3,
      venueSpreadCount: 2,
      sourceCounts: { token: 3, rwa: 3, venue: 2 },
    });
    globalThis.fetch = (async (url: unknown) => {
      assert.ok(String(url).includes('/api/desk/jesse/coingecko-spread-history'));
      return Response.json(body);
    }) as typeof fetch;

    root = createRoot(getRootElement());
    await act(async () => root!.render(createElement(CoingeckoSpreadHistoryEvidence, { instrumentId: INSTRUMENT })));
    await flush();

    const text = getRootElement().textContent ?? '';
    assert.ok(text.includes('24h spread path'));
    assert.ok(text.includes('Venue vs RWA: latest -100.0 bps (just now)'));
    assert.ok(text.includes('24h range -100.0 to +100.0'));
    assert.ok(text.includes('2 complete 15-minute readings'));
    assert.ok(text.includes('gaps are missing evidence, not zero spread'));
    assert.ok(text.includes('Partial path'));
    assert.equal(getRootElement().querySelectorAll('circle.spreadVenuePoint').length, 2);
    assert.equal(getRootElement().querySelectorAll('circle.spreadTokenPoint').length, 3);
  });

  it('renders explicit reasons instead of a chart when no spread can be compared', async () => {
    const body = history([], {
      status: 'unavailable',
      reasonCodes: ['coin-history-unavailable', 'venue-history-unavailable'],
    });
    globalThis.fetch = (async () => Response.json(body)) as typeof fetch;

    root = createRoot(getRootElement());
    await act(async () => root!.render(createElement(CoingeckoSpreadHistoryEvidence, { instrumentId: INSTRUMENT })));
    await flush();

    const text = getRootElement().textContent ?? '';
    assert.ok(text.includes('xStock token aggregate history'));
    assert.ok(text.includes('Solana pool price history'));
    assert.equal(getRootElement().querySelector('svg'), null);
  });

  it('is integrated into both comparable and unavailable independent-check branches', () => {
    const source = readFileSync(new URL('../components/solana/CoingeckoProofEvidence.tsx', import.meta.url), 'utf8');
    const occurrences = source.match(/<CoingeckoSpreadHistoryEvidence key=\{selected\} instrumentId=\{selected\} \/>/g) ?? [];
    assert.ok(occurrences.length >= 2);
  });
});
