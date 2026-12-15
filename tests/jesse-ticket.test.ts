import './jsdom-setup';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createElement, act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRoot, type Root } from 'react-dom/client';
import { JesseTicket, jesseReceiptEvidence } from '../components/desk/JesseTicket';
import { CoingeckoProofEvidence } from '../components/solana/CoingeckoProofEvidence';
import type { JesseDesk } from '../lib/solana/useJesseDesk';
import type { SolanaPaperEstimate } from '../lib/solana/contracts';
import type { CoingeckoProof } from '../lib/coingecko/jesse-proof';
import { SOLANA_INSTRUMENTS } from '../lib/solana/catalog';
import { resetContainer, getRootElement } from './jsdom-setup';

const AAPLX = SOLANA_INSTRUMENTS.find(i => i.symbol === 'AAPLx')!;

const blankDesk = {
  state: {
    draft: { instrumentId: null, side: null, amount: null, unit: null },
    stage: 'draft',
    quote: null,
    comparison: null,
    presentedInstrument: null,
    revision: 0,
  },
  foreground: { kind: 'draft' },
  inFlight: null,
  lastResult: null,
  records: [],
  historyReady: true,
} as unknown as JesseDesk;

function deskWithInstrument(): JesseDesk {
  return {
    ...blankDesk,
    state: {
      ...blankDesk.state,
      draft: { instrumentId: AAPLX.id, side: 'buy', amount: '100', unit: 'USDC' },
    },
  } as unknown as JesseDesk;
}

function estimate(overrides: Partial<SolanaPaperEstimate> = {}): SolanaPaperEstimate {
  return {
    intent: { instrumentId: AAPLX.id, side: 'buy', unit: 'USDC', amount: '100' },
    inputAmount: '100',
    outputAmount: '0.2839',
    feeBps: 25,
    slippageBps: 50,
    priceImpactPercent: null,
    ...overrides,
  } as unknown as SolanaPaperEstimate;
}

function coingeckoProof(overrides: Partial<CoingeckoProof> = {}): CoingeckoProof {
  return {
    version: 1,
    source: 'coingecko-proof',
    instrumentId: AAPLX.id,
    symbol: 'AAPLx',
    mint: AAPLX.mint,
    coinId: 'apple-xstock',
    rwaId: 'apple',
    observedAt: 1_800_000_000_000,
    status: 'comparable',
    tokenPrice: '353.15',
    mintVerified: true,
    rwaTokenizedPrice: '351.12',
    venuePool: {
      address: 'POOL',
      dex: 'raydium-clmm',
      priceUsd: '353.146349',
      reserveUsd: '272300',
      volumeH24Usd: '232710.25',
      txnsH24: 3511,
    },
    venuePools: [],
    referenceDifferenceBps: '54.8',
    stale: false,
    reasonCodes: [],
    attribution: 'Data by CoinGecko API',
    disclaimer: 'test disclaimer',
    ...overrides,
  } as CoingeckoProof;
}

describe('jesse blank slip', () => {
  it('shows a pencil ghost naming the tape’s widest gap, with a spoken example', () => {
    const html = renderToStaticMarkup(createElement(JesseTicket, {
      jesse: blankDesk,
      blankSlip: true,
      roomView: true,
      exampleSymbol: 'NVDAx',
    }));
    assert.match(html, /data-ticket-view="blank"/);
    assert.match(html, /Jesse will write what you say\./);
    assert.match(html, /aria-hidden="true">Buy 100 USDC of NVDAx/);
    assert.match(html, /For example: buy 100 USDC of NVDAx\./);
    assert.match(html, /slipGhost/);
    assert.match(html, /slipCaret/);
    assert.doesNotMatch(html, /This slip stays blank/);
  });

  it('offers the ghost example as a one-tap paper quote when the surface wires it', () => {
    const html = renderToStaticMarkup(createElement(JesseTicket, {
      jesse: blankDesk,
      blankSlip: true,
      roomView: true,
      exampleSymbol: 'NVDAx',
      onTryPaper: () => {},
    }));
    assert.match(html, /Try a paper quote/);
  });

  it('shows no paper-quote door without a surface handler', () => {
    const html = renderToStaticMarkup(createElement(JesseTicket, {
      jesse: blankDesk,
      blankSlip: true,
      roomView: true,
    }));
    assert.doesNotMatch(html, /Try a paper quote/);
  });
});

describe('jesseReceiptEvidence coingecko row', () => {
  it('binds a comparable proof into the receipt: signed bps, dex, compact reserve, order share', () => {
    const rows = jesseReceiptEvidence(estimate(), null, coingeckoProof());
    const row = rows.find(r => r.label === 'CoinGecko check');
    assert.equal(row?.value, '+54.8 bps vs RWA · raydium-clmm $272.3K pool (0.04% of pool)');
  });

  it('formats negative bps, millions reserve, and the stale flag', () => {
    const proof = coingeckoProof({
      referenceDifferenceBps: '-31.4',
      stale: true,
      venuePool: { address: 'POOL', dex: 'orca', priceUsd: '353.1', reserveUsd: '2200000', volumeH24Usd: null, txnsH24: null },
    });
    const rows = jesseReceiptEvidence(estimate(), null, proof);
    const row = rows.find(r => r.label === 'CoinGecko check');
    assert.equal(row?.value, '-31.4 bps vs RWA · orca $2.2M pool (<0.01% of pool) · stale');
  });

  it('uses the sell-side output amount for the order share', () => {
    const q = estimate({
      intent: { instrumentId: AAPLX.id, side: 'sell', unit: 'scaled-token', amount: '1' },
      outputAmount: '272300',
    } as Partial<SolanaPaperEstimate>);
    const rows = jesseReceiptEvidence(q, null, coingeckoProof());
    const row = rows.find(r => r.label === 'CoinGecko check');
    assert.equal(row?.value, '+54.8 bps vs RWA · raydium-clmm $272.3K pool (100.00% of pool)');
  });

  it('reports an unavailable check and omits the row for null or other-instrument proofs', () => {
    const unavailable = jesseReceiptEvidence(estimate(), null, coingeckoProof({ status: 'unavailable', venuePool: null, referenceDifferenceBps: null }));
    assert.equal(unavailable.find(r => r.label === 'CoinGecko check')?.value, 'unavailable');

    const none = jesseReceiptEvidence(estimate(), null, null);
    assert.equal(none.find(r => r.label === 'CoinGecko check'), undefined);

    const other = jesseReceiptEvidence(estimate(), null, coingeckoProof({ instrumentId: 'sol:OTHER' as CoingeckoProof['instrumentId'] }));
    assert.equal(other.find(r => r.label === 'CoinGecko check'), undefined);
  });
});

describe('coingecko proof evidence UI', () => {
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

  it('links the CoinGecko attribution and lists secondary Solana pools', async () => {
    const proof = coingeckoProof({
      venuePools: [
        { address: 'POOL', dex: 'raydium-clmm', priceUsd: '353.146349', reserveUsd: '272300', volumeH24Usd: '232710.25', txnsH24: 3511 },
        { address: 'POOL_B', dex: 'orca', priceUsd: '353.2', reserveUsd: '2200000', volumeH24Usd: null, txnsH24: null },
        { address: 'POOL_C', dex: 'meteora', priceUsd: '352.9', reserveUsd: null, volumeH24Usd: null, txnsH24: null },
      ],
    });
    globalThis.fetch = (async (url: unknown) => {
      const u = String(url);
      if (u.includes('/api/desk/jesse/coingecko-proof')) return Response.json(proof);
      if (u.includes('/api/desk/jesse/coingecko-spread-history')) return Response.json({ status: 'unavailable', reasonCodes: [], points: [] });
      throw new Error(`unexpected fetch ${u}`);
    }) as typeof fetch;

    root = createRoot(getRootElement());
    await act(async () => root!.render(createElement(CoingeckoProofEvidence, { instrumentId: AAPLX.id })));
    await flush();

    const link = getRootElement().querySelector('a[href="https://www.coingecko.com"]');
    assert.ok(link, 'attribution should render as a coingecko.com link');
    assert.equal(link!.getAttribute('target'), '_blank');
    assert.equal(link!.getAttribute('rel'), 'noopener noreferrer');
    assert.ok(link!.textContent?.includes('Data by CoinGecko API'));

    const text = getRootElement().textContent ?? '';
    assert.ok(text.includes('Also on Solana: orca ($2.2M) · meteora ($352.9)'));
  });
});

describe('jesse evidence module ordering', () => {
  it('renders the CoinGecko independent check before Pyth in compact mode', () => {
    const html = renderToStaticMarkup(createElement(JesseTicket, { jesse: deskWithInstrument() }));
    const coingecko = html.indexOf('COINGECKO · TOKEN VS RWA');
    const pyth = html.indexOf('PYTH PRO · MARKET EVIDENCE');
    assert.ok(coingecko >= 0, 'CoinGecko panel should render');
    assert.ok(pyth >= 0, 'Pyth panel should render');
    assert.ok(coingecko < pyth, 'CoinGecko should come first');
  });
});
