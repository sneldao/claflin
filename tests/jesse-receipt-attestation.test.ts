import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PublicKey, SystemProgram } from '@solana/web3.js';
import { SOLANA_INSTRUMENTS } from '../lib/solana/catalog.ts';
import type { JessePaperRecord } from '../lib/solana/paper.ts';
import {
  canonicalJson,
  receiptAttestationInputFromPaper,
  RECEIPT_ATTESTATION_PROGRAM_ID,
} from '../lib/solana/receipt-attestation-shared.ts';
import {
  buildReceiptAttestationInstruction,
  buildReceiptRevocationInstruction,
  hashReceiptAttestation,
} from '../lib/solana/receipt-attestation-server.ts';

const instrument = SOLANA_INSTRUMENTS.find(i => i.symbol === 'AAPLx')!;
const T0 = 1_900_000_000_000;

function record(): JessePaperRecord {
  return {
    version: 2,
    id: 'q-attest-1',
    mode: 'paper',
    deskId: 'jesse',
    owner: 'anonymous',
    createdAt: T0 + 1000,
    instrumentSnapshot: instrument,
    comparison: null,
    quote: {
      version: 2,
      id: 'q-attest-1',
      kind: 'estimate',
      mode: 'paper',
      liveExecutionEnabled: false,
      deskId: 'jesse',
      network: 'solana:mainnet',
      venue: 'jupiter',
      intent: { instrumentId: instrument.id, side: 'buy', unit: 'USDC', amount: '100' },
      instrumentAddress: instrument.mint,
      instrumentName: instrument.name,
      inputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      outputMint: instrument.mint,
      inputSymbol: 'USDC',
      outputSymbol: instrument.symbol,
      amountInRaw: '100000000',
      amountOutRaw: '30000',
      inputAmount: '100',
      outputAmount: '0.3',
      requestedScaledAmount: null,
      effectiveScaledAmount: '0.3009810375',
      scaling: {
        multiplier: '1.003270125',
        observedSlot: 447810700,
        observedAt: T0 - 1000,
        nextEffectiveAt: null,
      },
      router: 'metis',
      priceImpactPercent: '0',
      feeBps: 2,
      feeMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      slippageBps: 50,
      minOutputRaw: '29850',
      providerRequestId: 'req-attest-1',
      quotedAt: T0,
      expiresAt: T0 + 30_000,
      assumptions: 'Paper estimate.',
    },
  };
}

describe('jesse receipt attestation', () => {
  it('canonicalizes JSON independent of object key order', () => {
    assert.equal(
      canonicalJson({ z: 1, a: { d: 2, b: 3 }, list: [{ y: 4, x: 5 }] }),
      canonicalJson({ list: [{ x: 5, y: 4 }], a: { b: 3, d: 2 }, z: 1 }),
    );
  });

  it('derives a bounded receipt payload and stable hash from the filed paper record', () => {
    const input = receiptAttestationInputFromPaper(record());
    assert.equal(input.recordId, 'q-attest-1');
    assert.equal(input.venue, 'jupiter');
    assert.equal(input.mode, 'paper');
    assert.equal(input.network, 'solana:mainnet');
    assert.equal(input.comparisonStatus, null);
    const hash = hashReceiptAttestation(input);
    assert.match(hash.hex, /^[0-9a-f]{64}$/);
    assert.equal(hashReceiptAttestation({ ...input }).hex, hash.hex);
  });

  it('builds the exact program instruction the onchain Rust parser accepts', () => {
    const owner = new PublicKey('11111111111111111111111111111111');
    const input = receiptAttestationInputFromPaper(record());
    const built = buildReceiptAttestationInstruction(input, owner);
    assert.deepEqual([...built.data.subarray(0, 8)], [173, 85, 73, 104, 177, 151, 233, 36]);
    assert.equal(built.instruction.programId.toBase58(), RECEIPT_ATTESTATION_PROGRAM_ID);
    assert.equal(built.instruction.keys.length, 3);
    assert.equal(built.instruction.keys[0]!.pubkey.toBase58(), built.receiptPda.toBase58());
    assert.equal(built.instruction.keys[1]!.pubkey.toBase58(), owner.toBase58());
    assert.equal(built.instruction.keys[1]!.isSigner, true);
    assert.equal(built.instruction.keys[2]!.pubkey.toBase58(), SystemProgram.programId.toBase58());
    assert.deepEqual([...built.data.subarray(8, 40)], [...Buffer.from(hashReceiptAttestation(input).hex, 'hex')]);
    assert.equal(built.data[40], 0);
  });

  it('builds the revocation instruction the onchain Rust parser accepts', () => {
    const owner = new PublicKey('11111111111111111111111111111111');
    const input = receiptAttestationInputFromPaper(record());
    const built = buildReceiptRevocationInstruction(input, owner);
    // sha256("global:revoke_receipt")[..8] — must stay in lockstep with REVOKE_RECEIPT_DISCRIMINATOR in the Rust program.
    assert.deepEqual([...built.data.subarray(0, 8)], [245, 11, 73, 75, 81, 145, 168, 220]);
    assert.equal(built.data.length, 40);
    assert.deepEqual([...built.data.subarray(8, 40)], [...Buffer.from(hashReceiptAttestation(input).hex, 'hex')]);
    assert.equal(built.instruction.programId.toBase58(), RECEIPT_ATTESTATION_PROGRAM_ID);
    assert.equal(built.instruction.keys.length, 2);
    assert.equal(built.instruction.keys[0]!.pubkey.toBase58(), built.receiptPda.toBase58());
    assert.equal(built.instruction.keys[0]!.isWritable, true);
    assert.equal(built.instruction.keys[1]!.pubkey.toBase58(), owner.toBase58());
    assert.equal(built.instruction.keys[1]!.isSigner, true);
  });

  it('derives the same receipt PDA for filing and revocation', () => {
    const owner = new PublicKey('11111111111111111111111111111111');
    const input = receiptAttestationInputFromPaper(record());
    const filing = buildReceiptAttestationInstruction(input, owner);
    const revocation = buildReceiptRevocationInstruction(input, owner);
    assert.equal(filing.receiptPda.toBase58(), revocation.receiptPda.toBase58());
    assert.equal(filing.receiptHash.toString('hex'), revocation.receiptHash.toString('hex'));
  });
});
