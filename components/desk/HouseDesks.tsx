'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import type { HouseDesk, HouseDeskId } from '@/lib/house';
import { BROKER_VOICE } from '@/lib/desk/broker-voice';
import { DESK_FILMS } from '@/lib/desk-films';
import { LAUNCH_DESK_EXPLAINER } from '@/lib/desk/ui-copy';
import { launchDeskSeen, markLaunchDeskSeen } from '@/lib/desk/launch-explainer';
import { NameplateNote } from './NameplateNote';
import { FilmOverlay } from './FilmOverlay';
import foyerStyles from './HouseFoyer.module.css';

/**
 * The launch plate — the room that makes instruments. The turret above is
 * already the meet-the-brokers moment, so no broker cards stand beside
 * it; and the first time a caller reaches for it, the explainer stands
 * open to its left before the door does. Entry marks the gate seen —
 * peeking does not.
 */
function LaunchPlate({ desk, index, deskHref, onOpen }: {
  desk: HouseDesk;
  index: number;
  deskHref: (id: HouseDeskId) => string;
  onOpen: (id: HouseDeskId) => (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const voice = BROKER_VOICE[desk.id];
  const film = DESK_FILMS[desk.id];
  const [watching, setWatching] = useState(false);
  const explainerId = `launch-explainer-${desk.id}`;
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const explainerRef = useRef<HTMLElement>(null);
  const ctaButtonRef = useRef<HTMLButtonElement>(null);
  const ctaLinkRef = useRef<HTMLAnchorElement>(null);

  /* The seen flag lives in storage — mounted state only, so SSR and first
     paint always draw the un-seen plate (no hydration split). */
  /* eslint-disable react-hooks/set-state-in-effect -- syncing the localStorage
     gate record into state on mount, same as use-signal-caption. */
  useEffect(() => {
    setSeen(launchDeskSeen());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!open) return;
    explainerRef.current?.querySelector('h3')?.setAttribute('tabindex', '-1');
    (explainerRef.current?.querySelector('h3') as HTMLElement | null)?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        (ctaButtonRef.current ?? ctaLinkRef.current)?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const enter = onOpen(desk.id);
  const onEnter = (event: MouseEvent<HTMLAnchorElement>) => {
    markLaunchDeskSeen();
    enter(event);
  };

  return (
    <div className={foyerStyles.launchRow} style={{ '--i': index } as CSSProperties}>
      {open && (
        <aside ref={explainerRef} id={explainerId} className={foyerStyles.launchExplainer} aria-label="About the launch desk">
          <p className={foyerStyles.deskMeta}>{LAUNCH_DESK_EXPLAINER.kicker}</p>
          <h3 className={foyerStyles.launchExplainerTitle}>{LAUNCH_DESK_EXPLAINER.title}</h3>
          <p className={foyerStyles.launchExplainerBody}>{LAUNCH_DESK_EXPLAINER.body}</p>
          <p className={foyerStyles.launchExplainerRedirect}>{LAUNCH_DESK_EXPLAINER.redirect}</p>
          <div className={foyerStyles.launchExplainerActions}>
            <a className={foyerStyles.deskOpen} href={deskHref(desk.id)} onClick={onEnter}>
              {LAUNCH_DESK_EXPLAINER.enter}
            </a>
            <button
              type="button"
              className={foyerStyles.launchExplainerDismiss}
              onClick={() => { setOpen(false); (ctaButtonRef.current ?? ctaLinkRef.current)?.focus(); }}
            >
              {LAUNCH_DESK_EXPLAINER.dismiss}
            </button>
          </div>
        </aside>
      )}
      <article className={foyerStyles.launchPlate}>
        <p className={foyerStyles.deskMeta}>{LAUNCH_DESK_EXPLAINER.kicker} · {voice?.rail ?? desk.market}</p>
        <div className={foyerStyles.launchPlateBody}>
          <h3 className={foyerStyles.deskName}>{desk.shortName}</h3>
          <div className={foyerStyles.launchPlateCopy}>
            {voice && <p className={foyerStyles.deskLens}>{voice.lens}</p>}
            <p className={foyerStyles.launchPlateNote}>
              Not another line on the same book — the tape desks trade what exists; this desk launches what does not yet.
            </p>
            <NameplateNote deskId={desk.id} namedFor={voice?.namedFor ?? desk.name} tone="dark" />
            <button
              type="button"
              className={foyerStyles.launchPlateAsk}
              aria-expanded={open}
              aria-controls={explainerId}
              onClick={() => setOpen(v => !v)}
            >
              {LAUNCH_DESK_EXPLAINER.ask}
            </button>
            {film && (
              <button
                type="button"
                className={foyerStyles.launchPlateReel}
                onClick={() => setWatching(true)}
              >
                <span className={foyerStyles.launchPlateReelLabel}>The reel · {film.length}</span>
                <span className={foyerStyles.launchPlateReelRun}>Run the reel</span>
              </button>
            )}
          </div>
          {seen ? (
            <a ref={ctaLinkRef} className={foyerStyles.deskOpen} href={deskHref(desk.id)} onClick={enter}>
              Bring {desk.shortName} a launch
            </a>
          ) : (
            <button
              ref={ctaButtonRef}
              type="button"
              className={foyerStyles.deskOpen}
              aria-expanded={open}
              aria-controls={explainerId}
              onClick={() => setOpen(v => !v)}
            >
              Bring {desk.shortName} a launch
            </button>
          )}
        </div>
        <ol className={foyerStyles.launchPlateMoves}>
          {LAUNCH_DESK_EXPLAINER.moves.map(move => <li key={move}>{move}</li>)}
        </ol>
      </article>
      {watching && film && <FilmOverlay film={film} onClose={() => setWatching(false)} />}
    </div>
  );
}

/**
 * The launch desk — the turret above is already the meet-the-brokers
 * moment (one line per broker, lamps lit). This section keeps only what
 * the turret is not: the desk that makes instruments instead of trading
 * them. Tape desks are deliberately absent here.
 */
export function HouseDesks({ desks, deskHref, onOpen }: {
  desks: readonly HouseDesk[];
  deskHref: (id: HouseDeskId) => string;
  onOpen: (id: HouseDeskId) => (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const launch = desks.filter(desk => desk.kind === 'launch');
  const sectionRef = useRef<HTMLElement>(null);

  /* The cards are dealt, not rendered: armed hidden before paint, then
     each settles onto the table in turn as the section enters view. No-JS
     and reduced motion get the cards plainly. */
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver === 'undefined') {
      section.setAttribute('data-dealt', '');
      return;
    }
    section.setAttribute('data-deal', '');
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        section.setAttribute('data-dealt', '');
        io.disconnect();
      }
    }, { threshold: 0.12 });
    io.observe(section);
    return () => io.disconnect();
  }, []);

  if (launch.length === 0) return null;
  return (
    <section ref={sectionRef} className={foyerStyles.desks} id="house-desks" aria-labelledby="house-desks-title">
      <div className={foyerStyles.sectionIntro}>
        <p className={foyerStyles.kicker}>THE LAUNCH DESK</p>
        <h2 id="house-desks-title">The desk that makes instruments.</h2>
      </div>
      {launch.map((desk, index) => (
        <LaunchPlate key={desk.id} desk={desk} index={index} deskHref={deskHref} onOpen={onOpen} />
      ))}
    </section>
  );
}
