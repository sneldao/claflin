'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { JessePaperRecord } from '@/lib/solana/paper';
import {
  receiptAttestationInputFromPaper,
  receiptAttestationNetworkLabel,
  type PreparedReceiptAttestation,
  type SubmittedReceiptAttestation,
} from '@/lib/solana/receipt-attestation-shared';
import {
  base64ToBytes,
  bytesToBase64,
  createBrowserSolanaWallet,
  type SolanaWalletPort,
} from '@/lib/solana/wallet';
import styles from './WorkingDesk.module.css';

type Phase = 'idle' | 'connecting' | 'preparing' | 'signing' | 'submitting' | 'confirmed' | 'failed';

interface StoredAttestation extends SubmittedReceiptAttestation {
  revocation?: {
    signature: string;
    explorerUrl: string;
  };
}

function storageKey(recordId: string): string {
  return `claflin.receipt-attestation.v1.jesse.${recordId}`;
}

function loadStored(recordId: string): StoredAttestation | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey(recordId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAttestation>;
    if (
      typeof parsed.signature === 'string'
      && typeof parsed.receiptPda === 'string'
      && typeof parsed.receiptHash === 'string'
      && typeof parsed.explorerUrl === 'string'
      && typeof parsed.accountExplorerUrl === 'string'
    ) {
      return parsed as StoredAttestation;
    }
  } catch { /* absent or malformed evidence is simply not presented */ }
  return null;
}

export function JesseReceiptAttestation({ record }: { record: JessePaperRecord }) {
  const wallet = useMemo<SolanaWalletPort | null>(
    () => (typeof window !== 'undefined' ? createBrowserSolanaWallet() : null),
    [],
  );
  const [account, setAccount] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [note, setNote] = useState<string | null>(null);
  const [stored, setStored] = useState<StoredAttestation | null>(null);
  const networkLabel = receiptAttestationNetworkLabel();

  useEffect(() => {
    setStored(loadStored(record.id));
  }, [record.id]);

  useEffect(() => {
    if (!wallet) return;
    return wallet.subscribe(() => {
      setAccount(wallet.getAccount()?.address ?? null);
    });
  }, [wallet]);

  const runAction = useCallback(async (action: 'file' | 'revoke') => {
    if (!wallet) return null;
    let address = wallet.getAccount()?.address ?? null;
    if (!address) {
      setPhase('connecting');
      await wallet.connect();
      address = wallet.getAccount()?.address ?? null;
      setAccount(address);
    }
    if (!address) throw new Error('Connect a Solana wallet before signing the attestation.');

    const input = receiptAttestationInputFromPaper(record);
    setPhase('preparing');
    const prepareResponse = await fetch('/api/desk/jesse/receipt-attestation/prepare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input, wallet: address, action }),
    });
    const prepared = await prepareResponse.json() as PreparedReceiptAttestation & { message?: string };
    if (!prepareResponse.ok) throw new Error(prepared.message ?? `Could not prepare the ${networkLabel} attestation.`);

    setPhase('signing');
    const signed = await wallet.signTransaction(base64ToBytes(prepared.transactionBase64));

    setPhase('submitting');
    const submitResponse = await fetch('/api/desk/jesse/receipt-attestation/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input, wallet: address, action, signedTransactionBase64: bytesToBase64(signed) }),
    });
    const submitted = await submitResponse.json() as SubmittedReceiptAttestation & { message?: string };
    if (!submitResponse.ok) throw new Error(submitted.message ?? `Could not submit the ${networkLabel} attestation.`);
    return submitted;
  }, [wallet, record, networkLabel]);

  const attest = useCallback(async () => {
    if (!wallet || stored) return;
    setNote(null);
    try {
      const submitted = await runAction('file');
      if (!submitted) return;
      window.localStorage.setItem(storageKey(record.id), JSON.stringify(submitted));
      setStored(submitted);
      setPhase('confirmed');
      setNote(`Receipt hash filed on Solana ${networkLabel}. No trade was executed.`);
    } catch (error) {
      setPhase('failed');
      setNote(error instanceof Error ? error.message : 'Receipt attestation failed.');
    }
  }, [wallet, stored, record, runAction]);

  const revoke = useCallback(async () => {
    if (!wallet || !stored || stored.revocation) return;
    setNote(null);
    try {
      const submitted = await runAction('revoke');
      if (!submitted) return;
      const next: StoredAttestation = {
        ...stored,
        revocation: { signature: submitted.signature, explorerUrl: submitted.explorerUrl },
      };
      window.localStorage.setItem(storageKey(record.id), JSON.stringify(next));
      setStored(next);
      setPhase('confirmed');
      setNote(`Attestation struck on Solana ${networkLabel}. The filing and the strike both stay visible on-chain.`);
    } catch (error) {
      setPhase('failed');
      setNote(error instanceof Error ? error.message : 'Attestation revocation failed.');
    }
  }, [wallet, stored, record, runAction]);

  const busy = phase === 'connecting' || phase === 'preparing' || phase === 'signing' || phase === 'submitting';

  return (
    <section className={styles.liveBox} data-source="jesse-receipt-attestation" aria-labelledby="jesse-attestation-title">
      <p className={styles.eyebrow}>{networkLabel.toUpperCase()} · RUST PROGRAM · RECEIPT HASH</p>
      <h2 id="jesse-attestation-title">Keep a verifiable copy.</h2>
      <p className={styles.liveMeta}>
        Optional: sign one small Solana {networkLabel} transaction that files this paper receipt&apos;s hash,
        instrument, venue and quote id in Claflin&apos;s Rust receipt program. It is evidence of review,
        not order routing; no funds move and no trade executes on {networkLabel}.
      </p>
      {!stored && (
        <div className={styles.slipActions}>
          <button type="button" className={styles.primary} disabled={busy} onClick={() => { void attest(); }}>
            {phase === 'connecting' ? 'Connecting…'
              : phase === 'preparing' ? 'Preparing…'
                : phase === 'signing' ? 'Sign in wallet…'
                  : phase === 'submitting' ? 'Filing…'
                    : account ? `Sign ${networkLabel} attestation` : `Connect & sign ${networkLabel} attestation`}
          </button>
        </div>
      )}
      {stored && (
        <>
          <p className={styles.liveMeta} role="status">
            {stored.revocation ? `Struck on ${networkLabel}` : `Attested on ${networkLabel}`} · hash <code>{stored.receiptHash.slice(0, 12)}…</code>
            {' · '}
            <a href={stored.explorerUrl} target="_blank" rel="noreferrer">filing ↗</a>
            {stored.revocation && (
              <>
                {' · '}
                <a href={stored.revocation.explorerUrl} target="_blank" rel="noreferrer">strike ↗</a>
              </>
            )}
            {' · '}
            <a href={stored.accountExplorerUrl} target="_blank" rel="noreferrer">receipt account ↗</a>
          </p>
          {!stored.revocation && (
            <>
              <p className={styles.liveMeta}>
                Filed in error or superseded? Striking writes a tombstone timestamp into the same receipt
                account. The original filing and the strike both stay visible on-chain, and this exact
                receipt can never be re-filed.
              </p>
              <div className={styles.slipActions}>
                <button type="button" className={styles.secondary} disabled={busy} onClick={() => { void revoke(); }}>
                  {busy ? 'Striking…' : 'Strike this copy'}
                </button>
              </div>
            </>
          )}
        </>
      )}
      {note && <p className={styles.notice} role="status">{note}</p>}
    </section>
  );
}
