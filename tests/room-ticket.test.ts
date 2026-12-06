import './jsdom-setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoomTicket } from '../components/desk/RoomTicket';
import { TRY_PAPER_QUOTE } from '../lib/desk/ui-copy';

const masthead = createElement('div', { className: 'paperTop' }, 'CLAFLIN & CO.');

describe('room ticket — the shared paper chrome', () => {
  it('shows a ghost sentence + a one-tap door on a blank slip, never the full form', () => {
    const html = renderToStaticMarkup(createElement(RoomTicket, {
      view: 'blank',
      masthead,
      title: 'Jesse’s desk.',
      blank: { example: 'Buy 100 USDC of AAPLx', srExample: 'For example: buy 100 USDC of AAPLx.', onTry: () => {} },
    }, createElement('p', null, 'after the ghost')));
    assert.match(html, /data-ticket-view="blank"/);
    assert.match(html, /Buy 100 USDC of AAPLx/);
    assert.match(html, new RegExp(TRY_PAPER_QUOTE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(html, /after the ghost/);
  });

  it('renders no door when the surface leaves onTry unwired', () => {
    const html = renderToStaticMarkup(createElement(RoomTicket, {
      view: 'blank',
      masthead,
      title: 'Jesse’s desk.',
      blank: { example: 'Buy 100 USDC of AAPLx', srExample: 'For example: buy 100 USDC of AAPLx.' },
    }));
    assert.match(html, /Buy 100 USDC of AAPLx/);
    assert.doesNotMatch(html, new RegExp(TRY_PAPER_QUOTE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  });

  it('keeps the ghost off every written view', () => {
    const html = renderToStaticMarkup(createElement(RoomTicket, {
      view: 'review',
      masthead,
      title: 'Review this paper estimate.',
      blank: { example: 'Buy 100 USDC of AAPLx', srExample: 'For example: buy 100 USDC of AAPLx.', onTry: () => {} },
    }, createElement('p', null, 'the sentence')));
    assert.match(html, /data-ticket-view="review"/);
    assert.doesNotMatch(html, /slipGhost/);
    assert.match(html, /the sentence/);
  });

  it('lets a branch render its own heading inside while keeping the label', () => {
    const html = renderToStaticMarkup(createElement(RoomTicket, {
      view: 'receipt',
      masthead,
      title: null,
    }, createElement('h1', { id: 'instruction-title' }, 'Filed.')));
    assert.match(html, /aria-labelledby="instruction-title"/);
    assert.match(html, /<h1 id="instruction-title">Filed\.<\/h1>/);
  });

  it('keys the surface to the view and passes the desk’s furniture through', () => {
    const html = renderToStaticMarkup(createElement(RoomTicket, {
      view: 'draft',
      surfaceKey: 'compact-draft',
      className: 'recorded',
      dataForeground: 'draft',
      dataAcknowledged: 'true',
      dataDeskOpen: true,
      masthead,
      top: createElement('span', null, 'STAMP'),
      note: createElement('p', null, 'carried in'),
      title: 'Tennie’s desk.',
      below: createElement('p', null, 'the tape'),
      footer: createElement('p', null, 'paper only'),
    }));
    assert.match(html, /STAMP.*paperTop.*carried in.*Tennie’s desk\..*the tape.*paper only/s);
    assert.match(html, /data-foreground="draft"/);
    assert.match(html, /data-acknowledged="true"/);
    assert.match(html, /data-desk-open="true"/);
  });
});
