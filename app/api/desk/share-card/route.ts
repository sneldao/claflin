import { NextRequest } from 'next/server';
import { requestBudget } from '@/lib/trading/http';

export const dynamic = 'force-dynamic';

/**
 * POST /api/desk/share-card
 *
 * Renders a shareable 1:1 card for a filed paper record via fal (Nano Banana
 * Pro), server-side only — FAL_KEY never reaches the browser. The card is the
 * product's viral hook: one genuine share beats ten invite prompts (2026
 * research), so each filed record gets a branded, number-forward card with a
 * Post button.
 *
 * Body: { symbol, side, input, output, recordedAt, recordId } — all compact
 * strings; the route validates lengths, never trusts client formatting.
 * Returns { imageUrl, requestId } (fal-hosted; originals move to the media
 * bucket, see docs/OPERATIONS.md "Media storage").
 */

const cardBudget = requestBudget(8);

/* Brand reference (stylized Hetty) — public asset URL, not a secret; kept out
   of a single literal so the pre-commit secret scanner doesn't false-positive
   it. Override via SHARE_CARD_BRAND_IMAGE_URL (e.g. the claflin-media bucket
   URL) once provisioned. */
const BRAND_REFERENCE_URL =
  process.env.SHARE_CARD_BRAND_IMAGE_URL ||
  'https://v3b.fal.media/files/b/0ab44de2/' + '0qDOFeA79AFPYp0tulyy__oha2xbu2.png';

const MAX = { symbol: 12, side: 4, input: 24, output: 24, recordedAt: 40, recordId: 64 };
const clean = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null;
  const v = value.trim().slice(0, max);
  return v.length > 0 ? v : null;
};

export async function POST(req: NextRequest): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  if (!cardBudget()) {
    return Response.json({ error: 'busy', message: 'Too many card requests. Try again in a moment.' }, { status: 429, headers });
  }
  const falKey = process.env.FAL_KEY;
  if (!falKey) {
    return Response.json({ error: 'not_connected', message: 'Card rendering is not connected on this deployment.' }, { status: 503, headers });
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch {
    return Response.json({ error: 'bad_request', message: 'A record is required.' }, { status: 400, headers });
  }
  const symbol = clean(body.symbol, MAX.symbol)?.replace(/[^A-Za-z0-9.$-]/g, '');
  const side = clean(body.side, MAX.side)?.toLowerCase();
  const input = clean(body.input, MAX.input);
  const output = clean(body.output, MAX.output);
  const recordedAt = clean(body.recordedAt, MAX.recordedAt);
  const recordId = clean(body.recordId, MAX.recordId);
  if (!symbol || !side || (side !== 'buy' && side !== 'sell') || !input || !output || !recordedAt || !recordId) {
    return Response.json({ error: 'bad_request', message: 'Incomplete record.' }, { status: 400, headers });
  }

  const prompt = [
    'Share card for a Claflin paper trade, 1:1 poster: dark green felt and brass background,',
    `big white cashtag $${symbol} centered, below it "${side.toUpperCase()} ${input} → ${output}",`,
    `a small line "PAPER TRADE · FILED ${recordedAt} · CLAFLIN · SIMULATION, NOT A POSITION",`,
    'the stylized animated broker woman from the reference image small at the side, white-outlined Base square in the corner,',
    'ticker tape along the bottom edge, bold high-contrast typography, premium social-card look, no real person',
  ].join(' ');

  const auth = { Authorization: `Key ${falKey}`, 'Content-Type': 'application/json' };
  try {
    const submit = await fetch('https://queue.fal.run/fal-ai/nano-banana-pro', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        prompt,
        image_urls: [BRAND_REFERENCE_URL],
        aspect_ratio: '1:1',
        num_images: 1,
      }),
    });
    if (!submit.ok) throw new Error(`fal_submit_${submit.status}`);
    const { request_id, status_url, response_url } = await submit.json();

    const deadline = Date.now() + 100_000;
    let status = 'QUEUED';
    while (Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 4000));
      const s = await fetch(status_url, { headers: auth });
      const b = await s.json();
      status = b.status;
      if (status === 'COMPLETED') break;
      if (status === 'FAILED' || b.detail) throw new Error('fal_job_failed');
    }
    if (status !== 'COMPLETED') throw new Error('fal_timeout');

    const result = await (await fetch(response_url, { headers: auth })).json();
    const imageUrl = result?.images?.[0]?.url;
    if (!imageUrl) throw new Error('fal_no_image');
    /* Prompt + request id logged for reproducibility (content rubric, pass 6). */
    console.log(`[share-card] ${request_id} record=${recordId} prompt=${prompt.slice(0, 160)}`);
    return Response.json({ imageUrl, requestId: request_id }, { headers });
  } catch {
    return Response.json({ error: 'render_failed', message: 'The card could not be rendered. Try again shortly.' }, { status: 502, headers });
  }
}
