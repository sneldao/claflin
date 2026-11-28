'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { NightDeskStage, NightDeskView } from '@/lib/night-desk-fixtures';
import type { NightDeskAnchors, NightDeskLayout, NightDeskSceneController } from '@/lib/night-desk-scene';
import styles from './NightDesk.module.css';

/**
 * Room scene host — CSS fallback covers first paint; WebGL boots eagerly
 * when Room is active. Reduced-motion keeps the fallback only (no WebGL).
 */
export function NightDeskScene({
  view,
  stage,
  layout = 'room',
  still = false,
  tape,
  tapeAt = null,
  filedAt = null,
  onAnchors,
  onController,
}: {
  view: NightDeskView;
  stage: NightDeskStage;
  layout?: NightDeskLayout;
  /** Render the authored CSS room without resolving or mounting WebGL. */
  still?: boolean;
  /** Reference-tape freshness — the lamp warms while fresh. */
  tape?: 'fresh' | 'stale';
  /** Reading timestamp — a new value re-prints the lamp's fresh glow. */
  tapeAt?: number | null;
  /** A record's filing time — the printer holds the chit it just wrote. */
  filedAt?: number | null;
  onAnchors?: (anchors: NightDeskAnchors) => void;
  /** Hands the live controller to the provider so scroll can drive the walk
      without React state churn. `null` on unmount. */
  onController?: (controller: NightDeskSceneController | null) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<NightDeskSceneController | null>(null);
  const viewRef = useRef(view);
  const stageRef = useRef(stage);
  const layoutRef = useRef(layout);
  const anchorsRef = useRef(onAnchors);
  const onControllerRef = useRef(onController);
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);

  useEffect(() => {
    viewRef.current = view;
    stageRef.current = stage;
    layoutRef.current = layout;
    anchorsRef.current = onAnchors;
    onControllerRef.current = onController;
  });

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas || still || reducedMotion !== false) {
      controllerRef.current?.dispose();
      controllerRef.current = null;
      setReady(false);
      return;
    }
    let cancelled = false;
    let controller: NightDeskSceneController | null = null;
    setUnavailable(false);
    import('@/lib/night-desk-scene')
      .then(module => {
        if (cancelled) return;
        controller = module.createNightDeskScene(
          canvas,
          host,
          viewRef.current,
          () => { if (!cancelled) setReady(true); },
          () => { if (!cancelled) setUnavailable(true); },
          anchors => anchorsRef.current?.(anchors),
          layoutRef.current,
        );
        controllerRef.current = controller;
        onControllerRef.current?.(controller);
        controller.setView(viewRef.current);
        controller.setStage(stageRef.current);
        controller.setLayout(layoutRef.current);
      })
      .catch(() => { if (!cancelled) setUnavailable(true); });
    return () => {
      cancelled = true;
      controllerRef.current = null;
      onControllerRef.current?.(null);
      controller?.dispose();
      setReady(false);
    };
  }, [reducedMotion, still]);

  useEffect(() => {
    controllerRef.current?.setView(view);
  }, [view]);

  useEffect(() => {
    controllerRef.current?.setStage(stage);
  }, [stage]);

  useEffect(() => {
    controllerRef.current?.setLayout(layout);
  }, [layout]);

  return (
    <div
      ref={hostRef}
      className={styles.sceneHost}
      data-scene={ready && !unavailable && !still && reducedMotion === false ? 'live' : 'static'}
      data-motion={still ? 'still' : reducedMotion === null ? 'pending' : reducedMotion ? 'reduce' : 'full'}
      data-layout={layout}
      data-tape={tape}
    >
      {/* Fresh-reading glow: remounts per reading so the lamp is seen to warm.
          Decorative — paint only, above canvas and fallback alike. */}
      {tape === 'fresh' && tapeAt !== null && (
        <span key={tapeAt} className={styles.tapeGlow} aria-hidden="true" />
      )}
      {/* The filed chit: the fallback room's answer to the live scene's
          'filed' stage — the slip glides to the ledger and rests there while
          the receipt is on screen. Only painted when the 3D slip isn't
          running, so the two never double up. */}
      {filedAt !== null && (still || reducedMotion !== false) && (
        <span key={filedAt} className={styles.printLine} aria-hidden="true" />
      )}
      <div className={styles.fallbackRoom} aria-hidden="true">
        {layout === 'foyer' && (
          <Image
            className={styles.fallbackReceiver}
            src="/desk-receiver.webp"
            alt=""
            width={960}
            height={540}
            sizes="(max-width: 760px) 80vw, 44vw"
            priority
          />
        )}
        <div className={styles.fallbackWindow}><i /><i /><i /><i /><i /><i /></div>
        <div className={styles.fallbackCity}><i /><i /><i /><i /><i /><i /><i /><i /></div>
        <div className={styles.fallbackDesk}>
          <i className={styles.fallbackLamp} />
          <i className={styles.fallbackInstrument} />
          <i className={styles.fallbackLedger} />
          <i className={styles.fallbackPhone} />
          <i className={styles.fallbackBlotter} />
        </div>
      </div>
      {!still && reducedMotion === false && <canvas ref={canvasRef} className={styles.sceneCanvas} aria-hidden="true" />}
    </div>
  );
}
