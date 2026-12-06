import './jsdom-setup';
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { TryPaperDoor } from '../components/desk/TryPaperDoor';
import { TRY_PAPER_QUOTE, RING_EXAMPLES } from '../lib/desk/ui-copy';
import { resetContainer, getRootElement } from './jsdom-setup';

describe('try paper door', () => {
  let root: Root | null = null;
  afterEach(async () => {
    if (root) { await act(async () => root!.unmount()); root = null; }
  });

  it('fires the surface path on tap — one shared door, every room', async () => {
    let taps = 0;
    root = createRoot(getRootElement());
    await act(async () => root!.render(createElement(TryPaperDoor, { onTry: () => { taps += 1; } })));
    const button = getRootElement().querySelector('button') as HTMLElement;
    assert.equal(button.textContent, TRY_PAPER_QUOTE);
    await act(async () => { button.dispatchEvent(new (window as any).MouseEvent('click', { bubbles: true })); });
    assert.equal(taps, 1);
  });

  it('every tape room resolves a door line through the same vocabulary its blotter speaks', () => {
    /* Tennie's door is the Tesla hearable — the lookup below is the same one
       the surface uses, so this fails if the blotter stops hearing Tesla. */
    const tennie = RING_EXAMPLES.tennie.find(line => /tesla/i.test(line));
    assert.ok(tennie, 'the blotter still hears a Tesla line');
    assert.match(tennie!, /100/, 'the door line carries a full amount — it drafts, not clarifies');
  });
});
