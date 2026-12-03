'use client';

import { useCallback, useEffect, useState } from 'react';
import type { LiveMandateState, StandingLiveResponse } from '@/lib/proof/standing-live-types';
import styles from '@/app/standing-instruction/StandingInstruction.module.css';

const REASONS = ['threshold', 'divergence', 'stale'] as const;

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : null;
}

function formatUnits(value: string | null | undefined, decimals = 18, precision = 6): string {
  if (!value) return 'unavailable';
  try {
    const negative = value.startsWith('-');
    const digits = (negative ? value.slice(1) : value).padStart(decimals + 1, '0');
    const whole = digits.slice(0, -decimals).replace(/^0+(?=\d)/, '') || '0';
    const fraction = digits.slice(-decimals).replace(/0+$/, '').slice(0, precision);
    return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
  } catch {
    return 'unavailable';
  }
}

function formatTime(value: unknown): string {
  const raw = asString(value);
  if (!raw || raw === '0') return 'never';
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds <= 0) return 'never';
  return new Date(seconds * 1000).toUTCString().replace('GMT', 'UTC');
}

function mandateStatus(mandate: LiveMandateState): { label: string; tone: 'good' | 'warn' | 'done' } {
  if (mandate.reactive.fired === null || mandate.reactive.armed === null || mandate.vault.revoked === null) {
    return { label: 'partially unavailable', tone: 'warn' };
  }
  if (mandate.vault.revoked === true) return { label: 'withdrawn / revoked', tone: 'done' };
  if (mandate.reactive.fired === true) {
    return mandate.vault.exitCount === '1'
      ? { label: 'fired exactly once', tone: 'done' }
      : { label: 'fired', tone: 'done' };
  }
  if (mandate.reactive.armed === true) return { label: 'armed', tone: 'good' };
  return { label: 'disarmed', tone: 'done' };
}

function FeedAge({ mandate, generatedAt }: { mandate: LiveMandateState; generatedAt: number }) {
  const raw = asString(mandate.reactive.lastVenueArrival);
  if (!raw || raw === '0') return <>never observed</>;
  const age = Math.max(0, generatedAt - Number(raw));
  if (!Number.isFinite(age)) return <>unavailable</>;
  const minutes = Math.floor(age / 60);
  if (minutes < 1) return <>{Math.floor(age)}s since last venue arrival</>;
  if (minutes < 90) return <>{minutes}m since last venue arrival</>;
  const hours = Math.floor(minutes / 60);
  if (hours < 36) return <>{hours}h since last venue arrival</>;
  return <>{Math.floor(hours / 24)}d since last venue arrival</>;
}

function MandateCard({ mandate, generatedAt }: { mandate: LiveMandateState; generatedAt: number }) {
  const status = mandateStatus(mandate);
  const reasonIndex = Number(asString(mandate.reactive.lastReason) ?? '0');
  const reason = REASONS[reasonIndex] ?? 'unknown';
  const errorCount = mandate.errors.length;

  return (
    <article className={styles.liveMandate}>
      <header>
        <div>
          <p>{mandate.id === 'threshold' ? 'Threshold path' : 'Staleness path'}</p>
          <h3>{mandate.title}</h3>
        </div>
        <span className={`${styles.liveStatus} ${styles[status.tone]}`}>{status.label}</span>
      </header>

      <dl>
        <div>
          <dt>Signed cap</dt>
          <dd>{formatUnits(asString(mandate.reactive.maxExitAmount))} mock tokens</dd>
        </div>
        <div>
          <dt>Floor</dt>
          <dd>{formatUnits(asString(mandate.reactive.floorPrice))}</dd>
        </div>
        <div>
          <dt>Last venue / feed</dt>
          <dd>{formatUnits(asString(mandate.reactive.lastVenuePrice))} / {formatUnits(asString(mandate.reactive.lastFeedPrice))}</dd>
        </div>
        <div>
          <dt>Last decision reason</dt>
          <dd>{mandate.reactive.fired === true ? reason : 'none yet'}</dd>
        </div>
        <div>
          <dt>Vault exits</dt>
          <dd>{asString(mandate.vault.exitCount) ?? 'unavailable'}</dd>
        </div>
        <div>
          <dt>Vault token balance</dt>
          <dd>{formatUnits(asString(mandate.vault.vaultTokenBalance))}</dd>
        </div>
        <div>
          <dt>Latest heartbeat staleness</dt>
          <dd>{asString(mandate.reactive.observedStaleness) ?? 'unavailable'}s</dd>
        </div>
        <div>
          <dt>Expiry</dt>
          <dd>{formatTime(mandate.vault.expiry)}</dd>
        </div>
      </dl>

      <div className={styles.reserveGrid} aria-label="Callback reserve state">
        <span>
          Reactive reserve / debt: {formatUnits(mandate.economics.reactiveReserveWei)} / {formatUnits(mandate.economics.reactiveDebtWei)} lREACT
        </span>
        <span>
          Vault reserve / debt: {formatUnits(mandate.economics.vaultReserveWei)} / {formatUnits(mandate.economics.vaultDebtWei)} ETH
        </span>
      </div>

      <div className={styles.liveFoot}>
        <span><FeedAge mandate={mandate} generatedAt={generatedAt} /></span>
        <span>{errorCount ? `${errorCount} read${errorCount === 1 ? '' : 's'} unavailable` : 'all reads available'}</span>
      </div>
    </article>
  );
}

export function StandingLivePanel() {
  const [data, setData] = useState<StandingLiveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/standing-instruction/state', { cache: 'no-store' });
      if (!response.ok) throw new Error('unavailable');
      const body = await response.json() as StandingLiveResponse;
      setData(body);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const started = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(started);
  }, [load]);

  const generated = data ? new Date(data.generatedAt * 1000).toUTCString().replace('GMT', 'UTC') : null;

  return (
    <div className={styles.livePanel} aria-live="polite">
      <div className={styles.liveTopline}>
        <div>
          <span className={data?.networks.baseSepolia.reachable ? styles.networkGood : styles.networkBad}>
            Base Sepolia {data ? (data.networks.baseSepolia.reachable ? 'reachable' : 'unreachable') : 'checking'}
          </span>
          <span className={data?.networks.lasna.reachable ? styles.networkGood : styles.networkBad}>
            Lasna {data ? (data.networks.lasna.reachable ? 'reachable' : 'unreachable') : 'checking'}
          </span>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? 'Reading…' : 'Refresh read-only state'}
        </button>
      </div>

      {failed ? (
        <div className={styles.liveUnavailable}>
          Live testnet reads are unavailable right now. The static transaction evidence below remains the
          authoritative record for the measured run.
        </div>
      ) : data ? (
        <>
          <div className={styles.liveGrid}>
            {data.mandates.map(mandate => (
              <MandateCard key={mandate.id} mandate={mandate} generatedAt={data.generatedAt} />
            ))}
          </div>
          <p className={styles.liveTimestamp}>
            Read through the app server at {generated}. No wallet connected; no transaction can be sent from this panel.
            Latest heartbeat staleness is the current measurement, not necessarily the trigger-time value. Positive
            callback debt means future callbacks pause until reserves are replenished; it does not alter the completed
            transaction evidence below.
          </p>
        </>
      ) : (
        <div className={styles.liveUnavailable}>Reading current contract state…</div>
      )}
    </div>
  );
}
