#!/usr/bin/env node
/**
 * fal-gen — submit one fal model job via the queue API, poll it, and download
 * the result. Server-side only: reads FAL_KEY from the environment
 * (`node --env-file=.env.local scripts/fal-gen.mjs ...`).
 *
 * Usage:
 *   node --env-file=.env.local scripts/fal-gen.mjs <model_id> <payload.json|inline-json> [outfile]
 *
 * Outputs land in generated-media/ (gitignored) by default; originals are
 * meant to be moved to the claflin-media Object Storage bucket, not git.
 */
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';

const [, , modelId, payloadArg, outArg] = process.argv;
const key = process.env.FAL_KEY;
if (!key) { console.error('FAL_KEY is required (load .env.local).'); process.exit(1); }
if (!modelId || !payloadArg) {
  console.error('usage: fal-gen.mjs <model_id> <payload.json|json> [outfile]');
  process.exit(1);
}

const payload = payloadArg.endsWith('.json')
  ? JSON.parse(await readFile(payloadArg, 'utf8'))
  : JSON.parse(payloadArg);

const headers = { Authorization: `Key ${key}`, 'Content-Type': 'application/json' };
const base = `https://queue.fal.run/${modelId}`;

const submit = await fetch(base, { method: 'POST', headers, body: JSON.stringify(payload) });
if (!submit.ok) {
  console.error('submit failed:', submit.status, await submit.text());
  process.exit(1);
}
const { request_id, status_url, response_url } = await submit.json();
console.log('queued:', request_id);

let status = 'QUEUED';
const deadline = Date.now() + 15 * 60_000;
while (Date.now() < deadline) {
  await new Promise(r => setTimeout(r, 4000));
  const s = await fetch(status_url, { headers });
  const body = await s.json();
  status = body.status;
  if (status === 'COMPLETED') break;
  if (status === 'FAILED' || body.detail) {
    console.error('job failed:', JSON.stringify(body).slice(0, 500));
    process.exit(1);
  }
}
if (status !== 'COMPLETED') { console.error('timed out, status:', status); process.exit(1); }

const res = await fetch(response_url, { headers });
const result = await res.json();
console.log('result keys:', Object.keys(result));
if (result.detail || result.type) {
  console.error('job returned an error payload:', JSON.stringify(result).slice(0, 400));
  process.exit(1);
}

// find the first downloadable url in the result (video/image/audio)
function findUrl(obj) {
  if (!obj || typeof obj !== 'object') return null;
  if (typeof obj.url === 'string' && /^https?:\/\//.test(obj.url)) return obj.url;
  for (const v of Object.values(obj)) {
    const found = findUrl(v);
    if (found) return found;
  }
  return null;
}
const url = findUrl(result);
if (!url) { console.error('no downloadable url in result:', JSON.stringify(result).slice(0, 400)); process.exit(1); }

const outDir = path.resolve('generated-media');
await mkdir(outDir, { recursive: true });
const out = path.resolve(outArg || path.join('generated-media', `${modelId.replaceAll('/', '_')}_${request_id.slice(0, 8)}`));
const bin = await (await fetch(url)).arrayBuffer();
await writeFile(out, Buffer.from(bin));
console.log('saved:', out, `(${(bin.byteLength / 1024).toFixed(0)} KB)`);
console.log('source url:', url);
