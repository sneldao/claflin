'use client';

import { useEffect, useState } from 'react';
import type { CoingeckoSpreadHistory, CoingeckoSpreadPoint } from '@/lib/coingecko/jesse-spread-history';
import { coingeckoProofReasonSentence } from '@/lib/coingecko/proof-reasons';
import { coingeckoStaleLine } from '@/lib/desk/ui-copy';
import evidence from '../desk/EvidencePanel.module.css';

type SpreadKey = 'tokenRwaBps' | 'venueRwaBps';

const CHART_WIDTH = 280;
const CHART_HEIGHT = 72;
const CHART_PAD = 7;

function finiteBps(raw: string | null): number | null {
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function signedBps(n: number): string {
  return `${n > 0 ? '+' : ''}${n.toFixed(1)}`;
}

function seriesSummary(points: CoingeckoSpreadPoint[], key: SpreadKey) {
  const values = points
    .map(point => ({ at: point.at, value: finiteBps(point[key]) }))
    .filter((point): point is { at: number; value: number } => point.value !== null)
    .sort((a, b) => a.at - b.at);
  if (values.length === 0) return null;
  const nums = values.map(point => point.value);
  return {
    count: values.length,
    latest: values[values.length - 1].value,
    latestAt: values[values.length - 1].at,
    min: Math.min(...nums),
    max: Math.max(...nums),
  };
}

function chartGeometry(points: CoingeckoSpreadPoint[]) {
  const values = points.flatMap(point => [finiteBps(point.tokenRwaBps), finiteBps(point.venueRwaBps)])
    .filter((value): value is number => value !== null);
  if (values.length === 0) return null;
  let min = Math.min(0, ...values);
  let max = Math.max(0, ...values);
  const span = max - min;
  const pad = Math.max(1, span * 0.08);
  min -= pad;
  max += pad;
  const times = points.map(point => point.at);
  const minAt = Math.min(...times);
  const maxAt = Math.max(...times);
  const x = (at: number) => {
    if (!(maxAt > minAt)) return CHART_WIDTH / 2;
    return CHART_PAD + ((at - minAt) / (maxAt - minAt)) * (CHART_WIDTH - CHART_PAD * 2);
  };
  const y = (value: number) => (
    CHART_HEIGHT - CHART_PAD - ((value - min) / (max - min)) * (CHART_HEIGHT - CHART_PAD * 2)
  );
  return { min, max, x, y };
}

function lineSegments(
  points: CoingeckoSpreadPoint[],
  key: SpreadKey,
  geometry: NonNullable<ReturnType<typeof chartGeometry>>,
  intervalMinutes: number,
): string[] {
  const segments: string[] = [];
  const maxGapMs = intervalMinutes * 60_000 * 1.5;
  let current: string[] = [];
  let lastPlottedAt: number | null = null;
  const closeSegment = () => {
    if (current.length > 1) segments.push(current.join(' '));
    current = [];
  };
  for (const point of [...points].sort((a, b) => a.at - b.at)) {
    const value = finiteBps(point[key]);
    if (value === null) {
      closeSegment();
      lastPlottedAt = null;
      continue;
    }
    if (lastPlottedAt !== null && point.at - lastPlottedAt > maxGapMs) closeSegment();
    current.push(`${geometry.x(point.at).toFixed(1)},${geometry.y(value).toFixed(1)}`);
    lastPlottedAt = point.at;
  }
  closeSegment();
  return segments;
}

function SpreadHistoryChart({ points, intervalMinutes }: { points: CoingeckoSpreadPoint[]; intervalMinutes: number }) {
  const geometry = chartGeometry(points);
  if (!geometry || points.length < 2) return null;
  const venueSegments = lineSegments(points, 'venueRwaBps', geometry, intervalMinutes);
  const tokenSegments = lineSegments(points, 'tokenRwaBps', geometry, intervalMinutes);
  if (venueSegments.length === 0 && tokenSegments.length === 0) return null;
  const zeroY = geometry.y(0);
  return (
    <svg
      className={evidence.spreadChart}
      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      role="img"
      aria-label="24-hour basis-point path for token versus RWA and Solana venue versus RWA"
    >
      {zeroY >= 0 && zeroY <= CHART_HEIGHT && (
        <line className={evidence.spreadZero} x1={CHART_PAD} x2={CHART_WIDTH - CHART_PAD} y1={zeroY} y2={zeroY} />
      )}
      {tokenSegments.map((segment, index) => (
        <polyline key={`token-${index}`} className={evidence.spreadTokenLine} points={segment} />
      ))}
      {venueSegments.map((segment, index) => (
        <polyline key={`venue-${index}`} className={evidence.spreadVenueLine} points={segment} />
      ))}
      {points.map((point, index) => {
        const tokenValue = finiteBps(point.tokenRwaBps);
        return tokenValue === null ? null : (
          <circle key={`token-${point.at}-${index}`} className={evidence.spreadTokenPoint} cx={geometry.x(point.at)} cy={geometry.y(tokenValue)} r="1.4" />
        );
      })}
      {points.map((point, index) => {
        const venueValue = finiteBps(point.venueRwaBps);
        return venueValue === null ? null : (
          <circle key={`venue-${point.at}-${index}`} className={evidence.spreadVenuePoint} cx={geometry.x(point.at)} cy={geometry.y(venueValue)} r="1.7" />
        );
      })}
    </svg>
  );
}

function ageWords(observedAt: number, at: number): string {
  const mins = Math.max(0, Math.round((observedAt - at) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

function summaryLine(label: string, summary: ReturnType<typeof seriesSummary>, observedAt: number): string | null {
  if (!summary) return null;
  return `${label}: latest ${signedBps(summary.latest)} bps (${ageWords(observedAt, summary.latestAt)}) · 24h range ${signedBps(summary.min)} to ${signedBps(summary.max)}`;
}

/**
 * Historical spread subsection inside the independent-check panel. The chart
 * is deliberately small: judges should see persistence, sign changes, and
 * gaps at a glance, then inspect exact current values in the tape above.
 */
export function CoingeckoSpreadHistoryEvidence({ instrumentId }: { instrumentId: string | null }) {
  const [history, setHistory] = useState<CoingeckoSpreadHistory | null>(null);
  const [receivedAt, setReceivedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!instrumentId) return;
    let cancelled = false;
    void fetch(`/api/desk/jesse/coingecko-spread-history?instrumentId=${encodeURIComponent(instrumentId)}`, { cache: 'no-store' })
      .then(res => res.json() as Promise<CoingeckoSpreadHistory>)
      .then(body => {
        if (!cancelled) {
          setHistory(body);
          setReceivedAt(Date.now());
        }
      })
      .catch(() => { if (!cancelled) setHistory(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [instrumentId]);

  if (!instrumentId) return null;

  if (loading && history === null) {
    return (
      <section className={evidence.spreadHistory} aria-label="24-hour spread history">
        <h3>24h spread path</h3>
        <p className={evidence.spreadSummary}>Reading the spread path…</p>
      </section>
    );
  }

  if (history === null) {
    return (
      <section className={evidence.spreadHistory} aria-label="24-hour spread history">
        <h3>24h spread path</h3>
        <p className={evidence.spreadSummary}>The spread history could not be read.</p>
      </section>
    );
  }

  const token = seriesSummary(history.points, 'tokenRwaBps');
  const venue = seriesSummary(history.points, 'venueRwaBps');
  const ageBase = Math.max(history.observedAt, receivedAt ?? history.observedAt);
  const lines = [
    summaryLine('Venue vs RWA', venue, ageBase),
    summaryLine('Token vs RWA', token, ageBase),
  ].filter(Boolean);
  const hasPath = history.points.length > 0 && (token !== null || venue !== null);

  return (
    <section className={evidence.spreadHistory} aria-label="24-hour spread history">
      <h3>24h spread path</h3>
      {history.stale && <p className={evidence.spreadSummary} role="status">{coingeckoStaleLine(history.observedAt)}</p>}
      {hasPath ? (
        <>
          <SpreadHistoryChart points={history.points} intervalMinutes={history.intervalMinutes} />
          <p className={evidence.spreadLegend} aria-hidden="true">
            <span data-series="venue">Venue vs RWA</span>
            <span data-series="token">Token vs RWA</span>
          </p>
          {lines.map(line => <p key={line} className={evidence.spreadSummary}>{line}</p>)}
          <p className={evidence.spreadSummary}>
            {history.completeCount} complete 15-minute readings · {history.venueSpreadCount} venue comparisons · {history.tokenSpreadCount} token comparisons
          </p>
          <p className={evidence.spreadSummary}>Venue marks appear only where the pool printed a candle; gaps are missing evidence, not zero spread.</p>
          {history.status === 'partial' && (
            <p className={evidence.spreadSummary}>Partial path — missing legs stay blank rather than being carried forward.</p>
          )}
        </>
      ) : (
        <ul className={evidence.evidenceReasons}>
          {history.reasonCodes.map(code => (
            <li key={code}>{coingeckoProofReasonSentence(code)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
