import './jsdom-setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  JESSE_VOCAB,
  filedLine,
  formatSlipAmount,
  slipOneLine,
  slipSentence,
  type SlipQuoteLike,
} from '../lib/desk/written-slip';

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const QUOTE: SlipQuoteLike = {
  id: 'q1',
  intent: { instrumentId: 'sol:NVDAx', side: 'buy', amount: '10' },
  inputSymbol: 'USDC',
  outputSymbol: 'NVDAx',
  outputAmount: '0.071272169026253962981884',
  expiresAt: Date.now() + 30000,
};

describe('phone desk honesty', () => {
  it('rounds amounts after the word “about” — never raw venue precision', () => {
    assert.equal(formatSlipAmount('0.071272169026253962981884'), '0.071272');
    assert.equal(formatSlipAmount('1.4123'), '1.4123');
    assert.equal(formatSlipAmount('123.456789'), '123.46');
    assert.equal(formatSlipAmount('25'), '25');
    assert.equal(formatSlipAmount('0'), '0');
    assert.equal(formatSlipAmount('not-a-number'), 'not-a-number');
    const sentence = slipSentence(
      { instrumentId: 'sol:NVDAx', side: 'buy', amount: '10' },
      { symbol: 'NVDAx', name: 'NVIDIA xStock' },
      { outputAmount: QUOTE.outputAmount, outputSymbol: 'NVDAx' },
      JESSE_VOCAB,
    );
    assert.match(sentence.priceClause ?? '', /about 0\.071272 NVDAx/);
    assert.doesNotMatch(sentence.priceClause ?? '', /0\.071272169/);
    assert.match(slipOneLine(QUOTE, JESSE_VOCAB), /about 0\.071272 NVDAx/);
    assert.match(filedLine(QUOTE, 'NVDAx', JESSE_VOCAB), /about 0\.071272 NVDAx/);
  });

  it('never promises Room on coarse pointers — one honest Compact door', () => {
    const css = source('components/desk/WorkingDesk.module.css');
    assert.match(
      css,
      /@media \(pointer: coarse\) \{[\s\S]*?\[data-room-opt\] \{ display: none; \}/,
      'coarse pointers hide the Room opt-in',
    );
    for (const path of [
      'components/desk/HettyDeskSurface.tsx',
      'components/desk/JesseDeskSurface.tsx',
      'components/desk/HalleyDeskSurface.tsx',
      'components/desk/RoomPresentation.tsx',
    ]) {
      const src = source(path);
      assert.equal(
        (src.match(/data-room-opt/g) ?? []).length,
        1,
        `${path} marks exactly its Room button — Compact stays`,
      );
    }
  });

  it('opens the about fold in-flow on phone so the reel door stays reachable', () => {
    const css = source('components/desk/WorkingDesk.module.css');
    assert.match(
      css,
      /\.aboutHetty \.popoverPanel \{[^}]*position:\s*static/,
      'phone fold flows down the aside instead of under the ticket',
    );
  });

  it('gives Hetty compact the same typed door as her room', () => {
    const src = source('components/desk/HettyDeskSurface.tsx');
    assert.equal(
      (src.match(/<RoomCommandBar label="Tell Hetty/g) ?? []).length,
      2,
      'room typeInstead plus the compact introduction',
    );
  });

  it('reads the amount placeholder as an example, never a suggestion', () => {
    assert.match(
      source('components/desk/JesseTicket.tsx'),
      /placeholder=\{side === 'buy' \? 'e\.g\. 100' : 'e\.g\. 1'\}/,
    );
  });
});
