import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HETTY_HEARABLES,
  HETTY_METHOD_LINE,
  HETTY_TAPE_LINE,
  HETTY_TRY_LINE,
  resolveHettyHearable,
} from '../lib/desk/hetty-hearables';
import type { MarketClock } from '../lib/market-clock';
import type { DeskMark } from '../lib/trading/marks-shared';

const OPEN: MarketClock = { exchange: 'open', etLabel: 'Wed 11:00 AM ET', line: '', calendarKnown: true };

function mark(symbol: string, bps: string | null, status: DeskMark['reference']['status'] = 'observed'): DeskMark {
  return {
    instrumentId: `hetty:${symbol}`,
    symbol,
    name: symbol,
    reference: { status, source: 'test', priceUsdPerToken: '100', session: 'unknown', pauseStatus: 'unchecked' },
    stockReference: { priceUsd: '100', source: 'test', differenceBps: bps },
  } as DeskMark;
}

describe('hetty hearables', () => {
  it('keeps the blotter vocabulary in one place — door, ghost, and taps agree', () => {
    assert.deepEqual([...HETTY_HEARABLES], [HETTY_TRY_LINE, HETTY_TAPE_LINE, HETTY_METHOD_LINE]);
  });

  it('routes the trade line to the slip draft', () => {
    assert.deepEqual(resolveHettyHearable(HETTY_TRY_LINE, [], OPEN), { action: 'trade' });
  });

  it('answers the tape question from observed marks — no draft, no invention', () => {
    const call = resolveHettyHearable(HETTY_TAPE_LINE, [mark('AAPLc', '12.4'), mark('NVDAc', '42.0')], OPEN);
    assert.equal(call.action, 'tape');
    assert.match((call as { note: string }).note, /NVDAc is 42\.0 bps over its stock/);
  });

  it('lifts the receiver when the tape has nothing observed to name', () => {
    assert.deepEqual(resolveHettyHearable(HETTY_TAPE_LINE, [], OPEN), { action: 'line' });
    assert.deepEqual(
      resolveHettyHearable(HETTY_TAPE_LINE, [mark('AAPLc', '12.4', 'stale'), mark('NVDAc', null)], OPEN),
      { action: 'line' },
    );
  });

  it('opens the method explainer for the estimate question', () => {
    assert.deepEqual(resolveHettyHearable(HETTY_METHOD_LINE, [], OPEN), { action: 'method' });
  });

  it('lifts the receiver for anything it does not hear', () => {
    assert.deepEqual(resolveHettyHearable('buy the moon', [], OPEN), { action: 'line' });
  });
});
