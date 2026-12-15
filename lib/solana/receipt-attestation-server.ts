import { createHash } from 'node:crypto';
import {
  Connection,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from '@solana/web3.js';
import { z } from 'zod';
import { decodeBase58 } from './catalog';
import {
  canonicalJson,
  getReceiptAttestationNetwork,
  getReceiptAttestationProgramId,
  receiptAttestationNetworkLabel,
  receiptAttestationInputSchema,
  type ReceiptAttestationAction,
  type ReceiptAttestationInput,
  type PreparedReceiptAttestation,
  type SubmittedReceiptAttestation,
} from './receipt-attestation-shared';
import { TradingError } from '../trading/domain';

const MODE_PAPER = 0;

const walletSchema = z.string().min(32).max(44).refine((value) => decodeBase58(value)?.length === 32, 'Invalid Solana wallet');

function programId(): PublicKey {
  return new PublicKey(getReceiptAttestationProgramId());
}

function connection(): Connection {
  const url = getReceiptAttestationNetwork() === 'solana:mainnet'
    ? process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com'
    : process.env.SOLANA_DEVNET_RPC_URL ?? 'https://api.devnet.solana.com';
  return new Connection(url, 'confirmed');
}

function assertWallet(wallet: unknown): PublicKey {
  const parsed = walletSchema.safeParse(wallet);
  if (!parsed.success) throw new TradingError('invalid_wallet', 'A valid Solana wallet address is required.', 422);
  return new PublicKey(parsed.data);
}

function parseInput(input: unknown): ReceiptAttestationInput {
  try {
    return receiptAttestationInputSchema.parse(input);
  } catch {
    throw new TradingError('invalid_receipt', 'The receipt attestation payload is invalid.', 422);
  }
}

export function hashReceiptAttestation(input: ReceiptAttestationInput): { hex: string; bytes: Buffer } {
  const bytes = createHash('sha256').update(canonicalJson(input), 'utf8').digest();
  return { hex: bytes.toString('hex'), bytes };
}

function anchorDiscriminator(instruction: string): Buffer {
  return createHash('sha256').update(`global:${instruction}`).digest().subarray(0, 8);
}

function borshString(value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8');
  const length = Buffer.alloc(4);
  length.writeUInt32LE(bytes.length, 0);
  return Buffer.concat([length, bytes]);
}

function receiptPda(owner: PublicKey, receiptHash: Buffer): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from('receipt'), owner.toBuffer(), receiptHash],
    programId(),
  );
  return pda;
}

export function buildReceiptAttestationInstruction(input: ReceiptAttestationInput, owner: PublicKey): {
  instruction: TransactionInstruction;
  data: Buffer;
  receiptPda: PublicKey;
  receiptHash: Buffer;
} {
  const hash = hashReceiptAttestation(input);
  const pda = receiptPda(owner, hash.bytes);
  const data = Buffer.concat([
    anchorDiscriminator('file_receipt'),
    hash.bytes,
    Buffer.from([MODE_PAPER]),
    borshString('jupiter'),
    borshString(input.instrumentId),
    borshString(input.recordId),
  ]);
  return {
    receiptHash: hash.bytes,
    receiptPda: pda,
    data,
    instruction: new TransactionInstruction({
      programId: programId(),
      data,
      keys: [
        { pubkey: pda, isSigner: false, isWritable: true },
        { pubkey: owner, isSigner: true, isWritable: true },
        { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      ],
    }),
  };
}

export function buildReceiptRevocationInstruction(input: ReceiptAttestationInput, owner: PublicKey): {
  instruction: TransactionInstruction;
  data: Buffer;
  receiptPda: PublicKey;
  receiptHash: Buffer;
} {
  const hash = hashReceiptAttestation(input);
  const pda = receiptPda(owner, hash.bytes);
  const data = Buffer.concat([
    anchorDiscriminator('revoke_receipt'),
    hash.bytes,
  ]);
  return {
    receiptHash: hash.bytes,
    receiptPda: pda,
    data,
    instruction: new TransactionInstruction({
      programId: programId(),
      data,
      keys: [
        { pubkey: pda, isSigner: false, isWritable: true },
        { pubkey: owner, isSigner: true, isWritable: false },
      ],
    }),
  };
}

function buildForAction(
  action: ReceiptAttestationAction,
  input: ReceiptAttestationInput,
  owner: PublicKey,
): ReturnType<typeof buildReceiptAttestationInstruction> {
  return action === 'revoke'
    ? buildReceiptRevocationInstruction(input, owner)
    : buildReceiptAttestationInstruction(input, owner);
}

function parseAction(action: unknown): ReceiptAttestationAction {
  if (action === undefined || action === null) return 'file';
  if (action === 'file' || action === 'revoke') return action;
  throw new TradingError('invalid_action', 'Action must be "file" or "revoke".', 422);
}

export async function prepareReceiptAttestation(args: {
  input: unknown;
  wallet: unknown;
  action?: unknown;
}): Promise<PreparedReceiptAttestation> {
  const input = parseInput(args.input);
  const owner = assertWallet(args.wallet);
  const action = parseAction(args.action);
  const built = buildForAction(action, input, owner);
  const latest = await connection().getLatestBlockhash('confirmed');
  const message = new TransactionMessage({
    payerKey: owner,
    recentBlockhash: latest.blockhash,
    instructions: [built.instruction],
  }).compileToV0Message();
  const transaction = new VersionedTransaction(message);
  return {
    network: getReceiptAttestationNetwork(),
    programId: getReceiptAttestationProgramId(),
    action,
    receiptPda: built.receiptPda.toBase58(),
    receiptHash: built.receiptHash.toString('hex'),
    transactionBase64: Buffer.from(transaction.serialize()).toString('base64'),
    lastValidBlockHeight: Number(latest.lastValidBlockHeight),
  };
}

function verifySignedAttestation(args: {
  input: ReceiptAttestationInput;
  owner: PublicKey;
  action: ReceiptAttestationAction;
  signedTransactionBase64: string;
}): VersionedTransaction {
  let signed: VersionedTransaction;
  try {
    signed = VersionedTransaction.deserialize(Buffer.from(args.signedTransactionBase64, 'base64'));
  } catch {
    throw new TradingError('invalid_transaction', 'Signed transaction could not be decoded.', 422);
  }
  const built = buildForAction(args.action, args.input, args.owner);
  const message = signed.message;
  const keys = message.staticAccountKeys;
  if (!keys[0]?.equals(args.owner)) {
    throw new TradingError('wallet_mismatch', 'Signed transaction fee payer does not match the connected wallet.', 422);
  }
  if (message.compiledInstructions.length !== 1) {
    throw new TradingError('transaction_mismatch', 'Signed transaction must contain exactly one receipt attestation instruction.', 422);
  }
  const ix = message.compiledInstructions[0]!;
  const program = keys[ix.programIdIndex];
  const accounts = ix.accountKeyIndexes.map((index) => keys[index]);
  const expected = built.instruction.keys;
  const valid = program?.equals(programId())
    && accounts.length === expected.length
    && expected.every((key, index) => accounts[index]?.equals(key.pubkey))
    && Buffer.from(ix.data).equals(built.data);
  if (!valid) {
    throw new TradingError('transaction_mismatch', 'Signed transaction does not match the reviewed receipt attestation.', 422);
  }
  if (!signed.signatures[0]?.some((byte) => byte !== 0)) {
    throw new TradingError('missing_signature', 'The wallet signature is missing.', 422);
  }
  return signed;
}

/** Explorer links for the configured cluster — devnet carries
 *  `?cluster=devnet`, mainnet uses the bare explorer.solana.com URLs. */
export function receiptAttestationExplorerUrls(args: {
  signature: string;
  receiptPda: string;
  network?: ReturnType<typeof getReceiptAttestationNetwork>;
}): { explorerUrl: string; accountExplorerUrl: string } {
  const network = args.network ?? getReceiptAttestationNetwork();
  const base = network === 'solana:mainnet' ? 'https://explorer.solana.com' : 'https://solscan.io';
  const cluster = network === 'solana:mainnet' ? '' : '?cluster=devnet';
  const accountPath = network === 'solana:mainnet' ? 'address' : 'account';
  return {
    explorerUrl: `${base}/tx/${args.signature}${cluster}`,
    accountExplorerUrl: `${base}/${accountPath}/${args.receiptPda}${cluster}`,
  };
}

export async function submitReceiptAttestation(args: {
  input: unknown;
  wallet: unknown;
  action?: unknown;
  signedTransactionBase64: unknown;
}): Promise<SubmittedReceiptAttestation> {
  const input = parseInput(args.input);
  const owner = assertWallet(args.wallet);
  const action = parseAction(args.action);
  if (typeof args.signedTransactionBase64 !== 'string' || args.signedTransactionBase64.length < 32) {
    throw new TradingError('invalid_transaction', 'Missing signed transaction.', 422);
  }
  const signed = verifySignedAttestation({
    input,
    owner,
    action,
    signedTransactionBase64: args.signedTransactionBase64,
  });
  const rpc = connection();
  let signature: string;
  const network = getReceiptAttestationNetwork();
  const label = receiptAttestationNetworkLabel(network);
  try {
    signature = await rpc.sendRawTransaction(signed.serialize(), { skipPreflight: false, maxRetries: 3 });
    const confirmation = await rpc.confirmTransaction(signature, 'confirmed');
    if (confirmation.value.err) {
      throw new TradingError('attestation_failed', `${label} attestation failed: ${JSON.stringify(confirmation.value.err)}`, 502);
    }
  } catch (error) {
    if (error instanceof TradingError) throw error;
    throw new TradingError(
      'attestation_unavailable',
      error instanceof Error ? `${label} attestation submit failed: ${error.message}` : `${label} attestation submit failed.`,
      503,
    );
  }
  const hash = hashReceiptAttestation(input);
  const pda = receiptPda(owner, hash.bytes);
  return {
    signature,
    action,
    receiptPda: pda.toBase58(),
    receiptHash: hash.hex,
    ...receiptAttestationExplorerUrls({ signature, receiptPda: pda.toBase58() }),
  };
}
