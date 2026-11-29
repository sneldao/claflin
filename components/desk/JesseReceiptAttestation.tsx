'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { JessePaperRecord } from '@/lib/solana/paper';
import {
  receiptAttestationInputFromPaper,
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

function storageKey(recordId: string): string {
  return `claflin.receipt-attestation.v1.jesse.${recordId}`;
}

function loadStored(recordId: string): SubmittedReceiptAttestation | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey(recordId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SubmittedReceiptAttestation>;
    if (
      typeof parsed.signature === 'string'
      && typeof parsed.receiptPda === 'string'
      && typeof parsed.receiptHash === 'string'
      && typeof parsed.explorerUrl === 'string'
      && typeof parsed.accountExplorerUrl === 'string'
    ) {
      return parsed as SubmittedReceiptAttestation;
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
  const [stored, setStored] = useState<SubmittedReceiptAttestation | null>(null);

  useEffect(() => {
    setStored(loadStored(record.id));
  }, [record.id]);

  useEffect(() => {
    if (!wallet) return;
    return wallet.subscribe(() => {
      setAccount(wallet.getAccount()?.address ?? null);
    });
  }, [wallet]);

  const attest = useCallback(async () => {
    if (!wallet || stored) return;
    setNote(null);
    try {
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
        body: JSON.stringify({ input, wallet: address }),
      });
      const prepared = await prepareResponse.json() as PreparedReceiptAttestation & { message?: string };
      if (!prepareResponse.ok) throw new Error(prepared.message ?? 'Could not prepare the devnet attestation.');

      setPhase('signing');
      const signed = await wallet.signTransaction(base64ToBytes(prepared.transactionBase64));

      setPhase('submitting');
      const submitResponse = await fetch('/api/desk/jesse/receipt-attestation/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input, wallet: address, signedTransactionBase64: bytesToBase64(signed) }),
      });
      const submitted = await submitResponse.json() as SubmittedReceiptAttestation & { message?: string };
      if (!submitResponse.ok) throw new Error(submitted.message ?? 'Could not submit the devnet attestation.');
      window.localStorage.setItem(storageKey(record.id), JSON.stringify(submitted));
      setStored(submitted);
      setPhase('confirmed');
      setNote('Receipt hash filed on Solana devnet. No trade was executed.');
    } catch (error) {
      setPhase('failed');
      setNote(error instanceof Error ? error.message : 'Receipt attestation failed.');
    }
  }, [wallet, stored, record]);

  const busy = phase === 'connecting' || phase === 'preparing' || phase === 'signing' || phase === 'submitting';

  return (
    <section className={styles.liveBox} data-source="jesse-receipt-attestation" aria-labelledby="jesse-attestation-title">
      <p className={styles.eyebrow}>DEVNET · RUST PROGRAM · RECEIPT HASH</p>
      <h2 id="jesse-attestation-title">Keep a verifiable copy.</h2>
      <p className={styles.liveMeta}>
        Optional: sign one small Solana devnet transaction that files this paper receipt&apos;s hash,
        instrument, venue and quote id in Claflin&apos;s Rust receipt program. It is evidence of review,
        not order routing; no funds move and no trade executes on devnet.
      </p>
      {!stored && (
        <div className={styles.slipActions}>
          <button type="button" className={styles.primary} disabled={busy} onClick={() => { void attest(); }}>
            {phase === 'connecting' ? 'Connecting…'
              : phase === 'preparing' ? 'Preparing…'
                : phase === 'signing' ? 'Sign in wallet…'
                  : phase === 'submitting' ? 'Filing…'
                    : account ? 'Sign devnet attestation' : 'Connect & sign devnet attestation'}
          </button>
        </div>
      )}
      {stored && (
        <p className={styles.liveMeta} role="status">
          Attested on devnet · hash <code>{stored.receiptHash.slice(0, 12)}…</code>
          {' · '}
          <a href={stored.explorerUrl} target="_blank" rel="noreferrer">transaction ↗</a>
          {' · '}
          <a href={stored.accountExplorerUrl} target="_blank" rel="noreferrer">receipt account ↗</a>
        </p>
      )}
      {note && <p className={styles.notice} role="status">{note}</p>}
    </section>
  );
}
