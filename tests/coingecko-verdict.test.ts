import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { coingeckoStaleLine, coingeckoVerdict } from '../lib/desk/ui-copy.ts';

describe('coingecko verdict', () => {
  it('words the spread without judgment or signed numbers', () => {
    assert.equal(coingeckoVerdict('51.5'), 'Solana venue reads 51.5 bps above the RWA aggregate.');
    assert.equal(coingeckoVerdict('-4.0'), 'Solana venue reads 4.0 bps below the RWA aggregate.');
    assert.equal(coingeckoVerdict('0.0'), 'Solana venue reads in line with the RWA aggregate.');
  });

  it('words the stale banner with the reading age first', () => {
    assert.equal(
      coingeckoStaleLine(1_000_000, 1_010_000),
      'Last good reading just now — provider throttled, refreshing.',
    );
    assert.equal(
      coingeckoStaleLine(1_000_000, 1_000_000 + 12 * 60_000),
      'Last good reading 12 min ago — provider throttled, refreshing.',
    );
  });
});
