'use client';

import { useCallback, useEffect, useState } from 'react';
import type { CoingeckoProof } from '@/lib/coingecko/jesse-proof';
import { coingeckoProofReasonSentence } from '@/lib/coingecko/proof-reasons';
import { SOLANA_INSTRUMENTS } from '@/lib/solana/catalog';
import {
  COINGECKO_PROOF_ABOUT,
  COINGECKO_PROOF_TITLE,
  COINGECKO_TAPE_LABELS,
  coingeckoStaleLine,
  coingeckoVerdict,
} from '@/lib/desk/ui-copy';
import { EvidencePanel } from '../desk/EvidencePanel';
import { CoingeckoSpreadHistoryEvidence } from './CoingeckoSpreadHistoryEvidence';
import evidence from "../desk/EvidencePanel.module.css";

/**
 * CoinGecko independent check — the token-vs-RWA spread as a three-mark
 * tape instead of three stacked rows: RWA aggregate, token, and Solana
 * venue as dots on one proportional track, the verdict in one sentence,
 * and the pool depth that backs the venue leg. Evidence only; never
 * files paper; never labelled as Pyth. Attribution rides on the same
 * surface, per the CoinGecko terms.
 *
 * When a leg is missing the panel still shows the legs that arrived,
 * dimmed, above the reasons — a partial answer beats a blank one.
 */

function formatCompactUsd(raw: string | null): string | null {
  if (raw === null) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

/** Dot position with breathing room so edge marks keep their ring. */
function tapePosition(price: number, min: number, max: number): number {
  if (!(max > min)) return 50;
  return 4 + ((price - min) / (max - min)) * 92;
}

function TapeTrack({ prices }: { prices: { leg: 'rwa' | 'token' | 'venue'; price: number }[] }) {
  const values = prices.map(p => p.price);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const summary = prices.map(p => `${p.leg} ${p.price}`).join(', ');
  return (
    <div className={evidence.tapeTrack} role="img" aria-label={`Spread from ${min} to ${max}: ${summary}`}>
      {prices.map(p => (
        <span
          key={p.leg}
          className={evidence.tapeMark}
          data-leg={p.leg}
          style={{ left: `${tapePosition(p.price, min, max)}%` }}
          title={`${p.leg}: $${p.price}`}
        />
      ))}
    </div>
  );
}

export function CoingeckoProofEvidence({ instrumentId }: { instrumentId: string | null }) {
  const [proof, setProof] = useState<CoingeckoProof | null>(null);
  const [loading, setLoading] = useState(true);

  const selected = instrumentId
    ?? SOLANA_INSTRUMENTS.find(i => i.quoteSupported)?.id
    ?? null;

  const load = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/desk/jesse/coingecko-proof?instrumentId=${encodeURIComponent(id)}`, {
        cache: 'no-store',
      });
      const body = await res.json() as CoingeckoProof;
      setProof(body);
    } catch {
      setProof(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selected) void load(selected);
  }, [selected, load]);

  const status = proof === null
    ? loading ? 'loading' : 'empty'
    : proof.status === 'comparable' ? 'ready' : 'unavailable';

  const token = proof?.tokenPrice !== null && proof?.tokenPrice !== undefined ? Number(proof.tokenPrice) : NaN;
  const rwa = proof?.rwaTokenizedPrice !== null && proof?.rwaTokenizedPrice !== undefined ? Number(proof.rwaTokenizedPrice) : NaN;
  const venuePrice = proof?.venuePool ? Number(proof.venuePool.priceUsd) : NaN;
  const hasTape = Number.isFinite(token) && Number.isFinite(rwa) && Number.isFinite(venuePrice);
  const reserve = formatCompactUsd(proof?.venuePool?.reserveUsd ?? null);
  const volume = formatCompactUsd(proof?.venuePool?.volumeH24Usd ?? null);

  return (
    <EvidencePanel
      titleId="coingecko-proof-title"
      eyebrow="COINGECKO · TOKEN VS RWA"
      title={COINGECKO_PROOF_TITLE}
      status={status}
      about={
        <>
          <p>{COINGECKO_PROOF_ABOUT}</p>
          {proof?.disclaimer && <p>{proof.disclaimer}</p>}
        </>
      }
      body={
        proof && proof.status === 'comparable' && proof.venuePool && proof.referenceDifferenceBps !== null ? (
          <>
            {proof.stale && (
              <p className={evidence.tapeDepth} role="status">{coingeckoStaleLine(proof.observedAt)}</p>
            )}
            <TapeTrack prices={[
              { leg: 'rwa', price: rwa },
              { leg: 'token', price: token },
              { leg: 'venue', price: venuePrice },
            ]} />
            <p className={evidence.tapeVerdict}>{coingeckoVerdict(proof.referenceDifferenceBps)}</p>
            {(reserve || volume || proof.venuePool.txnsH24 !== null) && (
              <p className={evidence.tapeDepth}>
                {[reserve && `${reserve} in pool`, volume && `${volume} in 24h`, proof.venuePool.txnsH24 !== null && `${proof.venuePool.txnsH24.toLocaleString()} prints in 24h`].filter(Boolean).join(' · ')}
              </p>
            )}
            {/* Exact leg prices sit after the glance, not before it. */}
            <dl className={evidence.tapeCols}>
              <div className={evidence.tapeCol}>
                <dt>{COINGECKO_TAPE_LABELS.rwa}</dt>
                <dd>${proof.rwaTokenizedPrice}</dd>
              </div>
              <div className={evidence.tapeCol}>
                <dt>{COINGECKO_TAPE_LABELS.token}</dt>
                <dd>${proof.tokenPrice}<small>{proof.mintVerified ? 'Solana mint verified' : 'mint unverified'}</small></dd>
              </div>
              <div className={evidence.tapeCol}>
                <dt>{COINGECKO_TAPE_LABELS.venue}</dt>
                <dd>${proof.venuePool.priceUsd}<small>{proof.venuePool.dex}</small></dd>
              </div>
            </dl>
            <CoingeckoSpreadHistoryEvidence key={selected} instrumentId={selected} />
          </>
        ) : proof && proof.status === 'unavailable' ? (
          <>
            {hasTape && proof.venuePool ? (
              <div className={evidence.tapePartial}>
                <TapeTrack prices={[
                  { leg: 'rwa', price: rwa },
                  { leg: 'token', price: token },
                  { leg: 'venue', price: venuePrice },
                ]} />
              </div>
            ) : (
              <dl className={`${evidence.tapeCols} ${evidence.tapePartial}`}>
                {proof.rwaTokenizedPrice && (
                  <div className={evidence.tapeCol}>
                    <dt>{COINGECKO_TAPE_LABELS.rwa}</dt>
                    <dd>${proof.rwaTokenizedPrice}</dd>
                  </div>
                )}
                {proof.tokenPrice && (
                  <div className={evidence.tapeCol}>
                    <dt>{COINGECKO_TAPE_LABELS.token}</dt>
                    <dd>${proof.tokenPrice}</dd>
                  </div>
                )}
              </dl>
            )}
            <ul className={evidence.evidenceReasons}>
              {proof.reasonCodes.map(code => (
                <li key={code}>{coingeckoProofReasonSentence(code)}</li>
              ))}
            </ul>
            <CoingeckoSpreadHistoryEvidence key={selected} instrumentId={selected} />
          </>
        ) : undefined
      }
      meta={proof ? (
        <p className={evidence.evidenceMeta}>
          {proof.symbol && <>{proof.symbol} · observed {new Date(proof.observedAt).toLocaleString()} · </>}{proof.attribution}
        </p>
      ) : undefined}
    />
  );
}
