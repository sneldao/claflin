import { z } from 'zod';
import type { JessePaperRecord } from './paper';

export type ReceiptAttestationNetwork = 'solana:mainnet' | 'solana:devnet';

export const RECEIPT_ATTESTATION_PROGRAM_ID = 'C93HyFm8LN7dxwLNXmZj7fUZwVBwXyG3y5pMjiR99MCj';
export const RECEIPT_ATTESTATION_NETWORK: ReceiptAttestationNetwork = 'solana:devnet';

/**
 * Which cluster the receipt program is deployed to — env-switchable so
 * flipping to mainnet after the program deploys is configuration, not a
 * code change. Defaults to devnet when unset.
 */
export function getReceiptAttestationNetwork(): ReceiptAttestationNetwork {
  const raw = (process.env.SOLANA_RECEIPT_NETWORK
    ?? process.env.NEXT_PUBLIC_SOLANA_RECEIPT_NETWORK
    ?? '').trim();
  return raw === 'solana:mainnet' ? 'solana:mainnet' : 'solana:devnet';
}

/** Deployed program id — env-switchable alongside the network. */
export function getReceiptAttestationProgramId(): string {
  const raw = (process.env.SOLANA_RECEIPT_PROGRAM_ID
    ?? process.env.NEXT_PUBLIC_SOLANA_RECEIPT_PROGRAM_ID
    ?? '').trim();
  return raw || RECEIPT_ATTESTATION_PROGRAM_ID;
}

/** Short label for UI copy — 'mainnet' or 'devnet'. */
export function receiptAttestationNetworkLabel(network?: ReceiptAttestationNetwork): 'mainnet' | 'devnet' {
  return (network ?? getReceiptAttestationNetwork()) === 'solana:mainnet' ? 'mainnet' : 'devnet';
}

const decimal = z.string().max(40).regex(/^(0|[1-9]\d*)(\.\d+)?$/);
const mint = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
const rawAmount = z.string().max(40).regex(/^\d+$/);

export const receiptAttestationInputSchema = z.object({
  version: z.literal(1),
  deskId: z.literal('jesse'),
  recordId: z.string().min(1).max(64).regex(/^[\w-]+$/),
  instrumentId: z.string().min(1).max(64),
  instrumentMint: mint,
  symbol: z.string().min(1).max(20),
  side: z.enum(['buy', 'sell']),
  inputAmount: decimal,
  inputSymbol: z.string().min(1).max(20),
  outputAmount: decimal,
  outputSymbol: z.string().min(1).max(20),
  mode: z.literal('paper'),
  venue: z.literal('jupiter'),
  network: z.literal('solana:mainnet'),
  quotedAt: z.number().int().positive(),
  filedAt: z.number().int().positive(),
  expiresAt: z.number().int().positive(),
  scalingMultiplier: decimal,
  scalingObservedSlot: z.number().int().positive(),
  scalingObservedAt: z.number().int().positive(),
  scalingNextEffectiveAt: z.number().int().positive().nullable(),
  amountInRaw: rawAmount,
  amountOutRaw: rawAmount,
  minOutputRaw: rawAmount,
  requestedScaledAmount: decimal.nullable(),
  effectiveScaledAmount: decimal.nullable(),
  router: z.string().min(1).max(40),
  priceImpactPercent: z.string().max(40).nullable(),
  feeBps: z.number().int().min(0).max(10000).nullable(),
  feeMint: mint.nullable(),
  slippageBps: z.number().int().min(0).max(10000),
  providerRequestId: z.string().min(1).max(100),
  comparisonId: z.string().min(1).max(100).nullable(),
  comparisonObservedAt: z.number().int().positive().nullable(),
  referenceDifferenceBps: z.string().max(40).nullable(),
  comparisonStatus: z.enum(['comparable', 'last-observation', 'unavailable']).nullable(),
}).strict();

export type ReceiptAttestationInput = z.infer<typeof receiptAttestationInputSchema>;

export function receiptAttestationInputFromPaper(record: JessePaperRecord): ReceiptAttestationInput {
  return receiptAttestationInputSchema.parse({
    version: 1,
    deskId: 'jesse',
    recordId: record.id,
    instrumentId: record.quote.intent.instrumentId,
    instrumentMint: record.quote.instrumentAddress,
    symbol: record.instrumentSnapshot.symbol,
    side: record.quote.intent.side,
    inputAmount: record.quote.inputAmount,
    inputSymbol: record.quote.inputSymbol,
    outputAmount: record.quote.outputAmount,
    outputSymbol: record.quote.outputSymbol,
    mode: 'paper',
    venue: 'jupiter',
    network: 'solana:mainnet',
    quotedAt: record.quote.quotedAt,
    filedAt: record.createdAt,
    expiresAt: record.quote.expiresAt,
    scalingMultiplier: record.quote.scaling.multiplier,
    scalingObservedSlot: record.quote.scaling.observedSlot,
    scalingObservedAt: record.quote.scaling.observedAt,
    scalingNextEffectiveAt: record.quote.scaling.nextEffectiveAt,
    amountInRaw: record.quote.amountInRaw,
    amountOutRaw: record.quote.amountOutRaw,
    minOutputRaw: record.quote.minOutputRaw,
    requestedScaledAmount: record.quote.requestedScaledAmount,
    effectiveScaledAmount: record.quote.effectiveScaledAmount,
    router: record.quote.router,
    priceImpactPercent: record.quote.priceImpactPercent,
    feeBps: record.quote.feeBps,
    feeMint: record.quote.feeMint,
    slippageBps: record.quote.slippageBps,
    providerRequestId: record.quote.providerRequestId,
    comparisonId: record.comparison?.id ?? null,
    comparisonObservedAt: record.comparison?.observedAt ?? null,
    referenceDifferenceBps: record.comparison?.referenceDifferenceBps ?? null,
    comparisonStatus: record.comparison?.status ?? null,
  });
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`);
  return `{${entries.join(',')}}`;
}

export type ReceiptAttestationAction = 'file' | 'revoke';

export interface PreparedReceiptAttestation {
  network: ReceiptAttestationNetwork;
  programId: string;
  action: ReceiptAttestationAction;
  receiptPda: string;
  receiptHash: string;
  transactionBase64: string;
  lastValidBlockHeight: number;
}

export interface SubmittedReceiptAttestation {
  signature: string;
  action: ReceiptAttestationAction;
  receiptPda: string;
  receiptHash: string;
  explorerUrl: string;
  accountExplorerUrl: string;
}
