import { Connection, Keypair, PublicKey, SystemProgram, TransactionInstruction, TransactionMessage, VersionedTransaction } from '@solana/web3.js';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PROGRAM_ID = new PublicKey('C93HyFm8LN7dxwLNXmZj7fUZwVBwXyG3y5pMjiR99MCj');
const conn = new Connection('https://api.devnet.solana.com', 'confirmed');
const secret = JSON.parse(readFileSync(process.env.HOME + '/.config/solana/id.json', 'utf8'));
const owner = Keypair.fromSecretKey(Uint8Array.from(secret));

function disc(name: string): Buffer {
  return createHash('sha256').update(`global:${name}`).digest().subarray(0, 8);
}
function borshString(value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8');
  const len = Buffer.alloc(4);
  len.writeUInt32LE(bytes.length, 0);
  return Buffer.concat([len, bytes]);
}

const receiptHash = randomBytes(32);
const [pda] = PublicKey.findProgramAddressSync(
  [Buffer.from('receipt'), owner.publicKey.toBuffer(), receiptHash],
  PROGRAM_ID,
);

async function send(ix: TransactionInstruction, label: string) {
  const latest = await conn.getLatestBlockhash('confirmed');
  const msg = new TransactionMessage({ payerKey: owner.publicKey, recentBlockhash: latest.blockhash, instructions: [ix] }).compileToV0Message();
  const tx = new VersionedTransaction(msg);
  tx.sign([owner]);
  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  const conf = await conn.confirmTransaction(sig, 'confirmed');
  if (conf.value.err) throw new Error(`${label} failed: ${JSON.stringify(conf.value.err)}`);
  console.log(`${label}:`, sig);
  return sig;
}

// 1. file
const fileData = Buffer.concat([
  disc('file_receipt'), receiptHash, Buffer.from([0]),
  borshString('jupiter'), borshString('smoke-nvdax'), borshString('smoke-quote-1'),
]);
await send(new TransactionInstruction({
  programId: PROGRAM_ID, data: fileData,
  keys: [
    { pubkey: pda, isSigner: false, isWritable: true },
    { pubkey: owner.publicKey, isSigner: true, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ],
}), 'file');

let acct = await conn.getAccountInfo(pda, 'confirmed');
console.log('after file: len', acct?.data.length, 'revoked_at zero:', acct ? acct.data.subarray(236, 244).every(b => b === 0) : 'n/a');
if (!acct || acct.data.length !== 244) throw new Error('expected 244-byte account');
if (!acct.data.subarray(236, 244).every(b => b === 0)) throw new Error('revoked_at should be zero after filing');

// 2. revoke
const revokeData = Buffer.concat([disc('revoke_receipt'), receiptHash]);
await send(new TransactionInstruction({
  programId: PROGRAM_ID, data: revokeData,
  keys: [
    { pubkey: pda, isSigner: false, isWritable: true },
    { pubkey: owner.publicKey, isSigner: true, isWritable: false },
  ],
}), 'revoke');

acct = await conn.getAccountInfo(pda, 'confirmed');
const revokedAt = acct ? acct.data.readBigInt64LE(236) : 0n;
console.log('after revoke: revoked_at =', revokedAt.toString(), revokedAt > 0n ? '(non-zero ✓)' : '(STILL ZERO ✗)');
if (revokedAt <= 0n) throw new Error('revoked_at should be non-zero after revocation');

// 3. double revoke must fail
try {
  await send(new TransactionInstruction({
    programId: PROGRAM_ID, data: revokeData,
    keys: [
      { pubkey: pda, isSigner: false, isWritable: true },
      { pubkey: owner.publicKey, isSigner: true, isWritable: false },
    ],
  }), 'double-revoke');
  console.log('double-revoke: UNEXPECTEDLY SUCCEEDED ✗');
  process.exit(1);
} catch (error) {
  console.log('double-revoke: correctly rejected ✓', String(error).slice(0, 120));
}

// 4. re-file same hash must fail (account already initialized)
try {
  await send(new TransactionInstruction({
    programId: PROGRAM_ID, data: fileData,
    keys: [
      { pubkey: pda, isSigner: false, isWritable: true },
      { pubkey: owner.publicKey, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
  }), 're-file');
  console.log('re-file: UNEXPECTEDLY SUCCEEDED ✗');
  process.exit(1);
} catch (error) {
  console.log('re-file same hash: correctly rejected ✓', String(error).slice(0, 120));
}
console.log('SMOKE PASS — owner:', owner.publicKey.toBase58(), 'pda:', pda.toBase58());
