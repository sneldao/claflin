import './jsdom-setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DESK_FILMS } from '../lib/desk-films';
import { HouseDesks } from '../components/desk/HouseDesks';
import { ReelDoor } from '../components/desk/ReelDoor';
import { HOUSE_DESKS } from '../lib/house';

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const renderDesks = () => renderToStaticMarkup(createElement(HouseDesks, {
  desks: HOUSE_DESKS,
  deskHref: (id: string) => `/?desk=${id}`,
  onOpen: () => () => {},
}));

describe('desk film', () => {
  it('has a reel for jesse, hetty and tennie and none for desks without one', () => {
    assert.ok(DESK_FILMS.jesse, 'jesse card registered');
    assert.match(DESK_FILMS.jesse!.src, /jesse-card/);
    assert.match(DESK_FILMS.jesse!.transcript, /bucket shop/);
    assert.match(DESK_FILMS.jesse!.transcript, /reputedly/);
    assert.ok(DESK_FILMS.jesse!.hook && DESK_FILMS.jesse!.namesake);
    assert.ok(DESK_FILMS.hetty, 'hetty card registered');
    assert.match(DESK_FILMS.hetty!.src, /hetty-card/);
    assert.match(DESK_FILMS.hetty!.transcript, /whaling fortune/);
    assert.match(DESK_FILMS.hetty!.namesake, /Hetty Green/);
    assert.ok(DESK_FILMS.hetty!.hook);
    assert.ok(DESK_FILMS.tennie, 'tennie card registered');
    assert.match(DESK_FILMS.tennie!.src, /tennie-card/);
    assert.match(DESK_FILMS.tennie!.transcript, /Woodhull, Claflin/);
    assert.match(DESK_FILMS.tennie!.namesake, /Tennie Claflin/);
    assert.ok(DESK_FILMS.tennie!.hook);
    assert.ok(DESK_FILMS.halley, 'halley card registered');
    assert.match(DESK_FILMS.halley!.src, /halley-card/);
    assert.match(DESK_FILMS.halley!.namesake, /Edmond Halley/);
    assert.equal(DESK_FILMS.halley!.length, '45 s');
    assert.match(DESK_FILMS.halley!.hook, /wallet that decides/);
    assert.match(DESK_FILMS.halley!.transcript, /not a share/);
    assert.match(DESK_FILMS.halley!.transcript, /mark is not a peg/);
    assert.match(DESK_FILMS.halley!.transcript, /Only your wallet/);
    assert.equal(Object.keys(DESK_FILMS).length, 4);
  });

  it('runs the reel from the launch plate — the turret owns the broker cards now', () => {
    const html = renderDesks();
    /* No flip cards: the tape brokers meet the caller on the turret lines.
       Only Halley's direct-plate reel control renders. */
    assert.equal((html.match(/The reel ·/g) ?? []).length, 1);
    assert.equal((html.match(/Run the reel/g) ?? []).length, 1);
    assert.equal((html.match(/launchPlateReelLabel/g) ?? []).length, 1);
    /* nothing autoplays: the overlay mounts only on the watch action */
    assert.doesNotMatch(html, /<video/);
    assert.doesNotMatch(html, /aria-modal/);
  });

  it('lives on the plate, not the nav', () => {
    const card = source('components/desk/HouseDesks.tsx');
    assert.match(card, /DESK_FILMS\[desk\.id\]/);
    assert.match(card, /FilmOverlay/);
    assert.match(card, /aria-expanded=\{open\}/);
    assert.doesNotMatch(source('components/desk/RoomPresentation.tsx'), /DeskFilm/);
    assert.doesNotMatch(source('components/desk/DeskRoom.tsx'), /DeskFilm/);
    /* the film never preloads the bytes — poster only until chosen */
    const overlay = source('components/desk/FilmOverlay.tsx');
    assert.match(overlay, /poster=\{film\.poster\}/);
    assert.match(overlay, /aria-modal="true"/);
    assert.match(overlay, /preload="metadata"/);
  });

  it('runs Halley’s reel straight from the launch plate, still on choice', () => {
    const card = source('components/desk/HouseDesks.tsx');
    /* the plate reads its own film entry and mounts the overlay itself */
    const plate = card.slice(card.indexOf('function LaunchPlate'));
    assert.match(plate, /DESK_FILMS\[desk\.id\]/);
    assert.match(plate, /launchPlateReel/);
    assert.match(plate, /setWatching\(true\)/);
    assert.match(plate, /<FilmOverlay film=\{film\}/);
    /* nothing renders a video before the caller asks */
    const html = renderDesks();
    assert.doesNotMatch(html, /<video/);
    assert.doesNotMatch(html, /halley-card-v1\.mp4/);
  });

  it('opens the tape desks’ reels from their rooms’ about folds', () => {
    for (const deskId of ['hetty', 'jesse', 'tennie'] as const) {
      const html = renderToStaticMarkup(createElement(ReelDoor, { deskId }));
      assert.match(html, new RegExp(DESK_FILMS[deskId]!.hook.slice(0, 24).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(html, new RegExp(`Run the reel · ${DESK_FILMS[deskId]!.length}`));
      /* nothing autoplays: the overlay mounts only on the watch action */
      assert.doesNotMatch(html, /<video/);
      assert.doesNotMatch(html, /aria-modal/);
    }
    /* each tape room carries its own door — the foyer holds none */
    assert.match(source('components/desk/HettyDeskSurface.tsx'), /<ReelDoor deskId="hetty" \/>/);
    assert.match(source('components/desk/JesseDeskSurface.tsx'), /<ReelDoor deskId="jesse" \/>/);
    assert.match(source('components/desk/TennieDeskSurface.tsx'), /<ReelDoor deskId="tennie" \/>/);
    const rooms = renderDesks();
    assert.equal((rooms.match(/Run the reel/g) ?? []).length, 1, 'foyer keeps only the launch plate reel');
  });

  it('keeps the about fold out of the ledger hiding rule so the reel stays reachable', () => {
    /* The desktop ledger layout once hid the whole fold — two of three reel
       doors were display:none on arrival. The inscription hides; the fold stays. */
    const css = source('components/desk/WorkingDesk.module.css');
    for (const rule of css.split('}')) {
      const [selector = '', body = ''] = rule.split('{');
      /* Only the fold itself matters — descendant rules (the summary marker)
         may hide their own parts. */
      const subject = selector.split(',').pop()!.trim();
      const hidesFold = /\.aboutHetty(\[[^\]]*\])?\s*$/.test(subject)
        && /display\s*:\s*none/.test(body);
      assert.ok(!hidesFold, `about fold must never be display:none: ${subject}`);
    }
    assert.match(css, /\.grid\[data-ledger="true"\] \.deskInscription \{ display: none; \}/);
  });

  it('portals the overlay to the body so house chrome can’t cover it', () => {
    const overlay = source('components/desk/FilmOverlay.tsx');
    assert.match(overlay, /createPortal/);
    assert.match(overlay, /document\.body/);
    /* the dialog exists only while mounted — no portal in the SSR markup */
    const html = renderDesks();
    assert.doesNotMatch(html, /filmOverlay/);
  });
});
